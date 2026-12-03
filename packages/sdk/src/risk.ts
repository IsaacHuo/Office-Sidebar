/**
 * Risk tags a tool call can carry. The approval policy maps tags to a decision.
 * - read: only reads the document
 * - write: changes content that was empty
 * - overwrite: replaces existing non-empty content
 * - delete: removes sheets, slides, paragraphs, rows...
 * - code: runs model-written code (Office.js)
 * - network: sends data off the machine (web fetch/search)
 * - bulk: touches more than the bulk threshold of cells/objects
 */
export type RiskTag = "read" | "write" | "overwrite" | "delete" | "code" | "network" | "bulk";

export type Decision = "allow" | "ask";

export interface ApprovalPolicy {
  /** Tags that always require confirmation. */
  ask: ReadonlySet<RiskTag>;
  /** Tool names the user allowed for the rest of the session ("don't ask again"). */
  sessionAllowed: ReadonlySet<string>;
}

export const DEFAULT_ASK: ReadonlySet<RiskTag> = new Set<RiskTag>([
  "overwrite",
  "delete",
  "code",
  "network",
  "bulk",
]);

export function defaultPolicy(): ApprovalPolicy {
  return { ask: DEFAULT_ASK, sessionAllowed: new Set() };
}

/**
 * Decide whether a call may run without asking.
 * `code` and `network` are never covered by a session allowance: running
 * arbitrary code or sending data out is confirmed every time.
 */
export function decide(tool: string, tags: readonly RiskTag[], policy: ApprovalPolicy): Decision {
  const risky = tags.filter((t) => policy.ask.has(t));
  if (risky.length === 0) return "allow";
  const alwaysAsk = risky.some((t) => t === "code" || t === "network");
  if (!alwaysAsk && policy.sessionAllowed.has(tool)) return "allow";
  return "ask";
}
