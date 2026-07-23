import type { ChatMessage } from "./message";
import type { ToolId } from "@/lib/tools";

/**
 * The status values reported by the AI SDK's `useChat` hook.
 * `ready` means idle; anything else means a request is in flight / streaming.
 */
export type ChatStatus = "ready" | "submitted" | "streaming" | "error";

/**
 * A selectable OpenRouter model.
 * `id` is the OpenRouter model slug; `name` is the human-friendly label.
 */
export interface ModelOption {
  id: string;
  name: string;
}

/**
 * Shape of the request body sent to `POST /api/chat`.
 * Keeping this shared avoids the client and the route drifting apart.
 *
 * `model` is optional so the route can fall back to the default model if a
 * request ever omits it (keeps backwards compatibility / streaming intact).
 */
export interface ChatRequestBody {
  messages: ChatMessage[];
  model?: string;
  enabledTools?: ToolId[];
}
