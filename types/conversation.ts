import type { Message } from "./message";

/**
 * A single conversation (thread) of messages.
 *
 * Conversations are held entirely in local React state for now (see
 * `hooks/useConversations`). The shape is intentionally storage-agnostic — it
 * maps 1:1 to a future Supabase `conversations` row, with `messages` becoming
 * a related `messages` table — so the UI components never need to change.
 */
export interface Conversation {
  /** Stable unique id (client-generated for now). */
  id: string;
  /** Display title; empty until derived from the first user message. */
  title: string;
  /** Model selected for this conversation (remembered per conversation). */
  model: string;
  /** Creation timestamp (ms since epoch). */
  createdAt: number;
  /** Last-updated timestamp (ms since epoch); bumped when a message is added. */
  updatedAt: number;
  /** The conversation's messages (domain/storage shape). */
  messages: Message[];
}
