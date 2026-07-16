"use client";

import type { Message as MessageModel } from "@/types/message";
import { EMPTY_STATE_TEXT } from "@/lib/constants";
import { useAutoScroll } from "@/hooks/useAutoScroll";
import Message from "./Message";

interface MessageListProps {
  messages: MessageModel[];
  /** Resend a user message's content through the send pipeline. */
  onResend: (content: string) => void;
}

/**
 * Renders the list of messages (domain shape, which carries the `createdAt`
 * timestamps). The parent `Chat` container is the scroll area now; this keeps
 * generous bottom padding so the last message is never hidden behind the
 * floating (sticky) chat input.
 */
export default function MessageList({ messages, onResend }: MessageListProps) {
  const scrollRef = useAutoScroll<HTMLDivElement>([messages]);

  return (
    <div
      ref={scrollRef}
      className="flex-1 w-full max-w-3xl mx-auto px-4 pt-6 pb-40 space-y-4"
    >
      {messages.length === 0 ? (
        <p className="text-center text-zinc-500 dark:text-zinc-400">
          {EMPTY_STATE_TEXT}
        </p>
      ) : (
        messages.map((message) => (
          <Message key={message.id} message={message} onResend={onResend} />
        ))
      )}
    </div>
  );
}
