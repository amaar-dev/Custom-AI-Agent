"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useChatState } from "@/hooks/useChatState";
import { useConversationsContext } from "./ConversationsProvider";
import MessageList from "./MessageList";
import ChatInput from "./ChatInput";
import { DEFAULT_MODEL } from "@/lib/constants";
import { resolveEnabledTools } from "@/lib/tools";
import type { ToolId } from "@/lib/tools";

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

const RefreshIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
    <path d="M21 3v5h-5" />
  </svg>
);

export default function Chat() {
  const {
    currentConversation,
    currentConversationId,
    setConversationMessages,
    setConversationModel,
  } = useConversationsContext();

  const activeModel = currentConversation?.model ?? DEFAULT_MODEL;
  const [enabledTools, setEnabledTools] = useState<ToolId[]>(() =>
    resolveEnabledTools(),
  );

  const {
    input,
    setInput,
    isBusy,
    submit,
    resend,
    hasError,
    showThinking,
    activeTool,
    retry,
  } = useChatState({
    conversationId: currentConversation?.id ?? "",
    conversationMessages: currentConversation?.messages ?? [],
    model: activeModel,
    enabledTools,
    onMessagesChange: setConversationMessages,
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distance > 120);
  }, []);

  const scrollToBottom = useCallback(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, []);

  function submitWithSelectedTools() {
    submit();
    // Tool choices are request-scoped; reset the composer for the next turn.
    setEnabledTools(resolveEnabledTools());
  }

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShowScrollBottom(false);
  }, [currentConversation?.id]);

  if (!currentConversation) {
    return (
      <div className="relative flex flex-1 flex-col w-full overflow-y-auto">
        <div className="flex flex-1 items-center justify-center text-sm text-zinc-500 dark:text-zinc-400">
          Select a conversation or start a new chat.
        </div>
        <ChatInput
          value={input}
          onChange={setInput}
          onSubmit={submitWithSelectedTools}
          sendDisabled={isBusy}
          model={activeModel}
          enabledTools={enabledTools}
          onEnabledToolsChange={setEnabledTools}
          onModelChange={(model) =>
            setConversationModel(currentConversationId ?? "", model)
          }
        />
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="relative flex flex-1 flex-col w-full overflow-y-auto"
    >
      <MessageList
        messages={currentConversation.messages}
        onResend={resend}
        showThinking={showThinking}
        activeTool={activeTool}
        retry={retry}
        hasError={hasError}
      />
      {hasError && (
        <div className="w-full max-w-3xl mx-auto px-4 pb-2">
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
            <span>Something went wrong while generating a response.</span>
            <button
              type="button"
              onClick={retry}
              className="ml-auto flex items-center gap-1 rounded-md bg-red-100 px-2 py-1 font-medium transition-colors hover:bg-red-200 dark:bg-red-900 dark:hover:bg-red-800"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        </div>
      )}
      <ChatInput
        value={input}
        onChange={setInput}
        onSubmit={submitWithSelectedTools}
        sendDisabled={isBusy}
        model={currentConversation.model}
        enabledTools={enabledTools}
        onEnabledToolsChange={setEnabledTools}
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
