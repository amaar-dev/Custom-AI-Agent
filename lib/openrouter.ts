import { createOpenRouter } from "@openrouter/ai-sdk-provider";

/**
 * Centralized OpenRouter provider.
 *
 * The API route imports this instead of creating the provider inline, so there
 * is a single place to configure the OpenRouter integration (API key, base
 * URL, headers, etc.). Future changes (e.g. per-request headers, model
 * selection) can be made here without touching the route.
 */
export const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
});
