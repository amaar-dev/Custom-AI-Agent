"use client";

import { createContext, useContext } from "react";
import {
  useConversations,
  type UseConversationsReturn,
} from "@/hooks/useConversations";

const ConversationsContext = createContext<UseConversationsReturn | null>(null);

/**
 * ConversationsProvider — shares the local conversation store (from
 * `useConversations`) between the Sidebar and the Chat, which are siblings in
 * the layout. Keeping the state in one provider is what lets switching
 * conversations never lose messages during the session.
 *
 * Swap point for Supabase: only `useConversations` needs to change; this
 * provider and every consumer stay the same.
 */
export function ConversationsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const value = useConversations();
  return (
    <ConversationsContext.Provider value={value}>
      {children}
    </ConversationsContext.Provider>
  );
}

/** Access the shared conversations store. Must be used inside the provider. */
export function useConversationsContext(): UseConversationsReturn {
  const ctx = useContext(ConversationsContext);
  if (!ctx) {
    throw new Error(
      "useConversationsContext must be used within a ConversationsProvider",
    );
  }
  return ctx;
}
