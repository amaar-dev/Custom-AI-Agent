"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Conversation } from "@/types/conversation";
import type { Message } from "@/types/message";
import { DEFAULT_MODEL } from "@/lib/constants";
import { deriveTitle, generateId } from "@/lib/utils";
import {
  createConversation as dbCreateConversation,
  getConversations as dbGetConversations,
  saveMessages as dbSaveMessages,
  updateConversation as dbUpdateConversation,
} from "@/lib/supabase/queries";

/** Build a fresh, empty conversation. */
function createConversation(model: string = DEFAULT_MODEL): Conversation {
  const now = Date.now();
  return {
    id: generateId(),
    title: "",
    model,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

/**
 * useConversations — the single owner of conversation state, now backed by
 * Supabase persistence.
 *
 * - On mount it loads conversations (and their messages) from Supabase and
 *   restores them; if none exist it creates a fresh one.
 * - Every mutation updates local React state optimistically (so the UI/
 *   streaming experience is unchanged) and mirrors the change to Supabase.
 * - Message writes are debounced so streaming doesn't hammer the database.
 *
 * The return shape is identical to the previous local-only version, so no UI
 * component or the `useChatState` bridge needed to change.
 */
export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>(() => [
    createConversation(),
  ]);
  const [currentConversationId, setCurrentConversationId] = useState<string>(
    () => conversations[0].id,
  );

  // Debounce timers + latest snapshot per conversation for message saves.
  const saveTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const pendingSave = useRef<
    Map<string, { messages: Message[]; updatedAt: number }>
  >(new Map());

  // Load persisted conversations on mount.
  useEffect(() => {
    let active = true;
    (async () => {
      const loaded = await dbGetConversations();
      if (!active) return;
      if (loaded.length > 0) {
        setConversations(loaded);
        setCurrentConversationId(loaded[0].id);
      } else {
        // No history yet: persist the initial empty conversation.
        const fresh = createConversation();
        setConversations([fresh]);
        setCurrentConversationId(fresh.id);
        void dbCreateConversation(fresh);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Flush any pending debounced saves on unmount.
  useEffect(() => {
    const timers = saveTimers.current;
    const pending = pendingSave.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      pending.forEach((p, id) => {
        void dbSaveMessages(id, p.messages, p.updatedAt);
      });
    };
  }, []);

  const currentConversation = useMemo(
    () =>
      conversations.find((c) => c.id === currentConversationId) ??
      conversations[0],
    [conversations, currentConversationId],
  );

  /** Schedule a debounced message save for a conversation. */
  const scheduleSave = useCallback(
    (id: string, messages: Message[], updatedAt: number) => {
      pendingSave.current.set(id, { messages, updatedAt });
      const existing = saveTimers.current.get(id);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => {
        const snapshot = pendingSave.current.get(id);
        saveTimers.current.delete(id);
        pendingSave.current.delete(id);
        if (snapshot) {
          void dbSaveMessages(id, snapshot.messages, snapshot.updatedAt);
        }
      }, 600);
      saveTimers.current.set(id, timer);
    },
    [],
  );

  /** Create a new empty conversation and switch to it immediately. */
  const newConversation = useCallback(() => {
    const conversation = createConversation();
    setConversations((prev) => [conversation, ...prev]);
    setCurrentConversationId(conversation.id);
    void dbCreateConversation(conversation);
  }, []);

  /** Switch the active conversation. */
  const selectConversation = useCallback((id: string) => {
    setCurrentConversationId(id);
  }, []);

  /**
   * Replace the messages of a conversation. Bumps `updatedAt` when the message
   * set actually changes, auto-derives the title from the first user message
   * while still untitled, and persists (debounced) to Supabase.
   */
  const setConversationMessages = useCallback(
    (id: string, messages: Message[]) => {
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          if (c.messages === messages) return c;

          let title = c.title;
          let titleChanged = false;
          if (!title) {
            const firstUser = messages.find((m) => m.role === "user");
            if (firstUser && firstUser.content.trim()) {
              title = deriveTitle(firstUser.content);
              titleChanged = true;
            }
          }

          const updatedAt = Date.now();
          // Persist a newly-derived title immediately (small, one-off write).
          if (titleChanged) void dbUpdateConversation(id, { title, updatedAt });
          // Debounce message writes (fired repeatedly during streaming).
          scheduleSave(id, messages, updatedAt);

          return { ...c, messages, title, updatedAt };
        }),
      );
    },
    [scheduleSave],
  );

  /** Update the model remembered for a conversation. */
  const setConversationModel = useCallback((id: string, model: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, model } : c)),
    );
    void dbUpdateConversation(id, { model });
  }, []);

  /** Rename a conversation's title. */
  const renameConversation = useCallback((id: string, title: string) => {
    const updatedAt = Date.now();
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title, updatedAt } : c)),
    );
    void dbUpdateConversation(id, { title, updatedAt });
  }, []);

  return {
    conversations,
    currentConversationId,
    currentConversation,
    newConversation,
    selectConversation,
    setConversationMessages,
    setConversationModel,
    renameConversation,
  };
}

export type UseConversationsReturn = ReturnType<typeof useConversations>;
