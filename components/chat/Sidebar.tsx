"use client";

import { useEffect, useRef, useState } from "react";
import { useConversationsContext } from "./ConversationsProvider";
import { UNTITLED_CONVERSATION } from "@/lib/constants";
import { cn } from "@/lib/utils";

const PlusIcon = (props: React.SVGProps<SVGSVGElement>) => (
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
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
);

const ChatIcon = (props: React.SVGProps<SVGSVGElement>) => (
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
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const SearchIcon = (props: React.SVGProps<SVGSVGElement>) => (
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
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);

interface SidebarProps {
  /** When true, the sidebar is hidden and the chat expands to full width. */
  collapsed: boolean;
}

/**
 * Sidebar — lists the conversations from local state and hosts the New Chat
 * button. Reads everything from the shared conversation store; it owns no
 * conversation state itself (only transient inline-rename UI state).
 *
 * - The New Chat button is pinned to the top; the conversation list scrolls.
 * - The active conversation is highlighted.
 * - Double-clicking a title lets you rename it inline (local state only).
 * - When `collapsed`, the sidebar renders nothing (chat takes the full width).
 */
export default function Sidebar({ collapsed }: SidebarProps) {
  const {
    conversations,
    currentConversationId,
    newConversation,
    selectConversation,
    renameConversation,
  } = useConversationsContext();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editingId]);

  function startEditing(id: string, currentTitle: string) {
    setEditingId(id);
    setDraft(currentTitle);
  }

  function commitEditing() {
    if (editingId) {
      const next = draft.trim();
      // Empty rename falls back to the previous behavior (auto/untitled).
      renameConversation(editingId, next);
    }
    setEditingId(null);
    setDraft("");
  }

  function cancelEditing() {
    setEditingId(null);
    setDraft("");
  }

  if (collapsed) return null;

  // Real-time, in-memory filter over already-loaded conversations (no DB query).
  const query = search.trim().toLowerCase();
  const visibleConversations = query
    ? conversations.filter((c) =>
        (c.title || UNTITLED_CONVERSATION).toLowerCase().includes(query),
      )
    : conversations;

  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-black/10 dark:border-white/10 p-2 gap-2 h-screen sticky top-0">
      {/* Reserved top space so the fixed collapse button (top-left) doesn't
          overlap sidebar content. Order below: collapse gap, search, New Chat,
          then the conversation list. */}
      <div className="h-11 shrink-0" aria-hidden="true" />

      {/* Search bar: filters the loaded conversation titles in real time */}
      <div className="relative shrink-0">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search chats..."
          aria-label="Search conversations"
          className="h-9 w-full rounded-lg border border-black/10 dark:border-white/10 bg-white pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground dark:bg-[#303030] dark:text-white"
        />
      </div>

      {/* New Chat button */}
      <button
        type="button"
        onClick={newConversation}
        className="flex shrink-0 items-center gap-2 rounded-lg border border-black/10 dark:border-white/10 px-3 py-2 text-sm font-medium text-foreground dark:text-white transition-colors hover:bg-accent dark:hover:bg-[#303030]"
      >
        <PlusIcon className="h-4 w-4" />
        New Chat
      </button>

      {/* Scrollable conversation history */}
      <nav className="flex-1 min-h-0 overflow-y-auto custom-scrollbar flex flex-col gap-1">
        {visibleConversations.length === 0 ? (
          <p className="px-3 py-2 text-sm text-muted-foreground">
            No conversations found.
          </p>
        ) : (
          visibleConversations.map((conversation) => {
          const isActive = conversation.id === currentConversationId;
          const label = conversation.title || UNTITLED_CONVERSATION;

          if (editingId === conversation.id) {
            return (
              <input
                key={conversation.id}
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commitEditing}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commitEditing();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    cancelEditing();
                  }
                }}
                className="h-10 shrink-0 rounded-lg border border-black/10 dark:border-white/10 bg-white px-3 text-sm text-foreground outline-none dark:bg-[#303030] dark:text-white"
              />
            );
          }

          return (
            <button
              key={conversation.id}
              type="button"
              onClick={() => selectConversation(conversation.id)}
              onDoubleClick={() =>
                startEditing(conversation.id, conversation.title)
              }
              className={cn(
                "flex h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-left text-sm transition-colors",
                isActive
                  ? "bg-accent dark:bg-[#303030] text-foreground dark:text-white"
                  : "text-zinc-600 dark:text-zinc-300 hover:bg-accent dark:hover:bg-[#303030]",
              )}
              title={label}
            >
              <ChatIcon className="h-4 w-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{label}</span>
            </button>
          );
          })
        )}
      </nav>
    </aside>
  );
}
