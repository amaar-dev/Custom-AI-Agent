"use client";

import { useState } from "react";
import Chat from "./Chat";
import ChatHeader from "./ChatHeader";
import Sidebar from "./Sidebar";
import { cn } from "@/lib/utils";

const SidebarToggleIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M9 3v18" />
  </svg>
);

/**
 * ChatLayout — client shell that owns the sidebar collapse state (local React
 * state only) and lays out the collapse toggle, the sidebar, and the chat.
 *
 * When collapsed, the sidebar is hidden and the chat area expands to the full
 * width. Kept separate from `page.tsx` so the page stays composition-only.
 */
export default function ChatLayout() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex flex-1 w-full min-h-0">
      <Sidebar collapsed={collapsed} />

      <main className="relative flex flex-1 flex-col items-stretch min-h-0">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-pressed={!collapsed}
          className={cn(
            "fixed left-2 top-2 z-30 flex h-9 w-9 items-center justify-center rounded-lg text-foreground/70 dark:text-white/70 transition-colors hover:bg-accent dark:hover:bg-[#303030]",
          )}
        >
          <SidebarToggleIcon />
        </button>

        <ChatHeader />
        <Chat />
      </main>
    </div>
  );
}
