/**
 * Shared constants, default values and configuration.
 *
 * Centralizing these here keeps configuration out of components and the API
 * route, and gives future features (model selector, etc.) a single source of
 * truth to read from.
 */

import type { ModelOption } from "@/types/chat";

/** The endpoint the chat client talks to. */
export const CHAT_API_ROUTE = "/api/chat";

/**
 * Hardcoded list of free OpenRouter models available in the model selector.
 * Add/remove entries here to change the options everywhere.
 */
export const MODELS: ModelOption[] = [
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", name: "Nemotron" },
  { id: "deepseek/deepseek-r1:free", name: "DeepSeek R1" },
  { id: "meta-llama/llama-3.3-70b-instruct:free", name: "Llama 3.3 70B" },
  { id: "qwen/qwen3-235b-a22b:free", name: "Qwen 3" },
  { id: "mistralai/mistral-small-3.2-24b-instruct:free", name: "Mistral Small" },
];

/**
 * Default model used by the client and the API route (the first model in the
 * list). Preserves the previous default (Nemotron).
 */
export const DEFAULT_MODEL = MODELS[0].id;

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

/** Max length (approx) for auto-generated conversation titles. */
export const TITLE_MAX_LENGTH = 40;

/** Fallback label for a conversation that has no title yet. */
export const UNTITLED_CONVERSATION = "New Chat";

/** Max number of past messages to inject as semantic memory context. */
export const MEMORY_TOP_K = 6;

/** Minimum cosine similarity for a message to be considered relevant. */
export const MEMORY_MIN_SCORE = 0.25;
