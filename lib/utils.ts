import type { ChatMessage } from "@/types/message";
import type { ChatStatus } from "@/types/chat";

/**
 * Shared helper functions used across the app.
 */

/** Join class names, skipping falsy values. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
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
