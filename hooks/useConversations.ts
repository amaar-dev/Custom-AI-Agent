"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Conversation } from "@/types/conversation";
import type { Message } from "@/types/message";
import { DEFAULT_MODEL } from "@/lib/constants";
import {
  DEFAULT_GLOBAL_TOOL_SETTINGS,
  type ToolSettings,
} from "@/lib/tools";
import { deriveTitle, generateId } from "@/lib/utils";
import {
  createConversation as dbCreateConversation,
  getConversations as dbGetConversations,
  saveMessages as dbSaveMessages,
  updateConversation as dbUpdateConversation,
  deleteConversation as dbDeleteConversation,
  isNotFoundError,
  ConversationPersistError,
} from "@/lib/supabase/queries";

function indexMemory(
  conversationId: string,
  messages: Message[],
) {
  return fetch("/api/memory/index", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ conversationId, messages }),
  }).catch((error) => {
    console.error("[memory/index]", error);
  });
}

interface UseConversationsOptions {
  userId?: string;
  /** False while AuthProvider is still resolving the session. */
  authReady?: boolean;
}

interface UseConversationsReturn {
  conversations: Conversation[];
  currentConversationId: string | null;
  currentConversation: Conversation | null;
  globalToolSettings: ToolSettings;
  newConversation: () => void;
  selectConversation: (id: string) => void;
  setConversationMessages: (id: string, messages: Message[]) => void;
  setConversationModel: (id: string, model: string) => void;
  renameConversation: (id: string, title: string) => void;
  deleteConversation: (id: string) => void;
  isDraft: (id: string) => boolean;
}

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

export function useConversations({
  userId,
  authReady = true,
}: UseConversationsOptions = {}): UseConversationsReturn {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const globalToolSettings = DEFAULT_GLOBAL_TOOL_SETTINGS;

  const saveTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const pendingSave = useRef<
    Map<string, { messages: Message[]; updatedAt: number }>
  >(new Map());
  const pendingCreationsRef = useRef<Map<string, Promise<void>>>(new Map());
  const draftIdRef = useRef<string | null>(null);
  const userIdRef = useRef<string | undefined>(userId);
  const validIdsRef = useRef<Set<string>>(new Set());
  /** IDs proven to exist in Supabase (loaded or createConversation verified). */
  const persistedIdsRef = useRef<Set<string>>(new Set());
  const loadGenerationRef = useRef(0);
  const conversationsRef = useRef<Conversation[]>(conversations);
  // Stable ref so beginPersist catch can call handleStale without TDZ cycles.
  const handleStaleConversationRef = useRef<((id: string) => void) | null>(null);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  const syncValidIds = useCallback((list: Conversation[]) => {
    validIdsRef.current = new Set(list.map((c) => c.id));
  }, []);

  useEffect(() => {
    syncValidIds(conversations);
  }, [conversations, syncValidIds]);

  const isDraft = useCallback((id: string) => {
    return draftIdRef.current === id;
  }, []);

  const cancelSaveTimers = useCallback((id: string) => {
    const timerId = saveTimers.current.get(id);
    if (timerId) clearTimeout(timerId);
    saveTimers.current.delete(id);
    pendingSave.current.delete(id);
  }, []);

  /**
   * Draft → Persisting → Persisted.
   * Must run OUTSIDE setState updaters (React may double-invoke those).
   * Returns the in-flight promise so callers can await it.
   */
  const beginPersistConversation = useCallback(
    (conversation: Conversation): Promise<void> => {
      const id = conversation.id;

      if (persistedIdsRef.current.has(id)) {
        console.log("[persist-lifecycle] already persisted", { conversationId: id });
        return Promise.resolve();
      }

      const existing = pendingCreationsRef.current.get(id);
      if (existing) {
        console.log("[persist-lifecycle] already persisting", { conversationId: id });
        return existing;
      }

      console.log("[persist-lifecycle] Draft → Persisting", {
        conversationId: id,
        title: conversation.title,
        model: conversation.model,
      });

      // Leave draft only when we actually start the create call.
      if (draftIdRef.current === id) {
        draftIdRef.current = null;
      }

      const creationPromise = dbCreateConversation(
        {
          id: conversation.id,
          title: conversation.title,
          model: conversation.model,
          createdAt: conversation.createdAt,
          updatedAt: conversation.updatedAt,
        },
        userIdRef.current,
      )
        .then((result) => {
          persistedIdsRef.current.add(result.id);
          console.log("[persist-lifecycle] Persisting → Persisted", {
            conversationId: result.id,
            persistedIds: [...persistedIdsRef.current],
          });
        })
        .catch((error) => {
          persistedIdsRef.current.delete(id);
          // Return to Draft so a later message can retry.
          draftIdRef.current = id;
          cancelSaveTimers(id);

          const details =
            error instanceof ConversationPersistError
              ? error.toJSON()
              : error;
          console.error(
            "[persist-lifecycle] Persisting → Draft (createConversation failed)",
            { conversationId: id, exception: details },
          );

          if (isNotFoundError(error)) {
            handleStaleConversationRef.current?.(id);
          }
          throw error;
        })
        .finally(() => {
          pendingCreationsRef.current.delete(id);
        });

      pendingCreationsRef.current.set(id, creationPromise);
      return creationPromise;
    },
    [cancelSaveTimers],
  );

  /** Ensure exactly one local draft exists; never mint a second UUID. */
  const ensureSingleDraft = useCallback(() => {
    setConversations((prev) => {
      if (draftIdRef.current) {
        const existing = prev.find((c) => c.id === draftIdRef.current);
        if (existing) {
          setCurrentConversationId((cur) => cur ?? existing.id);
          return prev;
        }
      }

      // Already have conversations (e.g. loaded from DB) — do not invent a draft.
      if (prev.length > 0) {
        setCurrentConversationId((cur) => cur ?? prev[0].id);
        return prev;
      }

      const draft = createConversation();
      draftIdRef.current = draft.id;
      setCurrentConversationId(draft.id);
      return [draft];
    });
  }, []);

  // Evict a stale / deleted / unowned conversation ID from client state & auto-redirect
  const handleStaleConversation = useCallback(
    (id: string) => {
      if (pendingCreationsRef.current.has(id)) {
        return;
      }
      cancelSaveTimers(id);
      if (draftIdRef.current === id) {
        draftIdRef.current = null;
      }
      validIdsRef.current.delete(id);
      persistedIdsRef.current.delete(id);

      setConversations((prev) => {
        const next = prev.filter((c) => c.id !== id);
        if (next.length === 0) {
          const draft = createConversation();
          draftIdRef.current = draft.id;
          setCurrentConversationId(draft.id);
          syncValidIds([draft]);
          return [draft];
        }
        setCurrentConversationId((curId) => {
          if (curId === id) {
            return next[0].id;
          }
          return curId;
        });
        syncValidIds(next);
        return next;
      });
    },
    [cancelSaveTimers, syncValidIds],
  );

  handleStaleConversationRef.current = handleStaleConversation;

  const loadConversations = useCallback(async () => {
    if (!authReady) return;

    const generation = ++loadGenerationRef.current;

    try {
      // Logged out: drop any prior session state, then ensure one local draft.
      if (!userId) {
        if (generation !== loadGenerationRef.current) return;
        pendingCreationsRef.current.clear();
        pendingSave.current.clear();
        saveTimers.current.forEach((timerId) => clearTimeout(timerId));
        saveTimers.current.clear();
        persistedIdsRef.current.clear();
        draftIdRef.current = null;
        setConversations([]);
        setCurrentConversationId(null);
        ensureSingleDraft();
        return;
      }

      const loaded = await dbGetConversations(userId);
      if (generation !== loadGenerationRef.current) return;

      // Preserve any in-flight local draft / pending create so we never
      // replace its UUID with a newly generated one mid-lifecycle.
      const preserveIds = new Set<string>([
        ...pendingCreationsRef.current.keys(),
      ]);
      if (draftIdRef.current) {
        preserveIds.add(draftIdRef.current);
      }

      if (loaded.length > 0) {
        for (const c of loaded) {
          persistedIdsRef.current.add(c.id);
        }
        setConversations((prev) => {
          const preserved = prev.filter(
            (c) =>
              preserveIds.has(c.id) && !loaded.some((l) => l.id === c.id),
          );
          return [...preserved, ...loaded];
        });

        setCurrentConversationId((prev) => {
          if (prev && (preserveIds.has(prev) || loaded.some((c) => c.id === prev))) {
            return prev;
          }
          if (draftIdRef.current && preserveIds.has(draftIdRef.current)) {
            return draftIdRef.current;
          }
          return loaded[0].id;
        });
      } else {
        // Empty DB — reuse the existing draft UUID; never mint a second one.
        ensureSingleDraft();
      }
    } catch (error) {
      console.error("[useConversations] Failed to load conversations", error);
    }
  }, [userId, authReady, ensureSingleDraft]);

  useEffect(() => {
    if (!authReady) return;

    let active = true;
    (async () => {
      await loadConversations();
      if (!active) return;
    })();
    return () => {
      active = false;
    };
  }, [loadConversations, authReady]);

  // Clean up pending timers on unmount without attempting to save discarded drafts or non-existent IDs
  useEffect(() => {
    const timers = saveTimers.current;
    const pending = pendingSave.current;
    const pendingCreations = pendingCreationsRef.current;
    const persistedIds = persistedIdsRef.current;
    return () => {
      timers.forEach((timerId) => clearTimeout(timerId));
      const validIds = validIdsRef.current;
      const draftId = draftIdRef.current;
      pending.forEach(async (p, id) => {
        if (!validIds.has(id) || id === draftId) {
          pending.delete(id);
          return;
        }
        const pendingCreation = pendingCreations.get(id);
        if (pendingCreation) {
          try {
            await pendingCreation;
          } catch (error) {
            console.error(
              "[useConversations.unmountSaveMessages] blocked — createConversation failed",
              error instanceof ConversationPersistError ? error.toJSON() : error,
            );
            return;
          }
        }
        if (!persistedIds.has(id)) {
          console.error(
            "[useConversations.unmountSaveMessages] blocked — conversation row not proven in Supabase",
            { conversationId: id },
          );
          return;
        }
        dbSaveMessages(id, p.messages, p.updatedAt, userIdRef.current)
          .then(() => indexMemory(id, p.messages))
          .catch((error) => {
            console.error("[useConversations.unmountSaveMessages]", error);
          });
      });
    };
  }, []);

  const newConversation = useCallback(() => {
    // If an empty draft exists, discard it first
    const currentDraftId = draftIdRef.current;
    if (currentDraftId) {
      setConversations((prev) => {
        const draftConv = prev.find((c) => c.id === currentDraftId);
        if (draftConv && draftConv.messages.length === 0) {
          cancelSaveTimers(currentDraftId);
          draftIdRef.current = null;
          return prev.filter((c) => c.id !== currentDraftId);
        }
        return prev;
      });
    }

    const conversation = createConversation();
    draftIdRef.current = conversation.id;
    setConversations((prev) => [conversation, ...prev]);
    setCurrentConversationId(conversation.id);
  }, [cancelSaveTimers]);

  const currentConversation = useMemo(() => {
    if (conversations.length === 0) return null;
    if (currentConversationId) {
      return conversations.find((c) => c.id === currentConversationId) ?? null;
    }
    return conversations[0] ?? null;
  }, [conversations, currentConversationId]);

  const scheduleSave = useCallback(
    (id: string, messages: Message[], updatedAt: number) => {
      if (!validIdsRef.current.has(id) || draftIdRef.current === id) {
        return;
      }
      pendingSave.current.set(id, { messages: [...messages], updatedAt });
      const existing = saveTimers.current.get(id);
      if (existing) clearTimeout(existing);

      const timer = setTimeout(async () => {
        const snapshot = pendingSave.current.get(id);
        saveTimers.current.delete(id);
        pendingSave.current.delete(id);

        if (
          !snapshot ||
          !validIdsRef.current.has(id) ||
          draftIdRef.current === id
        ) {
          return;
        }

        // Gate: createConversation must succeed (and prove the row) before saveMessages.
        const pendingCreation = pendingCreationsRef.current.get(id);
        if (pendingCreation) {
          try {
            await pendingCreation;
          } catch (error) {
            console.error(
              "[useConversations.scheduleSave] blocked — createConversation failed; saveMessages not called",
              error instanceof ConversationPersistError ? error.toJSON() : error,
            );
            return;
          }
        }

        if (!persistedIdsRef.current.has(id)) {
          console.error(
            "[useConversations.scheduleSave] blocked — conversation row not proven in Supabase; saveMessages not called",
            { conversationId: id },
          );
          return;
        }

        try {
          await dbSaveMessages(
            id,
            snapshot.messages,
            snapshot.updatedAt,
            userIdRef.current,
          );
          await indexMemory(id, snapshot.messages);
        } catch (error) {
          console.error("[useConversations.scheduleSaveMessages]", error);
          if (isNotFoundError(error)) {
            handleStaleConversation(id);
          }
        }
      }, 600);

      saveTimers.current.set(id, timer);
    },
    [handleStaleConversation],
  );

  const selectConversation = useCallback(
    (id: string) => {
      // Discard current draft if empty when switching away
      const currentDraftId = draftIdRef.current;
      if (currentDraftId && currentDraftId !== id) {
        setConversations((prev) => {
          const draftConv = prev.find((c) => c.id === currentDraftId);
          if (draftConv && draftConv.messages.length === 0) {
            cancelSaveTimers(currentDraftId);
            draftIdRef.current = null;
            return prev.filter((c) => c.id !== currentDraftId);
          }
          return prev;
        });
      }

      const target = conversations.find((c) => c.id === id);
      if (!target && id !== draftIdRef.current) {
        const fallback = conversations.find((c) => c.id !== currentDraftId);
        if (fallback) {
          setCurrentConversationId(fallback.id);
          return;
        }
        if (conversations.length === 0) {
          newConversation();
          return;
        }
        setCurrentConversationId(conversations[0].id);
        return;
      }

      setCurrentConversationId(id);
    },
    [conversations, cancelSaveTimers, newConversation],
  );

  const setConversationMessages = useCallback(
    (id: string, messages: Message[]) => {
      if (!validIdsRef.current.has(id)) {
        console.warn("[persist-lifecycle] setConversationMessages ignored — unknown id", {
          conversationId: id,
        });
        return;
      }

      const target = conversationsRef.current.find((c) => c.id === id);
      if (!target) return;
      if (target.messages === messages) return;

      let title = target.title;
      let titleChanged = false;
      if (!title) {
        const firstUser = messages.find((m) => m.role === "user");
        if (firstUser && firstUser.content.trim()) {
          title = deriveTitle(firstUser.content);
          titleChanged = true;
        }
      }

      const updatedAt = Date.now();
      const isCurrentlyDraft = draftIdRef.current === id;
      const isPersisting = pendingCreationsRef.current.has(id);
      const isPersisted = persistedIdsRef.current.has(id);

      // Pure state update only — no create/save side effects inside the updater.
      setConversations((prev) => {
        if (!prev.some((c) => c.id === id)) return prev;
        const next = prev.map((c) =>
          c.id === id ? { ...c, messages, title, updatedAt } : c,
        );
        conversationsRef.current = next;
        return next;
      });

      console.log("[persist-lifecycle] setConversationMessages", {
        conversationId: id,
        messageCount: messages.length,
        isCurrentlyDraft,
        isPersisting,
        isPersisted,
        draftId: draftIdRef.current,
      });

      if (messages.length === 0) return;

      // Draft (or stuck non-persisted) → start createConversation
      if (isCurrentlyDraft || (!isPersisted && !isPersisting)) {
        void beginPersistConversation({
          ...target,
          title,
          messages,
          updatedAt,
        });
        return;
      }

      // Persisting or Persisted → schedule message save (awaits create if needed)
      if (titleChanged && isPersisted) {
        dbUpdateConversation(id, { title, updatedAt }, userId).catch((error) => {
          console.error("[useConversations.updateTitle]", error);
          if (isNotFoundError(error)) {
            handleStaleConversation(id);
          }
        });
      }
      scheduleSave(id, messages, updatedAt);
    },
    [scheduleSave, handleStaleConversation, userId, beginPersistConversation],
  );

  const setConversationModel = useCallback(
    (id: string, model: string) => {
      if (!validIdsRef.current.has(id)) {
        return;
      }
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, model } : c)),
      );
      if (draftIdRef.current !== id) {
        if (!persistedIdsRef.current.has(id)) {
          console.error(
            "[useConversations.updateModel] blocked — conversation not persisted",
            { conversationId: id },
          );
          return;
        }
        dbUpdateConversation(id, { model }, userId).catch((error) => {
          console.error("[useConversations.updateModel]", error);
          if (isNotFoundError(error)) {
            handleStaleConversation(id);
          }
        });
      }
    },
    [handleStaleConversation, userId],
  );

  const renameConversation = useCallback(
    (id: string, title: string) => {
      if (!validIdsRef.current.has(id)) {
        return;
      }
      const updatedAt = Date.now();
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title, updatedAt } : c)),
      );
      if (draftIdRef.current !== id) {
        if (!persistedIdsRef.current.has(id)) {
          console.error(
            "[useConversations.rename] blocked — conversation not persisted",
            { conversationId: id },
          );
          return;
        }
        dbUpdateConversation(id, { title, updatedAt }, userId).catch((error) => {
          console.error("[useConversations.rename]", error);
          if (isNotFoundError(error)) {
            handleStaleConversation(id);
          }
        });
      }
    },
    [handleStaleConversation, userId],
  );

  const deleteConversation = useCallback(
    (id: string) => {
      if (!validIdsRef.current.has(id)) {
        return;
      }

      cancelSaveTimers(id);
      persistedIdsRef.current.delete(id);
      const wasDraft = draftIdRef.current === id;
      if (wasDraft) {
        draftIdRef.current = null;
      }

      setConversations((prev) => {
        const next = prev.filter((c) => c.id !== id);
        if (next.length === 0) {
          const draft = createConversation();
          draftIdRef.current = draft.id;
          setCurrentConversationId(draft.id);
          return [draft];
        }
        setCurrentConversationId((curId) => {
          if (curId === id) {
            return next[0].id;
          }
          return curId;
        });
        return next;
      });

      // Only delete from DB if it was saved (not an unsaved draft)
      if (!wasDraft) {
        dbDeleteConversation(id, userId).catch((error) => {
          console.error("[useConversations.delete]", error);
          if (isNotFoundError(error)) {
            handleStaleConversation(id);
          }
        });
      }
    },
    [cancelSaveTimers, handleStaleConversation, userId],
  );

  return {
    conversations,
    // Expose the real selected id — never silently swap to conversations[0].
    currentConversationId,
    currentConversation,
    globalToolSettings,
    newConversation,
    selectConversation,
    setConversationMessages,
    setConversationModel,
    renameConversation,
    deleteConversation,
    isDraft,
  };
}

export type { UseConversationsReturn };
