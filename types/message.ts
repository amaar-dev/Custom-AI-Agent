import type { UIMessage } from "ai";

/**
 * The UI/streaming message type from the AI SDK.
 *
 * `UIMessage` models the streamed `parts` (text, tool calls, etc.) that the
 * chat UI renders and that the Vercel AI SDK's `useChat` engine owns. It is
 * kept as-is so streaming behavior is unchanged.
 */
export type ChatMessage = UIMessage;

/** Roles a message can have. */
export type MessageRole = ChatMessage["role"];

/**
 * The domain/storage message model.
 *
 * This is the persisted shape of a message: a flat record that maps directly
 * to a future Supabase `messages` row. `content` is the plain text of the
 * message (derived from the UI message's text parts). The `useChatState`
 * bridge converts between `Message` (stored) and `ChatMessage`/`UIMessage`
 * (streamed) so the storage layer stays framework-agnostic.
 */
export interface Message {
  /** Stable unique id. */
  id: string;
  /** Who authored the message. */
  role: MessageRole;
  /** Plain-text content of the message. */
  content: string;
  /** Creation timestamp (ms since epoch). */
  createdAt: number;
}
