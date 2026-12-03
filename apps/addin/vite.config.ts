import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { loadOrCreateToken } from "@office-sidebar/bridge/token";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/**
 * Directory written by `pnpm certs`. os.homedir() follows $HOME, which Git Bash on Windows may
 * point elsewhere, so prefer USERPROFILE there (the same place `scripts/certs.mjs` installs to).
 */
export function certDir(env = process.env, platform = process.platform): string {
  if (env.OFFICE_ADDIN_CERTS_DIR) return env.OFFICE_ADDIN_CERTS_DIR;
  const home = platform === "win32" && env.USERPROFILE ? env.USERPROFILE : homedir();
  return join(home, ".office-addin-dev-certs");
}

/**
 * Read the dev certificate without touching the OS trust store. office-addin-dev-certs'
 * getHttpsServerOptions() silently uninstalls/reinstalls the root CA when it looks at the
 * wrong home directory, which pops trust-store prompts mid-startup.
 */
function devHttps() {
  const dir = certDir();
  const files = ["localhost.crt", "localhost.key", "ca.crt"].map((f) => join(dir, f));
  const missing = files.filter((f) => !existsSync(f));
  if (missing.length) {
    throw new Error(`Dev certificate not found in ${dir}. Run \`pnpm certs\` once, then retry.`);
  }
  const [cert, key, ca] = files.map((f) => readFileSync(f));
  return { cert, key, ca };
}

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

export default defineConfig(({ command }) => {
  const serve = command === "serve" && !process.env.VITEST;
  return {
    plugins: [react(), tailwindcss(), csp()],
    define: {
      // Dev only: lets the pane authenticate to the local bridge. Never baked into builds.
      __BRIDGE_TOKEN__: JSON.stringify(serve ? loadOrCreateToken() : ""),
      __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? "0.0.0"),
    },
    server: serve ? { port: 3000, strictPort: true, https: devHttps() } : undefined,
    build: {
      rollupOptions: {
        input: { taskpane: "taskpane.html", commands: "commands.html" },
      },
    },
  };
});
