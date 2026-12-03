import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { WebSocket as NodeWebSocket } from "ws";
import { connectBridge } from "../src/client.ts";
import { CLOSE, type SessionInfo } from "../src/protocol.ts";
import { type BridgeServer, startBridgeServer } from "../src/server.ts";

const TOKEN = "a".repeat(64);
const ORIGIN = "https://localhost:3000";
const INFO: SessionInfo = { host: "excel", documentId: "doc-1", title: "Book1", version: "0.0.0" };

let server: BridgeServer;
beforeEach(async () => {
  server = await startBridgeServer({ token: TOKEN, helloTimeoutMs: 300, callTimeoutMs: 500 });
});
afterEach(async () => {
  await server.close();
});

const wsUrl = () => server.url.replace(/^http/, "ws");

function rawSocket(origin?: string) {
  return new NodeWebSocket(wsUrl(), origin ? { headers: { origin } } : {});
}

function closeCode(ws: NodeWebSocket): Promise<number> {
  return new Promise((resolve) => ws.on("close", (code) => resolve(code)));
}

async function http(path: string, init: RequestInit & { token?: string | null } = {}) {
  const { token = TOKEN, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (token) headers.set("authorization", `Bearer ${token}`);
  return fetch(`${server.url}${path}`, { ...rest, headers });
}

/** A fake task pane using the real client code over a Node socket that can set Origin. */
function pane(handlers?: Partial<Parameters<typeof connectBridge>[0]["handlers"]>) {
  let resolveConnected: (id: string) => void;
  const connected = new Promise<string>((r) => {
    resolveConnected = r;
  });
  const stop = connectBridge({
    url: wsUrl(),
    token: TOKEN,
    info: () => INFO,
    handlers: {
      ping: () => ({ pong: true }),
      metadata: () => ({ title: INFO.title }),
      ...handlers,
    },
    createSocket: (u) =>
      new NodeWebSocket(u, { headers: { origin: ORIGIN } }) as unknown as WebSocket,
    onStatus: (s, d) => {
      if (s === "connected" && d) resolveConnected(d);
    },
  });
  return { connected, stop };
}

describe("websocket auth", () => {
  it("rejects a foreign origin", async () => {
    expect(await closeCode(rawSocket("https://evil.example"))).toBe(CLOSE.forbiddenOrigin);
  });
  it("rejects a missing origin", async () => {
    expect(await closeCode(rawSocket())).toBe(CLOSE.forbiddenOrigin);
  });
  it("rejects a wrong token", async () => {
    const ws = rawSocket(ORIGIN);
    ws.on("open", () => ws.send(JSON.stringify({ type: "hello", token: "b".repeat(64), ...INFO })));
    expect(await closeCode(ws)).toBe(CLOSE.unauthorized);
  });
  it("closes when no hello arrives", async () => {
    expect(await closeCode(rawSocket(ORIGIN))).toBe(CLOSE.helloTimeout);
  });
});

describe("http api", () => {
  it("requires the bearer token", async () => {
    expect((await http("/sessions", { token: null })).status).toBe(401);
    expect((await http("/sessions", { token: "c".repeat(64) })).status).toBe(401);
  });
  it("refuses browser requests even with the token", async () => {
    const res = await http("/sessions", { headers: { origin: "https://evil.example" } });
    expect(res.status).toBe(403);
  });
  it("lists sessions and round-trips a ping", async () => {
    const p = pane();
    const id = await p.connected;
    const list = (await (await http("/sessions")).json()) as Array<{
      sessionId: string;
      host: string;
    }>;
    expect(list).toEqual([expect.objectContaining({ sessionId: id, host: "excel" })]);

    for (const target of [id, "excel"]) {
      const res = await http(`/sessions/${target}/call`, {
        method: "POST",
        body: JSON.stringify({ method: "ping" }),
      });
      expect(await res.json()).toEqual({ ok: true, value: { pong: true } });
    }
    p.stop();
  });
  it("rejects unknown methods", async () => {
    const p = pane();
    const id = await p.connected;
    const res = await http(`/sessions/${id}/call`, {
      method: "POST",
      body: JSON.stringify({ method: "exec", params: "alert(1)" }),
    });
    expect(res.status).toBe(400);
    p.stop();
  });
  it("reports handler errors and timeouts", async () => {
    const p = pane({
      ping: () => {
        throw new Error("boom");
      },
      metadata: () => new Promise(() => {}),
    });
    const id = await p.connected;
    const call = (method: string) =>
      http(`/sessions/${id}/call`, { method: "POST", body: JSON.stringify({ method }) });
    expect(await (await call("ping")).json()).toEqual({ ok: false, error: "boom" });
    expect(await (await call("metadata")).json()).toEqual({
      ok: false,
      error: "timeout after 500ms",
    });
    p.stop();
  });
  it("404s an unknown session", async () => {
    const res = await http("/sessions/nope/call", {
      method: "POST",
      body: JSON.stringify({ method: "ping" }),
    });
    expect(res.status).toBe(404);
  });
});
