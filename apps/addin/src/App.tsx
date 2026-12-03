import { HOST_LABEL, type HostKind } from "@office-sidebar/sdk";
import { useEffect, useState } from "react";
import { Composer } from "./components/Composer.tsx";
import { EmptyState } from "./components/EmptyState.tsx";
import { Header, type Panel } from "./components/Header.tsx";
import { MessageList } from "./components/MessageList.tsx";
import { PlaceholderPanel } from "./components/PlaceholderPanel.tsx";
import { type BridgeStatus, startDevBridge } from "./devBridge.ts";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

const NOT_CONNECTED =
  "No model is connected yet. Model setup arrives in the next milestone; this build only checks that the sidebar loads in ";

export function App({ host, devBridge = true }: { host: HostKind; devBridge?: boolean }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [panel, setPanel] = useState<Panel>("chat");
  const [bridge, setBridge] = useState<BridgeStatus>("off");

  useEffect(() => (devBridge ? startDevBridge(host, setBridge) : undefined), [host, devBridge]);

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const now = Date.now();
    setMessages((m) => [
      ...m,
      { id: `u${now}`, role: "user", text: trimmed },
      { id: `a${now}`, role: "assistant", text: `${NOT_CONNECTED}${HOST_LABEL[host]}.` },
    ]);
    setDraft("");
  };

  return (
    <div className="flex h-full flex-col">
      <Header
        panel={panel}
        onPanel={setPanel}
        onNewChat={() => {
          setMessages([]);
          setDraft("");
          setPanel("chat");
        }}
        bridge={bridge}
      />
      {panel === "chat" ? (
        <>
          <main className="min-h-0 flex-1 overflow-y-auto" aria-live="polite">
            {messages.length === 0 ? (
              <EmptyState host={host} onPick={setDraft} />
            ) : (
              <MessageList messages={messages} />
            )}
          </main>
          <Composer value={draft} onChange={setDraft} onSubmit={send} host={host} />
        </>
      ) : (
        <PlaceholderPanel panel={panel} />
      )}
    </div>
  );
}
