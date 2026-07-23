"use client";

import type { Message as MessageModel } from "@/types/message";
import { EMPTY_STATE_TEXT } from "@/lib/constants";
import { useAutoScroll } from "@/hooks/useAutoScroll";
import { selectTool, toolStatusLabel } from "@/lib/tools";
import Message from "./Message";

interface MessageListProps {
  messages: MessageModel[];
  onResend: (content: string) => void;
  showThinking?: boolean;
  retry?: () => void;
  hasError?: boolean;
}

export default function MessageList({
  messages,
  onResend,
  showThinking,
  retry,
  hasError,
}: MessageListProps) {
  const scrollRef = useAutoScroll<HTMLDivElement>([messages]);

  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const thinkingLabel = showThinking
    ? toolStatusLabel(lastUser ? selectTool(lastUser.content) : null)
    : "Thinking...";

  return (
    <div
      ref={scrollRef}
      className="flex-1 w-full max-w-3xl mx-auto px-4 pt-6 pb-40 space-y-4"
    >
      {messages.length === 0 && !showThinking ? (
        <p className="text-center text-zinc-500 dark:text-zinc-400">
          {EMPTY_STATE_TEXT}
        </p>
      ) : (
        messages.map((message) => (
          <Message
            key={message.id}
            message={message}
            onResend={onResend}
            retry={retry}
            hasError={hasError}
          />
        ))
      )}
      {showThinking && (
        <div className="flex flex-col items-start">
          <div className="max-w-[80%] rounded-2xl px-4 py-2 bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
            <span className="text-xs text-zinc-500 dark:text-zinc-400 animate-pulse">
              {thinkingLabel}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
