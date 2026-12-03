import http from "node:http";
import https from "node:https";
import { loadDevCerts } from "./certs.ts";
import { BRIDGE_METHODS, DEFAULT_BRIDGE_PORT, type SessionSummary } from "./protocol.ts";
import { startBridgeServer } from "./server.ts";
import { loadOrCreateToken, readToken } from "./token.ts";

const USAGE = `office-sidebar-bridge <command>

  serve                           start the bridge on https://localhost:${DEFAULT_BRIDGE_PORT}
  list                            list connected task panes
  ping <session|host>             round-trip to a pane
  call <session|host> <method> [json-params]
                                  methods: ${BRIDGE_METHODS.join(", ")}

env: OFFICE_SIDEBAR_BRIDGE_PORT, OFFICE_SIDEBAR_BRIDGE_TOKEN_FILE`;

const port = Number(process.env.OFFICE_SIDEBAR_BRIDGE_PORT ?? DEFAULT_BRIDGE_PORT);

async function main(argv: string[]): Promise<number> {
  const [cmd, ...rest] = argv;
  switch (cmd) {
    case "serve":
      return serve();
    case "list": {
      const sessions = (await api("GET", "/sessions")) as SessionSummary[];
      if (sessions.length === 0) console.log("no panes connected");
      for (const s of sessions) {
        console.log(`${s.sessionId}  ${s.host.padEnd(10)} ${s.title}  (v${s.version})`);
      }
      return 0;
    }
    case "ping":
    case "call": {
      const target = rest[0];
      const method = cmd === "ping" ? "ping" : rest[1];
      const raw = cmd === "ping" ? undefined : rest[2];
      if (!target || !method) return usage();
      const params = raw ? JSON.parse(raw) : null;
      const started = Date.now();
      const res = await api("POST", `/sessions/${encodeURIComponent(target)}/call`, {
        method,
        params,
      });
      console.log(JSON.stringify(res, null, 2));
      if (cmd === "ping") console.log(`round trip ${Date.now() - started} ms`);
      return (res as { ok?: boolean }).ok ? 0 : 1;
    }
    default:
      return usage();
  }
}

function usage(): number {
  console.error(USAGE);
  return 2;
}

async function serve(): Promise<number> {
  const certs = loadDevCerts();
  if (!certs) {
    console.error("Dev certificates not found. Run `pnpm certs` first.");
    return 1;
  }
  const token = loadOrCreateToken();
  const server = await startBridgeServer({ token, port, tls: certs });
  console.log(`bridge listening on ${server.url} (wss for panes, bearer-token HTTP for the CLI)`);
  await new Promise<void>((resolve) => {
    const stop = () => resolve();
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  });
  await server.close();
  return 0;
}

function api(method: "GET" | "POST", path: string, body?: unknown): Promise<unknown> {
  const token = readToken();
  if (!token) throw new Error("No bridge token. Start the bridge first: pnpm bridge:serve");
  const certs = loadDevCerts();
  const payload = body === undefined ? undefined : JSON.stringify(body);
  const lib = certs ? https : http;
  return new Promise((resolve, reject) => {
    const req = lib.request(
      {
        host: "localhost",
        port,
        path,
        method,
        ca: certs?.ca,
        headers: {
          authorization: `Bearer ${token}`,
          ...(payload ? { "content-type": "application/json" } : {}),
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          try {
            const json = JSON.parse(text) as unknown;
            if ((res.statusCode ?? 500) >= 400 && res.statusCode !== 502) {
              reject(new Error(`${res.statusCode}: ${(json as { error?: string }).error ?? text}`));
            } else resolve(json);
          } catch {
            reject(new Error(`${res.statusCode}: ${text}`));
          }
        });
      },
    );
    req.on("error", (err) =>
      reject(
        new Error(
          `cannot reach bridge on port ${port}: ${err.message}. Is \`pnpm bridge:serve\` running?`,
        ),
      ),
    );
    if (payload) req.write(payload);
    req.end();
  });
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  },
);
