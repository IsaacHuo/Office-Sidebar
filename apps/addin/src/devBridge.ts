import { DEFAULT_BRIDGE_PORT } from "@office-sidebar/bridge";
import { connectBridge } from "@office-sidebar/bridge/client";
import type { HostKind } from "@office-sidebar/sdk";

export type BridgeStatus = "off" | "connecting" | "connected" | "closed";

/**
 * Dev builds only: connect to the local bridge so a CLI or coding agent can inspect the pane.
 * The token is injected by the Vite dev server and is empty in production builds.
 */
export function startDevBridge(host: HostKind, onStatus: (s: BridgeStatus) => void): () => void {
  if (!import.meta.env.DEV || !__BRIDGE_TOKEN__) {
    onStatus("off");
    return () => {};
  }
  const title = () => (typeof document !== "undefined" ? document.title : "");
  return connectBridge({
    url: `wss://localhost:${DEFAULT_BRIDGE_PORT}`,
    token: __BRIDGE_TOKEN__,
    info: () => ({ host, documentId: "unknown", title: title(), version: __APP_VERSION__ }),
    handlers: {
      ping: () => ({ pong: true, host, time: Date.now() }),
      metadata: () => ({ host, url: location.href, userAgent: navigator.userAgent }),
    },
    onStatus: (s) => onStatus(s),
  });
}
