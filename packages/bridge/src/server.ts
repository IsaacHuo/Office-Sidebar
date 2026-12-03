import { randomUUID } from "node:crypto";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import https from "node:https";
import type { AddressInfo } from "node:net";
import { type WebSocket, WebSocketServer } from "ws";
import {
  type BridgeMethod,
  CLOSE,
  type ClientMessage,
  DEFAULT_ALLOWED_ORIGINS,
  isBridgeMethod,
  type ServerMessage,
  type SessionSummary,
} from "./protocol.ts";
import { tokensEqual } from "./token.ts";

export interface BridgeServerOptions {
  token: string;
  port?: number;
  /** TLS key/cert. Omit only in tests: browsers on https pages cannot reach ws://. */
  tls?: { key: string | Buffer; cert: string | Buffer };
  allowedOrigins?: string[];
  helloTimeoutMs?: number;
  callTimeoutMs?: number;
}

export interface BridgeServer {
  url: string;
  sessions(): SessionSummary[];
  close(): Promise<void>;
}

interface Session extends SessionSummary {
  socket: WebSocket;
  pending: Map<
    string,
    { resolve(v: unknown): void; reject(e: Error): void; timer: NodeJS.Timeout }
  >;
}

const MAX_BODY = 64 * 1024;

/**
 * Dev-only bridge. Binds to 127.0.0.1 only.
 * - WebSocket (task pane): Origin must be allow-listed and the first message must carry the token.
 * - HTTP API (CLI): Bearer token required; requests carrying an Origin header are refused so a
 *   web page in the user's browser cannot drive it.
 */
export async function startBridgeServer(opts: BridgeServerOptions): Promise<BridgeServer> {
  const allowed = new Set(opts.allowedOrigins ?? DEFAULT_ALLOWED_ORIGINS);
  const helloTimeout = opts.helloTimeoutMs ?? 3000;
  const callTimeout = opts.callTimeoutMs ?? 15000;
  const sessions = new Map<string, Session>();

  const handler = (req: IncomingMessage, res: ServerResponse) => {
    void handleHttp(req, res).catch((err: unknown) => {
      send(res, 500, { error: err instanceof Error ? err.message : String(err) });
    });
  };
  const server = opts.tls
    ? https.createServer({ key: opts.tls.key, cert: opts.tls.cert }, handler)
    : http.createServer(handler);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });

  server.on("upgrade", (req, socket, head) => {
    const origin = req.headers.origin;
    if (!origin || !allowed.has(origin)) {
      // Complete the handshake so the client sees a meaningful close code.
      wss.handleUpgrade(req, socket, head, (ws) => ws.close(CLOSE.forbiddenOrigin, "origin"));
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => onSocket(ws));
  });

  function onSocket(ws: WebSocket) {
    let session: Session | undefined;
    const timer = setTimeout(() => ws.close(CLOSE.helloTimeout, "hello timeout"), helloTimeout);

    ws.on("message", (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientMessage;
      } catch {
        ws.close(CLOSE.protocol, "bad json");
        return;
      }
      if (!session) {
        if (
          msg.type !== "hello" ||
          typeof msg.token !== "string" ||
          !tokensEqual(msg.token, opts.token)
        ) {
          ws.close(CLOSE.unauthorized, "unauthorized");
          return;
        }
        clearTimeout(timer);
        session = {
          sessionId: randomUUID().slice(0, 8),
          host: String(msg.host),
          documentId: String(msg.documentId),
          title: String(msg.title),
          version: String(msg.version),
          connectedAt: Date.now(),
          socket: ws,
          pending: new Map(),
        };
        sessions.set(session.sessionId, session);
        const welcome: ServerMessage = { type: "welcome", sessionId: session.sessionId };
        ws.send(JSON.stringify(welcome));
        return;
      }
      if (msg.type === "result") {
        const p = session.pending.get(msg.id);
        if (!p) return;
        clearTimeout(p.timer);
        session.pending.delete(msg.id);
        if (msg.ok) p.resolve(msg.value);
        else p.reject(new Error(msg.error));
      }
    });

    ws.on("close", () => {
      clearTimeout(timer);
      if (!session) return;
      for (const p of session.pending.values()) {
        clearTimeout(p.timer);
        p.reject(new Error("session closed"));
      }
      sessions.delete(session.sessionId);
    });
  }

  function call(s: Session, method: BridgeMethod, params: unknown): Promise<unknown> {
    const id = randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        s.pending.delete(id);
        reject(new Error(`timeout after ${callTimeout}ms`));
      }, callTimeout);
      s.pending.set(id, { resolve, reject, timer });
      const msg: ServerMessage = { type: "call", id, method, params };
      s.socket.send(JSON.stringify(msg));
    });
  }

  /** Resolve a session by exact id, or by host name when exactly one pane of that host is open. */
  function findSession(key: string): Session | undefined {
    const byId = sessions.get(key);
    if (byId) return byId;
    const byHost = [...sessions.values()].filter((s) => s.host === key);
    return byHost.length === 1 ? byHost[0] : undefined;
  }

  async function handleHttp(req: IncomingMessage, res: ServerResponse) {
    if (req.headers.origin) return send(res, 403, { error: "browser requests are not accepted" });
    const auth = req.headers.authorization ?? "";
    const presented = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!presented || !tokensEqual(presented, opts.token)) {
      return send(res, 401, { error: "unauthorized" });
    }
    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method === "GET" && url.pathname === "/sessions") {
      return send(res, 200, summaries());
    }
    const m = /^\/sessions\/([^/]+)\/call$/.exec(url.pathname);
    if (req.method === "POST" && m?.[1]) {
      const s = findSession(decodeURIComponent(m[1]));
      if (!s) return send(res, 404, { error: "no such session (or host is ambiguous)" });
      const body = (await readJson(req)) as { method?: unknown; params?: unknown };
      if (!isBridgeMethod(body.method)) return send(res, 400, { error: "unknown method" });
      try {
        const value = await call(s, body.method, body.params ?? null);
        return send(res, 200, { ok: true, value });
      } catch (err) {
        return send(res, 502, {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
    send(res, 404, { error: "not found" });
  }

  function summaries(): SessionSummary[] {
    return [...sessions.values()].map(({ socket: _s, pending: _p, ...rest }) => rest);
  }

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(opts.port ?? 0, "127.0.0.1", () => resolve());
  });
  const { port } = server.address() as AddressInfo;
  const scheme = opts.tls ? "https" : "http";

  return {
    url: `${scheme}://localhost:${port}`,
    sessions: summaries,
    close: () =>
      new Promise<void>((resolve) => {
        for (const s of sessions.values()) s.socket.terminate();
        wss.close();
        server.close(() => resolve());
        server.closeAllConnections?.();
      }),
  };
}

function send(res: ServerResponse, status: number, body: unknown) {
  if (res.headersSent) return;
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error("body too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {});
      } catch {
        reject(new Error("bad json"));
      }
    });
    req.on("error", reject);
  });
}
