"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useRef, useState } from "react";
import { CHAT_API_ROUTE } from "@/lib/constants";
import { getMessageText, messageToUI } from "@/lib/utils";
import { selectTool } from "@/lib/tools";
import { isToolEnabled } from "@/lib/tools/settings";
import type { ToolId } from "@/lib/tools";
import type { ChatMessage, Message } from "@/types/message";

interface UseChatStateOptions {
  conversationId: string;
  conversationMessages: Message[];
  model: string;
  enabledTools: ToolId[];
  onMessagesChange: (id: string, messages: Message[]) => void;
}

export interface UseChatStateReturn {
  input: string;
  setInput: (value: string) => void;
  messages: ChatMessage[];
  status: string;
  isBusy: boolean;
  hasError: boolean;
  showThinking: boolean;
  activeTool: ToolId | null;
  submit: () => void;
  resend: (content: string) => void;
  retry: () => void;
}

const SYNC_DEBOUNCE_MS = 250;

export function useChatState({
  conversationId,
  conversationMessages,
  model,
  enabledTools,
  onMessagesChange,
}: UseChatStateOptions): UseChatStateReturn {
  const [input, setInput] = useState("");
  const [activeTool, setActiveTool] = useState<ToolId | null>(null);
  const {
    messages,
    sendMessage,
    status,
    setMessages,
    regenerate,
  } = useChat({
    transport: new DefaultChatTransport({ api: CHAT_API_ROUTE }),
  });

  const loadedIdRef = useRef<string | null>(null);
  const justLoadedRef = useRef(false);
  const createdAtRef = useRef<Map<string, number>>(new Map());
  const pendingSyncRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Conversation that owns the in-flight request; never follow the selected chat.
  const streamOriginIdRef = useRef<string | null>(null);
  const conversationIdRef = useRef(conversationId);
  const conversationMessagesRef = useRef(conversationMessages);
  const onMessagesChangeRef = useRef(onMessagesChange);

  conversationIdRef.current = conversationId;
  conversationMessagesRef.current = conversationMessages;
  onMessagesChangeRef.current = onMessagesChange;

  const streaming =
    status === "submitted" || status === "streaming";

  // Clear origin binding when the request settles (including errors).
  useEffect(() => {
    if (!streaming) {
      streamOriginIdRef.current = null;
    }
  }, [streaming]);

  // Load the active conversation's messages when it changes — but never clobber
  // an in-flight stream belonging to another conversation.
  useEffect(() => {
    const before = loadedIdRef.current;
    if (before === conversationId) {
      return;
    }

    const origin = streamOriginIdRef.current;
    if (origin && streaming && origin !== conversationId) {
      // Keep engine messages bound to the streaming conversation.
      return;
    }

    loadedIdRef.current = conversationId;
    justLoadedRef.current = true;
    createdAtRef.current = new Map(
      conversationMessages.map((m) => [m.id, m.createdAt]),
    );
    setMessages(conversationMessages.map(messageToUI));
  }, [conversationId, conversationMessages, setMessages, streaming]);

  // After a background stream finishes, load the chat the user is viewing.
  useEffect(() => {
    if (streaming) return;
    if (loadedIdRef.current === conversationId) return;

    loadedIdRef.current = conversationId;
    justLoadedRef.current = true;
    createdAtRef.current = new Map(
      conversationMessagesRef.current.map((m) => [m.id, m.createdAt]),
    );
    setMessages(conversationMessagesRef.current.map(messageToUI));
  }, [streaming, conversationId, setMessages]);

  // Sync live engine messages back to the store (streaming + completed).
  // Always write to the stream origin while a request is in flight.
  useEffect(() => {
    if (justLoadedRef.current) {
      justLoadedRef.current = false;
      return;
    }

    const targetId =
      streaming && streamOriginIdRef.current
        ? streamOriginIdRef.current
        : conversationId;

    if (!targetId) return;

    // While streaming for another chat, still sync — do not require loadedId match.
    if (
      !(streaming && streamOriginIdRef.current) &&
      loadedIdRef.current !== conversationId
    ) {
      return;
    }

    if (pendingSyncRef.current) {
      clearTimeout(pendingSyncRef.current);
    }

    pendingSyncRef.current = setTimeout(() => {
      pendingSyncRef.current = null;
      const origin = streamOriginIdRef.current;
      const writeId =
        (status === "submitted" || status === "streaming") && origin
          ? origin
          : conversationIdRef.current;
      if (!writeId) return;

      try {
        const cache = createdAtRef.current;
        const stored: Message[] = (messages as ChatMessage[]).map((m) => {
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

        if (stored.length > 0 || messages.length === 0) {
          onMessagesChangeRef.current(writeId, stored);
        }
      } catch (error) {
        console.error("[useChatState] sync failed", error);
      }
    }, SYNC_DEBOUNCE_MS);

    return () => {
      if (pendingSyncRef.current) {
        clearTimeout(pendingSyncRef.current);
        pendingSyncRef.current = null;
      }
    };
  }, [messages, conversationId, streaming, status]);

  const viewingStreamOrigin =
    !streamOriginIdRef.current || streamOriginIdRef.current === conversationId;

  const hasError = status === "error" && viewingStreamOrigin;
  const latestMessage = messages[messages.length - 1] as ChatMessage | undefined;
  const assistantHasStartedResponding =
    latestMessage?.role === "assistant" &&
    getMessageText(latestMessage).trim().length > 0;
  const showThinking =
    viewingStreamOrigin &&
    streaming &&
    !assistantHasStartedResponding;

  // Block send while any stream is active (single shared useChat engine).
  const isBusy = streaming;

  function selectEnabledTool(text: string): ToolId | null {
    const tool = selectTool(text, enabledTools);
    return tool && isToolEnabled(tool, enabledTools) ? tool : null;
  }

  function submit() {
    const text = input.trim();
    if (!text || streaming) return;
    setActiveTool(selectEnabledTool(text));
    streamOriginIdRef.current = conversationId;
    loadedIdRef.current = conversationId;
    sendMessage({ text }, { body: { model, conversationId, enabledTools } });
    setInput("");
  }

  function resend(content: string) {
    const text = content.trim();
    if (!text || streaming) return;
    setActiveTool(selectEnabledTool(text));
    streamOriginIdRef.current = conversationId;
    loadedIdRef.current = conversationId;
    sendMessage({ text }, { body: { model, conversationId, enabledTools } });
  }

  function retry() {
    if (status === "error" && typeof regenerate === "function") {
      streamOriginIdRef.current = conversationId;
      loadedIdRef.current = conversationId;
      regenerate({ body: { model, conversationId, enabledTools } });
    }
  }

  return {
    input,
    setInput,
    messages,
    status,
    isBusy,
    hasError,
    showThinking,
    activeTool,
    submit,
    resend,
    retry,
  };
}
