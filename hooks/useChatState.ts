"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useState } from "react";
import { CHAT_API_ROUTE } from "@/lib/constants";
import { isChatBusy } from "@/lib/utils";

/**
 * Owns the chat state for the whole conversation.
 *
 * Wraps the AI SDK `useChat` hook plus the controlled input state, and exposes
 * a small, stable API that `Chat.tsx` coordinates its children with. This is
 * the extracted, reusable version of the logic that previously lived inline in
 * the chat component — behavior is unchanged (streaming, OpenRouter transport).
 *
 * Future features (chat history, model selection) can hang off this hook
 * without changing the component tree.
 */
export function useChatState() {
  const [input, setInput] = useState("");
  const { messages, sendMessage, status } = useChat({
    transport: new DefaultChatTransport({ api: CHAT_API_ROUTE }),
  });

  const isBusy = isChatBusy(status);

  /** Submit the current input as a user message and clear the field. */
  function submit() {
    const text = input.trim();
    if (!text) return;
    sendMessage({ text });
    setInput("");
  }

  return {
    input,
    setInput,
    messages,
    status,
    isBusy,
    submit,
  };
}

export type UseChatStateReturn = ReturnType<typeof useChatState>;
