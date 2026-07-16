/**
 * Shared constants, default values and configuration.
 *
 * Centralizing these here keeps configuration out of components and the API
 * route, and gives future features (model selector, etc.) a single source of
 * truth to read from.
 */

/** The endpoint the chat client talks to. */
export const CHAT_API_ROUTE = "/api/chat";

/** Default model used by the API route. */
export const DEFAULT_MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free";

/** System prompt sent with every chat request. */
export const SYSTEM_PROMPT = "You are a helpful assistant.";

/**
 * Max streaming duration (seconds) for the chat route.
 * NOTE: Next.js route segment config (`export const maxDuration`) must be a
 * static literal, so the route hardcodes `30`; keep this value in sync.
 */
export const MAX_DURATION = 30;

/** Placeholder shown in the message input. */
export const INPUT_PLACEHOLDER = "Message...";

/** Empty-state copy shown before any messages exist. */
export const EMPTY_STATE_TEXT = "Send a message to start the conversation.";
