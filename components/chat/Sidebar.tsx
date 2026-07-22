"use client";

import { useEffect, useRef, useState } from "react";
import { useConversationsContext } from "./ConversationsProvider";
import { UNTITLED_CONVERSATION } from "@/lib/constants";
import { cn } from "@/lib/utils";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import AuthSection from "@/components/auth/auth";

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

const MoreIcon = (props: React.SVGProps<SVGSVGElement>) => (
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
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
    <circle cx="5" cy="12" r="1" />
  </svg>
);

const TrashIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M3 6h18" />
    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
  </svg>
);

const EditIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
  </svg>
);

interface SidebarProps {
  collapsed: boolean;
}

export default function Sidebar({ collapsed }: SidebarProps) {
  const {
    conversations,
    currentConversationId,
    newConversation,
    selectConversation,
    renameConversation,
    deleteConversation,
    isDraft,
  } = useConversationsContext();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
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

  const query = search.trim().toLowerCase();
  const savedConversations = conversations.filter((c) => !isDraft(c.id));
  const visibleConversations = query
    ? savedConversations.filter((c) =>
        (c.title || UNTITLED_CONVERSATION).toLowerCase().includes(query),
      )
    : savedConversations;

  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-black/10 dark:border-white/10 p-2 gap-2 h-screen sticky top-0">
      <div className="h-11 shrink-0" aria-hidden="true" />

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

      <button
        type="button"
        onClick={newConversation}
        className="flex shrink-0 items-center gap-2 rounded-lg border border-black/10 dark:border-white/10 px-3 py-2 text-sm font-medium text-foreground dark:text-white transition-colors hover:bg-accent dark:hover:bg-[#303030]"
      >
        <PlusIcon className="h-4 w-4" />
        New Chat
      </button>

      <nav className="flex-1 min-h-0 overflow-y-auto custom-scrollbar flex flex-col gap-1">
        {visibleConversations.length === 0 ? (
          <p className="px-3 py-2 text-sm text-muted-foreground">
            No conversations found.
          </p>
        ) : (
          visibleConversations.map((conversation) => {
            const isActive = conversation.id === currentConversationId;
            const label = conversation.title || UNTITLED_CONVERSATION;
            const isMenuOpen = menuId === conversation.id;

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
              <div
                key={conversation.id}
                className={cn(
                  "group flex h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-left text-sm transition-colors",
                  isActive
                    ? "bg-accent dark:bg-[#303030] text-foreground dark:text-white"
                    : "text-zinc-600 dark:text-zinc-300 hover:bg-accent dark:hover:bg-[#303030]",
                )}
              >
                <button
                  type="button"
                  onClick={() => selectConversation(conversation.id)}
                  onDoubleClick={() =>
                    startEditing(conversation.id, conversation.title)
                  }
                  className="flex h-10 flex-1 items-center gap-2 rounded-lg px-1 text-left text-sm transition-colors"
                  title={label}
                >
                  <ChatIcon className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                </button>
                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuId(isMenuOpen ? null : conversation.id);
                    }}
                    aria-label="Conversation actions"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <MoreIcon className="h-4 w-4" />
                  </button>
                  {isMenuOpen && (
                    <div
                      className="absolute right-0 top-full z-20 mt-1 w-28 overflow-hidden rounded-lg border border-black/10 bg-white shadow-lg dark:border-white/10 dark:bg-[#303030]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setMenuId(null);
                          startEditing(conversation.id, conversation.title);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-xs transition-colors hover:bg-accent dark:hover:bg-[#3a3a3a]"
                      >
                        <EditIcon className="h-3.5 w-3.5" />
                        Rename
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuId(null);
                          setDeleteTarget(conversation.id);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-xs text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </nav>

      <div className="shrink-0 border-t border-black/10 dark:border-white/10 pt-2">
        <AuthSection />
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete conversation"
        description="This will permanently delete this conversation and all its messages. This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        onConfirm={() => {
          if (deleteTarget) {
            deleteConversation(deleteTarget);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </aside>
  );
}
