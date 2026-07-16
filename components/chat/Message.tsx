import type { ChatMessage } from "@/types/message";
import { cn } from "@/lib/utils";

interface MessageProps {
  message: ChatMessage;
}

/**
 * Renders a single chat message bubble.
 *
 * Keeps the exact same markup/styling as before. Future per-message features
 * (copy button, timestamps, markdown rendering) will live here.
 */
export default function Message({ message }: MessageProps) {
  const isUser = message.role === "user";

  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-2 whitespace-pre-wrap",
          isUser
            ? "bg-blue-600 text-white"
            : "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100",
        )}
      >
        {message.parts.map((part, i) => {
          if (part.type === "text") {
            return <span key={i}>{part.text}</span>;
          }
          return null;
        })}
      </div>
    </div>
  );
}
