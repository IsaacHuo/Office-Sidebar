/**
 * Wire protocol between the task pane (client) and the dev bridge (server).
 * Browser-safe: no Node imports here.
 */

export const DEFAULT_BRIDGE_PORT = 4017;
/** Origins allowed to open the WebSocket. The task pane dev server runs here. */
export const DEFAULT_ALLOWED_ORIGINS = ["https://localhost:3000"];

export interface SessionInfo {
  host: string;
  documentId: string;
  title: string;
  /** Add-in version, for spotting stale panes. */
  version: string;
}

export interface SessionSummary extends SessionInfo {
  sessionId: string;
  connectedAt: number;
}

/** Methods the CLI may invoke on a pane. Kept deliberately small: no arbitrary code. */
export type BridgeMethod = "ping" | "metadata";
export const BRIDGE_METHODS: readonly BridgeMethod[] = ["ping", "metadata"];

export type ClientMessage =
  | ({ type: "hello"; token: string } & SessionInfo)
  | { type: "result"; id: string; ok: true; value: unknown }
  | { type: "result"; id: string; ok: false; error: string };

export type ServerMessage =
  | { type: "welcome"; sessionId: string }
  | { type: "call"; id: string; method: BridgeMethod; params: unknown };

/** WebSocket close codes used by the server. */
export const CLOSE = {
  unauthorized: 4401,
  forbiddenOrigin: 4403,
  helloTimeout: 4408,
  protocol: 4400,
} as const;

export function isBridgeMethod(m: unknown): m is BridgeMethod {
  return typeof m === "string" && (BRIDGE_METHODS as readonly string[]).includes(m);
}
