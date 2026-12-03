// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "../src/App.tsx";
import { isDarkColor } from "../src/office.ts";
import { SUGGESTIONS } from "../src/suggestions.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = (host: "excel" | "word" | "powerpoint") =>
  act(() => root.render(<App host={host} devBridge={false} />));
const q = <T extends Element>(sel: string) => container.querySelector<T>(sel);
const buttons = () => [...container.querySelectorAll("button")];

function type(text: string) {
  const ta = q<HTMLTextAreaElement>("textarea");
  if (!ta) throw new Error("no textarea");
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  act(() => {
    setter?.call(ta, text);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return ta;
}

describe("App shell", () => {
  it.each(["excel", "word", "powerpoint"] as const)(
    "shows %s suggestions on the empty state",
    (host) => {
      render(host);
      const labels = buttons().map((b) => b.textContent);
      for (const s of SUGGESTIONS[host]) expect(labels).toContain(s);
    },
  );

  it("picking a suggestion fills the composer", () => {
    render("excel");
    const first = SUGGESTIONS.excel[0] as string;
    act(() =>
      buttons()
        .find((b) => b.textContent === first)
        ?.click(),
    );
    expect(q<HTMLTextAreaElement>("textarea")?.value).toBe(first);
  });

  it("Enter sends, Shift+Enter does not, and send is disabled when empty", () => {
    render("word");
    expect(q<HTMLButtonElement>('button[aria-label="Send"]')?.disabled).toBe(true);
    const ta = type("hello");
    act(() =>
      ta.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", shiftKey: true, bubbles: true }),
      ),
    );
    expect(container.textContent).not.toContain("No model is connected");
    act(() => ta.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(container.textContent).toContain("hello");
    expect(container.textContent).toContain("No model is connected yet");
    expect(ta.value).toBe("");
  });

  it("New chat clears the conversation", () => {
    render("powerpoint");
    const ta = type("hi");
    act(() => ta.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    act(() => q<HTMLButtonElement>('button[aria-label="New chat"]')?.click());
    expect(container.textContent).not.toContain("No model is connected");
  });

  it("Settings toggles a panel and back", () => {
    render("excel");
    const settings = () => q<HTMLButtonElement>('button[aria-label="Settings"]');
    act(() => settings()?.click());
    expect(settings()?.getAttribute("aria-pressed")).toBe("true");
    expect(q("textarea")).toBeNull();
    act(() => settings()?.click());
    expect(q("textarea")).not.toBeNull();
  });
});

describe("isDarkColor", () => {
  it("classifies Office theme backgrounds", () => {
    expect(isDarkColor("#262626")).toBe(true);
    expect(isDarkColor("#FFFFFF")).toBe(false);
    expect(isDarkColor("garbage")).toBe(false);
  });
});
