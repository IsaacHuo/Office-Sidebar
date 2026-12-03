import type { HostKind } from "./host.ts";
import type { RiskTag } from "./risk.ts";

/** JSON-serialisable value passed to and returned from tools. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export interface ToolDefinition<Args = Json, Result = Json> {
  name: string;
  description: string;
  /** JSON Schema for the arguments, sent to the model. */
  parameters: { type: "object"; [key: string]: Json };
  /** Static risk tags; `riskOf` on the adapter may add more per call. */
  risk: readonly RiskTag[];
  run(args: Args, ctx: ToolContext): Promise<Result>;
}

export interface ToolContext {
  signal: AbortSignal;
}

/** Where a citation in an answer points. Hosts decide how to navigate there. */
export type CitationRef =
  | { kind: "range"; sheet: string; address: string }
  | { kind: "paragraph"; index: number }
  | { kind: "slide"; index: number; shapeId?: string };

/** Opaque state captured before a write so it can be rolled back. */
export interface Snapshot {
  id: string;
  host: HostKind;
  createdAt: number;
  /** Human-readable scope, e.g. "Sheet1!B2:F20". */
  label: string;
  data: Json;
}

export interface DocumentMetadata {
  /** Stable per-document id, used to bind chat history to a document. */
  documentId: string;
  title: string;
  /** Short description of the current selection, shown above the composer. */
  selection?: string;
}

/**
 * Everything the runtime needs from a host. Each Office host implements one.
 * snapshot/restore/resolveCitation/riskOf are what approvals, undo and
 * clickable citations are built on.
 */
export interface AppAdapter {
  host: HostKind;
  tools: ToolDefinition[];
  buildSystemPrompt(meta: DocumentMetadata): string;
  getMetadata(): Promise<DocumentMetadata>;
  snapshot(scope: Json): Promise<Snapshot>;
  restore(snapshot: Snapshot): Promise<void>;
  resolveCitation(ref: CitationRef): Promise<void>;
  /** Extra risk tags for a concrete call, e.g. `overwrite` when the target is non-empty. */
  riskOf?(tool: string, args: Json): Promise<RiskTag[]>;
}
