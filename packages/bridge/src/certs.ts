import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/** Certificates installed by `pnpm certs` (office-addin-dev-certs). */
export interface DevCerts {
  key: Buffer;
  cert: Buffer;
  ca: Buffer;
}

export function devCertDir(): string {
  return join(homedir(), ".office-addin-dev-certs");
}

export function loadDevCerts(dir = devCertDir()): DevCerts | undefined {
  const files = ["localhost.key", "localhost.crt", "ca.crt"].map((f) => join(dir, f));
  if (!files.every((f) => existsSync(f))) return undefined;
  const [key, cert, ca] = files.map((f) => readFileSync(f));
  return { key: key as Buffer, cert: cert as Buffer, ca: ca as Buffer };
}
