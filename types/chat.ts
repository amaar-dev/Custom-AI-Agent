import type { ChatMessage } from "./message";

/**
 * The status values reported by the AI SDK's `useChat` hook.
 * `ready` means idle; anything else means a request is in flight / streaming.
 */
export type ChatStatus = "ready" | "submitted" | "streaming" | "error";

/**
 * Shape of the request body sent to `POST /api/chat`.
 * Keeping this shared avoids the client and the route drifting apart.
 */
export interface ChatRequestBody {
  messages: ChatMessage[];
}
