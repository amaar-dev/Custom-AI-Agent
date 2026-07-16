import type { UIMessage } from "ai";

/**
 * A single chat message.
 *
 * We re-export the AI SDK's `UIMessage` as the canonical message type so the
 * rest of the app has one shared definition. `UIMessage` already models the
 * `role`, `id` and streamed `parts` (text, tool calls, etc.) that the UI
 * renders.
 *
 * Future features (timestamps, copy button, markdown rendering) can extend
 * this type or read from the existing `parts` without changing call sites.
 */
export type ChatMessage = UIMessage;

/** Roles a message can have. */
export type MessageRole = ChatMessage["role"];
