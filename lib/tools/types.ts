import type { SupabaseLikeClient } from "@/lib/supabase/queries";

export type ToolId = "web_search" | "calculator" | "datetime" | "recall";

export interface ToolContext {
  query: string;
  conversationId?: string;
  userId?: string;
  /** Authenticated Supabase client when available (for recall). */
  client?: SupabaseLikeClient;
}

export interface ToolResult {
  tool: ToolId;
  /** Injected into the system prompt for the model. */
  context: string;
}

export const TOOL_LABELS: Record<ToolId, string> = {
  web_search: "🌐 Searching Web...",
  calculator: "🧮 Calculating...",
  datetime: "🕒 Getting Date & Time...",
  recall: "💬 Searching Conversations...",
};
