import { History, Plus, Settings } from "lucide-react";
import type { ReactNode } from "react";
import type { BridgeStatus } from "../devBridge.ts";

export type Panel = "chat" | "history" | "settings";

export function Header(props: {
  panel: Panel;
  onPanel(p: Panel): void;
  onNewChat(): void;
  bridge: BridgeStatus;
}) {
  const toggle = (p: Panel) => props.onPanel(props.panel === p ? "chat" : p);
  return (
    <header className="flex h-11 shrink-0 items-center gap-1 border-b border-line px-2">
      <h1 className="flex-1 truncate px-1 text-sm font-semibold">Office Sidebar</h1>
      {props.bridge !== "off" && <BridgeDot status={props.bridge} />}
      <IconButton label="New chat" onClick={props.onNewChat}>
        <Plus size={16} />
      </IconButton>
      <IconButton
        label="History"
        pressed={props.panel === "history"}
        onClick={() => toggle("history")}
      >
        <History size={16} />
      </IconButton>
      <IconButton
        label="Settings"
        pressed={props.panel === "settings"}
        onClick={() => toggle("settings")}
      >
        <Settings size={16} />
      </IconButton>
    </header>
  );
}

function IconButton(props: {
  label: string;
  pressed?: boolean;
  onClick(): void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      aria-pressed={props.pressed}
      onClick={props.onClick}
      className="grid size-8 place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink aria-pressed:bg-subtle aria-pressed:text-ink"
    >
      {props.children}
    </button>
  );
}

function BridgeDot({ status }: { status: BridgeStatus }) {
  const color =
    status === "connected"
      ? "bg-green-500"
      : status === "connecting"
        ? "bg-amber-400"
        : "bg-red-500";
  return (
    <span
      className="flex items-center gap-1 px-1 text-[11px] text-muted"
      title={`Dev bridge: ${status}`}
    >
      <span className={`size-2 rounded-full ${color}`} aria-hidden="true" />
      <span className="sr-only">Dev bridge {status}</span>
      dev
    </span>
  );
}
