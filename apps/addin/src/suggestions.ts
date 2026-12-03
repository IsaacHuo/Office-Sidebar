import type { HostKind } from "@office-sidebar/sdk";

/** Starter prompts shown on the empty state, per host. */
export const SUGGESTIONS: Record<HostKind, string[]> = {
  excel: [
    "Explain how the selected formula is calculated",
    "Find and fix errors on this sheet",
    "Summarise this table in three bullet points",
    "Build a monthly budget template",
  ],
  word: [
    "Summarise this document",
    "Tighten the selected paragraph",
    "Turn these notes into a structured outline",
    "Check the document for inconsistent terminology",
  ],
  powerpoint: [
    "Draft a 5-slide outline on this topic",
    "Rewrite this slide's bullets to be more concise",
    "Suggest a clearer layout for the current slide",
    "Write speaker notes for every slide",
  ],
  browser: [
    "What can you do inside Office?",
    "How do I connect my own model?",
    "Show me an example of a cell citation",
  ],
};
