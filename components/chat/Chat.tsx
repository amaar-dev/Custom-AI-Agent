"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useChatState } from "@/hooks/useChatState";
import { useConversationsContext } from "./ConversationsProvider";
import MessageList from "./MessageList";
import ChatInput from "./ChatInput";

const ChevronDownIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
);

/**
 * Chat — the main chat container.
 *
 * Reads the active conversation from the shared conversation store and bridges
 * it to the AI SDK streaming engine (`useChatState`). Model selection is
 * per-conversation: it reads/writes `currentConversation.model`.
 *
 * This is the scroll container for the conversation; it also owns the "scroll
 * to bottom" affordance shown when the user has scrolled up away from the
 * latest replies.
 */
export default function Chat() {
  const {
    currentConversation,
    setConversationMessages,
    setConversationModel,
  } = useConversationsContext();

  const { input, setInput, isBusy, submit, resend } = useChatState({
    conversationId: currentConversation.id,
    conversationMessages: currentConversation.messages,
    model: currentConversation.model,
    onMessagesChange: setConversationMessages,
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    // Show the button once we're more than ~120px above the bottom.
    setShowScrollBottom(distance > 120);
  }, []);

  const scrollToBottom = useCallback(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, []);

  // Switch conversations: jump to the latest reply and hide the FAB. Setting
  // state here is intentional and scoped to a conversation change (not mount).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShowScrollBottom(false);
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [currentConversation.id]);

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="relative flex flex-1 flex-col w-full overflow-y-auto"
    >
      <MessageList messages={currentConversation.messages} onResend={resend} />
      <ChatInput
        value={input}
        onChange={setInput}
        onSubmit={submit}
        disabled={isBusy}
        model={currentConversation.model}
        onModelChange={(model) =>
          setConversationModel(currentConversation.id, model)
        }
      />

      {showScrollBottom && (
        <button
          type="button"
          onClick={scrollToBottom}
          aria-label="Scroll to latest"
          className="fixed bottom-24 left-1/2 z-20 flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full border border-black/10 bg-background text-foreground shadow-md transition-colors hover:bg-accent dark:border-white/10 dark:bg-[#303030] dark:text-white dark:hover:bg-[#3a3a3a]"
        >
          <ChevronDownIcon />
        </button>
      )}
    </div>
  );
}
