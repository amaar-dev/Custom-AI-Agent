import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
} from "ai";
import { openrouter } from "@/lib/openrouter";
import { DEFAULT_MODEL, SYSTEM_PROMPT } from "@/lib/constants";
import type { ChatRequestBody } from "@/types/chat";

// Next.js requires route segment config exports to be static literals, so this
// cannot be imported from `lib/constants`.
export const maxDuration = 30;

/**
 * Resolve the model to use. Accepts any non-empty free model id (the selector
 * only offers `:free` models fetched from OpenRouter); falls back to the
 * default when the value is missing or malformed.
 */
function resolveModel(model: string | undefined): string {
  if (typeof model === "string" && /^[\w.-]+\/[\w.:-]+$/.test(model)) {
    return model;
  }
  return DEFAULT_MODEL;
}

export async function POST(req: Request) {
  const { messages, model }: ChatRequestBody = await req.json();

  const result = streamText({
    model: openrouter(resolveModel(model)),
    system: SYSTEM_PROMPT,
    messages: await convertToModelMessages(messages),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}
