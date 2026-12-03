import { type HostKind, hostFromOffice } from "@office-sidebar/sdk";

export interface OfficeEnv {
  host: HostKind;
  dark: boolean;
}

/** Resolve the Office host, or `browser` when the page is opened outside Office. */
export async function initOffice(timeoutMs = 3000): Promise<OfficeEnv> {
  const fallback: OfficeEnv = { host: "browser", dark: prefersDark() };
  if (typeof Office === "undefined") return fallback;
  const info = await Promise.race([
    Office.onReady(),
    new Promise<null>((r) => setTimeout(() => r(null), timeoutMs)),
  ]);
  if (!info) return fallback;
  const host = hostFromOffice(info.host as unknown as string | null);
  return { host, dark: officeIsDark() ?? prefersDark() };
}

function prefersDark(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
}

/** Office exposes theme colours, not a mode; infer it from background luminance. */
function officeIsDark(): boolean | undefined {
  const bg = Office.context?.officeTheme?.bodyBackgroundColor;
  return bg ? isDarkColor(bg) : undefined;
}

export function isDarkColor(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m?.[1]) return false;
  const n = Number.parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}
