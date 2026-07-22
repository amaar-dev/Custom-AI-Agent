"use client";

import { createContext, useContext } from "react";
import {
  useConversations,
  type UseConversationsReturn,
} from "@/hooks/useConversations";
import { useAuth } from "@/lib/auth";

const ConversationsContext = createContext<UseConversationsReturn | null>(null);

export function ConversationsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const value = useConversations({
    userId: user?.id,
    // Wait for session resolution so we never mint a draft UUID under
    // userId=undefined, then mint a second one once auth resolves.
    authReady: !loading,
  });
  return (
    <ConversationsContext.Provider value={value}>
      {children}
    </ConversationsContext.Provider>
  );
}

export function useConversationsContext(): UseConversationsReturn {
  const ctx = useContext(ConversationsContext);
  if (!ctx) {
    throw new Error(
      "useConversationsContext must be used within a ConversationsProvider",
    );
  }
  return ctx;
}
