"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useRef, useState } from "react";
import { CHAT_API_ROUTE } from "@/lib/constants";
import { getMessageText, isChatBusy, messageToUI } from "@/lib/utils";
import type { ChatMessage, Message } from "@/types/message";

interface UseChatStateOptions {
  /** The active conversation's id. Switching this loads its messages. */
  conversationId: string;
  /** The active conversation's stored messages (source of truth). */
  conversationMessages: Message[];
  /** The model to attach to each request for the active conversation. */
  model: string;
  /** Persist the active conversation's messages back to the store. */
  onMessagesChange: (id: string, messages: Message[]) => void;
}

/**
 * Bridges the AI SDK `useChat` streaming engine with the active conversation
 * from the local conversation store.
 *
 * - Streaming and the OpenRouter transport are unchanged; the engine works in
 *   `UIMessage` (with streamed `parts`).
 * - The store keeps the flat domain `Message` shape; this hook maps between the
 *   two (`messageToUI` on load, converting back on sync).
 * - When the active conversation changes, its messages are loaded into the
 *   engine via `setMessages`.
 * - As `useChat` updates (streaming + completed), messages are synced back to
 *   the store via `onMessagesChange`, so switching away never loses them.
 */
export function useChatState({
  conversationId,
  conversationMessages,
  model,
  onMessagesChange,
}: UseChatStateOptions) {
  const [input, setInput] = useState("");
  const { messages, sendMessage, status, setMessages } = useChat({
    transport: new DefaultChatTransport({ api: CHAT_API_ROUTE }),
  });

  // Tracks which conversation is currently loaded into the engine so we know
  // when to load a different one (and avoid a load/sync feedback loop).
  const loadedIdRef = useRef<string | null>(null);
  // Set right after a load so the immediately-following sync (which still sees
  // the pre-load `messages` value) is skipped and can't overwrite the store.
  const justLoadedRef = useRef(false);
  // Preserves per-message `createdAt` across streaming ticks so timestamps are
  // stable for a given message id instead of changing on every render.
  const createdAtRef = useRef<Map<string, number>>(new Map());

  // Load the active conversation's messages when it changes.
  useEffect(() => {
    if (loadedIdRef.current === conversationId) return;
    loadedIdRef.current = conversationId;
    justLoadedRef.current = true;
    // Seed the timestamp cache from the stored messages we're loading.
    createdAtRef.current = new Map(
      conversationMessages.map((m) => [m.id, m.createdAt]),
    );
    setMessages(conversationMessages.map(messageToUI));
    // We intentionally depend only on the id: we load the target's messages
    // once on switch, then `useChat` owns them until the next switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  // Sync live engine messages back to the store (streaming + completed).
  useEffect(() => {
    // Only sync for the conversation that is actually loaded, so a switch that
    // hasn't loaded yet can't overwrite the wrong conversation.
    if (loadedIdRef.current !== conversationId) return;
    // Skip the first sync right after a load: `messages` here is still the
    // previous conversation's value and `setMessages` hasn't applied yet.
    if (justLoadedRef.current) {
      justLoadedRef.current = false;
      return;
    }

    const cache = createdAtRef.current;
    const stored: Message[] = (messages as ChatMessage[]).map((m) => {
      // Reuse the first-seen timestamp for this id; assign one otherwise.
      let createdAt = cache.get(m.id);
      if (createdAt === undefined) {
        createdAt = Date.now();
        cache.set(m.id, createdAt);
      }
      return {
        id: m.id,
        role: m.role,
        content: getMessageText(m),
        createdAt,
      };
    });

    onMessagesChange(conversationId, stored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, conversationId]);

  const isBusy = isChatBusy(status);

  /** Submit the current input as a user message and clear the field. */
  function submit() {
    const text = input.trim();
    if (!text) return;
    // Include the selected model in the request body sent to /api/chat.
    sendMessage({ text }, { body: { model } });
    setInput("");
  }

  /**
   * Resend an existing user message's content through the same send pipeline,
   * producing a new assistant response. Reuses `sendMessage` (no duplicated
   * API logic).
   */
  function resend(content: string) {
    const text = content.trim();
    if (!text || isBusy) return;
    sendMessage({ text }, { body: { model } });
  }

  return {
    input,
    setInput,
    messages,
    status,
    isBusy,
    submit,
    resend,
  };
}

export type UseChatStateReturn = ReturnType<typeof useChatState>;
