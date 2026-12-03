import { HOST_LABEL, type HostKind } from "@office-sidebar/sdk";
import { ArrowUp } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef } from "react";

export function Composer(props: {
  value: string;
  onChange(v: string): void;
  onSubmit(v: string): void;
  host: HostKind;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  // Grow with content up to ~8 lines, and focus when a suggestion fills the box.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
    if (props.value) el.focus();
  }, [props.value]);

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      props.onSubmit(props.value);
    }
  };
  const empty = props.value.trim() === "";

  return (
    <form
      className="shrink-0 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit(props.value);
      }}
    >
      <div className="rounded-xl border border-line bg-surface p-2 shadow-sm focus-within:border-accent">
        <label htmlFor="composer" className="sr-only">
          Message
        </label>
        <textarea
          id="composer"
          ref={ref}
          rows={1}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={`Ask about this ${HOST_LABEL[props.host]} file…`}
          className="block max-h-40 w-full resize-none bg-transparent px-1 py-1 outline-none placeholder:text-muted"
        />
        <div className="flex items-center justify-between pt-1">
          <span className="px-1 text-[11px] text-muted">
            Enter to send · Shift+Enter for a new line
          </span>
          <button
            type="submit"
            aria-label="Send"
            disabled={empty}
            className="grid size-7 place-items-center rounded-lg bg-accent text-accent-ink disabled:opacity-40"
          >
            <ArrowUp size={16} />
          </button>
        </div>
      </div>
    </form>
  );
}
