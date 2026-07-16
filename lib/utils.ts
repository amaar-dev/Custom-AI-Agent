import type { ChatMessage, Message } from "@/types/message";
import type { ChatStatus } from "@/types/chat";
import { TITLE_MAX_LENGTH } from "@/lib/constants";

/**
 * Shared helper functions used across the app.
 */

/** Join class names, skipping falsy values. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/** Generate a stable unique id (client-side). */
export function generateId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Derive a conversation title from the first user message text.
 * Trims whitespace and truncates to ~`TITLE_MAX_LENGTH` characters.
 */
export function deriveTitle(text: string): string {
  const trimmed = text.trim().replace(/\s+/g, " ");
  if (trimmed.length <= TITLE_MAX_LENGTH) return trimmed;
  return `${trimmed.slice(0, TITLE_MAX_LENGTH).trimEnd()}…`;
}

/**
 * Extract the plain text from a message's `parts`.
 *
 * A `UIMessage` can contain multiple parts (text, tool calls, etc.); the UI
 * currently only renders text. Centralizing this makes future features
 * (copy button, markdown rendering) trivial to add.
 */
export function getMessageText(message: ChatMessage): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => (part as { text: string }).text)
    .join("");
}

/** Whether the chat is currently busy (submitting or streaming). */
export function isChatBusy(status: ChatStatus): boolean {
  return status !== "ready";
}

/**
 * Convert a streamed `UIMessage` into the stored domain `Message`.
 * Flattens the message's text parts into `content`.
 */
export function uiToMessage(message: ChatMessage): Message {
  return {
    id: message.id,
    role: message.role,
    content: getMessageText(message),
    createdAt: Date.now(),
  };
}

/**
 * Convert a stored domain `Message` back into a `UIMessage` the AI SDK engine
 * can render, reconstructing a single text part from `content`.
 */
export function messageToUI(message: Message): ChatMessage {
  return {
    id: message.id,
    role: message.role,
    parts: [{ type: "text", text: message.content }],
  } as ChatMessage;
}

/**
 * Format a timestamp (ms since epoch) as a clean, ChatGPT-style time.
 * Example: `2:34 PM`.
 */
export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}
