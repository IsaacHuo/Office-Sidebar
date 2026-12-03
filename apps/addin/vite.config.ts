import { loadOrCreateToken } from "@office-sidebar/bridge/token";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { getHttpsServerOptions } from "office-addin-dev-certs";
import { defineConfig, type Plugin } from "vite";

/**
 * Production CSP. Not applied in dev because Vite's HMR/React-refresh preamble is inline.
 * connect-src allows any https endpoint: in zero-install mode the pane calls the user's
 * chosen LLM provider directly.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://appsforoffice.microsoft.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' https:",
  "frame-src 'self' https://appsforoffice.microsoft.com",
  "object-src 'none'",
  "base-uri 'self'",
].join("; ");

function csp(): Plugin {
  return {
    name: "office-sidebar-csp",
    apply: "build",
    transformIndexHtml: (html) =>
      html.replace(
        "<head>",
        `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      ),
  };
}

export default defineConfig(async ({ command }) => {
  const serve = command === "serve" && !process.env.VITEST;
  return {
    plugins: [react(), tailwindcss(), csp()],
    define: {
      // Dev only: lets the pane authenticate to the local bridge. Never baked into builds.
      __BRIDGE_TOKEN__: JSON.stringify(serve ? loadOrCreateToken() : ""),
      __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? "0.0.0"),
    },
    server: serve
      ? { port: 3000, strictPort: true, https: await getHttpsServerOptions() }
      : undefined,
    build: {
      rollupOptions: {
        input: { taskpane: "taskpane.html", commands: "commands.html" },
      },
    },
  };
});
