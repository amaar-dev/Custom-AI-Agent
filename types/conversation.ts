import type { ChatMessage } from "./message";

/**
 * A single conversation (thread) of messages.
 *
 * This is currently unused by the running app (there is no chat history yet),
 * but it defines the shape that future multi-conversation / chat-history and
 * Supabase-persistence features will rely on. Keeping it here now avoids
 * duplicate/ad-hoc definitions later.
 */
export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}
