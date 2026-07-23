import type { SupabaseLikeClient } from "@/lib/supabase/queries";

export const TOOL_IDS = ["web_search", "calculator", "datetime", "recall"] as const;

export type ToolId = (typeof TOOL_IDS)[number];

export type ToolExecutionType = "local-preprocessor" | "provider-plugin";
export type ToolAvailability = "available" | "unavailable";

export interface ToolDefinition {
  id: ToolId;
  label: string;
  description: string;
  executionType: ToolExecutionType;
  availability: ToolAvailability;
  defaultEnabled: boolean;
  category: string;
  provider: "application" | "openrouter";
}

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
