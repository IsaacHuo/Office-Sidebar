import { randomBytes, timingSafeEqual } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

/** Per-user secret shared by the bridge server, the dev server and the CLI. */
export function defaultTokenPath(): string {
  if (process.env.OFFICE_SIDEBAR_BRIDGE_TOKEN_FILE)
    return process.env.OFFICE_SIDEBAR_BRIDGE_TOKEN_FILE;
  // os.homedir() follows $HOME, which differs between PowerShell and Git Bash on Windows.
  // LOCALAPPDATA does not, so every shell agrees on one token.
  const base =
    process.platform === "win32" && process.env.LOCALAPPDATA
      ? join(process.env.LOCALAPPDATA, "office-sidebar")
      : join(homedir(), ".office-sidebar");
  return join(base, "bridge-token");
}

export function loadOrCreateToken(path = defaultTokenPath()): string {
  if (existsSync(path)) {
    const t = readFileSync(path, "utf8").trim();
    if (/^[0-9a-f]{64}$/.test(t)) return t;
  }
  mkdirSync(dirname(path), { recursive: true });
  const token = randomBytes(32).toString("hex");
  writeFileSync(path, token, { mode: 0o600 });
  try {
    chmodSync(path, 0o600); // no-op on Windows; the file lives under the user profile
  } catch {
    /* ignore */
  }
  return token;
}

export function readToken(path = defaultTokenPath()): string | undefined {
  if (!existsSync(path)) return undefined;
  return readFileSync(path, "utf8").trim() || undefined;
}

export function tokensEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
