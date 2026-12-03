import type { BridgeMethod, ClientMessage, ServerMessage, SessionInfo } from "./protocol.ts";

export type BridgeHandlers = {
  [M in BridgeMethod]: (params: unknown) => Promise<unknown> | unknown;
};

export interface BridgeClientOptions {
  url: string;
  token: string;
  info: () => SessionInfo | Promise<SessionInfo>;
  handlers: BridgeHandlers;
  /** Injected for tests; defaults to the global WebSocket. */
  createSocket?: (url: string) => WebSocket;
  onStatus?: (status: "connecting" | "connected" | "closed", detail?: string) => void;
  maxBackoffMs?: number;
}

/** Close codes after which reconnecting is pointless. */
const FATAL = new Set([4401, 4403]);

/**
 * Connects the task pane to the dev bridge and answers its calls.
 * Reconnects with backoff; returns a function that stops it.
 */
export function connectBridge(opts: BridgeClientOptions): () => void {
  const make = opts.createSocket ?? ((u: string) => new WebSocket(u));
  const maxBackoff = opts.maxBackoffMs ?? 30000;
  let stopped = false;
  let backoff = 1000;
  let socket: WebSocket | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const open = () => {
    if (stopped) return;
    opts.onStatus?.("connecting");
    const ws = make(opts.url);
    socket = ws;

    ws.addEventListener("open", async () => {
      const hello: ClientMessage = { type: "hello", token: opts.token, ...(await opts.info()) };
      ws.send(JSON.stringify(hello));
    });

    ws.addEventListener("message", async (ev: MessageEvent) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(ev.data)) as ServerMessage;
      } catch {
        return;
      }
      if (msg.type === "welcome") {
        backoff = 1000;
        opts.onStatus?.("connected", msg.sessionId);
        return;
      }
      if (msg.type === "call") {
        let reply: ClientMessage;
        try {
          const handler = opts.handlers[msg.method];
          if (!handler) throw new Error(`unsupported method ${msg.method}`);
          reply = { type: "result", id: msg.id, ok: true, value: await handler(msg.params) };
        } catch (err) {
          reply = {
            type: "result",
            id: msg.id,
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          };
        }
        if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(reply));
      }
    });

    ws.addEventListener("close", (ev: CloseEvent) => {
      opts.onStatus?.("closed", `${ev.code} ${ev.reason}`.trim());
      if (stopped || FATAL.has(ev.code)) return;
      retry = setTimeout(open, backoff);
      backoff = Math.min(backoff * 2, maxBackoff);
    });
    // Errors are always followed by close; nothing extra to do.
    ws.addEventListener("error", () => {});
  };

  open();
  return () => {
    stopped = true;
    if (retry) clearTimeout(retry);
    socket?.close();
  };
}
