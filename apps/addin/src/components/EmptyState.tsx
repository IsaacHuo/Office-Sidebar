import { HOST_LABEL, type HostKind } from "@office-sidebar/sdk";
import { SUGGESTIONS } from "../suggestions.ts";

export function EmptyState({ host, onPick }: { host: HostKind; onPick(text: string): void }) {
  return (
    <section className="flex flex-col gap-4 px-4 pt-10 pb-4">
      <div>
        <h2 className="text-lg font-semibold">How can I help with this {noun(host)}?</h2>
        <p className="mt-1 text-muted">
          Ask a question or describe a change. Edits are shown before they are applied and can be
          undone.
        </p>
      </div>
      <ul className="flex flex-col gap-2" aria-label={`Suggestions for ${HOST_LABEL[host]}`}>
        {SUGGESTIONS[host].map((s) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => onPick(s)}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-left hover:bg-subtle"
            >
              {s}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function noun(host: HostKind): string {
  return { excel: "workbook", word: "document", powerpoint: "presentation", browser: "file" }[host];
}
