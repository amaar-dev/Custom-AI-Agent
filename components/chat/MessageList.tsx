"use client";

import type { ChatMessage } from "@/types/message";
import { EMPTY_STATE_TEXT } from "@/lib/constants";
import { useAutoScroll } from "@/hooks/useAutoScroll";
import Message from "./Message";

interface MessageListProps {
  messages: ChatMessage[];
}

/**
 * Renders the scrollable list of streamed messages.
 *
 * Owns only rendering + auto-scroll behavior (via `useAutoScroll`); it does not
 * own chat state. Shows the empty state when there are no messages, preserving
 * the current UI exactly.
 */
export default function MessageList({ messages }: MessageListProps) {
  const scrollRef = useAutoScroll<HTMLDivElement>([messages]);

  return (
    <div
      ref={scrollRef}
      className="flex-1 overflow-y-auto px-4 py-6 space-y-4"
    >
      {messages.length === 0 ? (
        <p className="text-center text-zinc-500 dark:text-zinc-400">
          {EMPTY_STATE_TEXT}
        </p>
      ) : (
        messages.map((message) => (
          <Message key={message.id} message={message} />
        ))
      )}
    </div>
  );
}
