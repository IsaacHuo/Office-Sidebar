import type { ChatMessage } from "../App.tsx";

export function MessageList({ messages }: { messages: ChatMessage[] }) {
  return (
    <ol className="flex flex-col gap-4 px-3 py-4">
      {messages.map((m) =>
        m.role === "user" ? (
          <li
            key={m.id}
            className="ml-8 self-end rounded-2xl bg-subtle px-3 py-2 whitespace-pre-wrap"
          >
            <span className="sr-only">You: </span>
            {m.text}
          </li>
        ) : (
          <li key={m.id} className="px-1 leading-relaxed whitespace-pre-wrap">
            <span className="sr-only">Assistant: </span>
            {m.text}
          </li>
        ),
      )}
    </ol>
  );
}
