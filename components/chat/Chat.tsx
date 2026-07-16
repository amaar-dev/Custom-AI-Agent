"use client";

import { useChatState } from "@/hooks/useChatState";
import MessageList from "./MessageList";
import ChatInput from "./ChatInput";

/**
 * Chat — the main chat container.
 *
 * Owns the AI SDK chat state (via `useChatState`) and coordinates the child
 * components (message list + input). It holds no rendering-specific markup
 * beyond the container that previously wrapped the messages and form, so the
 * UI is identical to before.
 */
export default function Chat() {
  const { input, setInput, messages, isBusy, submit } = useChatState();

  return (
    <div className="flex flex-1 flex-col w-full max-w-3xl mx-auto">
      <MessageList messages={messages} />
      <ChatInput
        value={input}
        onChange={setInput}
        onSubmit={submit}
        disabled={isBusy}
      />
    </div>
  );
}
