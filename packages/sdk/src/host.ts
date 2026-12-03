/** Office hosts the sidebar runs in. `browser` = opened outside Office (dev preview). */
export type HostKind = "excel" | "word" | "powerpoint" | "browser";

/**
 * Map the `host` value reported by `Office.onReady` to our host kind.
 * Takes a plain string so this stays testable without Office.js.
 */
export function hostFromOffice(host: string | null | undefined): HostKind {
  switch (host) {
    case "Excel":
      return "excel";
    case "Word":
      return "word";
    case "PowerPoint":
      return "powerpoint";
    default:
      return "browser";
  }
}

export const HOST_LABEL: Record<HostKind, string> = {
  excel: "Excel",
  word: "Word",
  powerpoint: "PowerPoint",
  browser: "Browser preview",
};
