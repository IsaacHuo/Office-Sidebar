import type { Panel } from "./Header.tsx";

const COPY: Record<Exclude<Panel, "chat">, { title: string; body: string }> = {
  history: { title: "History", body: "Conversations for this document will be listed here." },
  settings: {
    title: "Settings",
    body: "Model provider, instructions, skills and approval rules will be configured here.",
  },
};

export function PlaceholderPanel({ panel }: { panel: Panel }) {
  if (panel === "chat") return null;
  const c = COPY[panel];
  return (
    <section className="flex-1 px-4 pt-6" aria-labelledby="panel-title">
      <h2 id="panel-title" className="text-base font-semibold">
        {c.title}
      </h2>
      <p className="mt-1 text-muted">{c.body}</p>
    </section>
  );
}
