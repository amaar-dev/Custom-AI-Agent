import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
} from "ai";
import { openrouter } from "@/lib/openrouter";
import { DEFAULT_MODEL, SYSTEM_PROMPT } from "@/lib/constants";
import { jsonError } from "@/lib/errors";
import { chatRequestBodySchema } from "@/lib/validation";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { memory, isRecallQuery } from "@/lib/memory";

export const maxDuration = 30;

function resolveModel(model: string | undefined): string {
  if (typeof model === "string" && /^[\w.-]+\/[\w.:-]+$/.test(model)) {
    return model;
  }
  return DEFAULT_MODEL;
}

function toSystemMemoryContext(results: Awaited<ReturnType<typeof memory.searchRelevant>>): string {
  if (results.length === 0) return "";
  const bullets = results
    .map(
      (r, i) =>
        `[memory-${i + 1}] (${r.role}) ${r.content}`,
    )
    .join("\n");
  return `\n\n[Semantic Memory — relevant prior messages in this conversation]\n${bullets}\n[end of memory context]`;
}

export async function POST(req: Request) {
  try {
    const rateLimit = checkRateLimit(req);
    if (!rateLimit.ok) {
      return rateLimitResponse(rateLimit.retryAfter ?? 60);
    }

    const raw = await req.json();
    const parsed = chatRequestBodySchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError(400, "Invalid request body", parsed.error.flatten());
    }
    const { messages, model, conversationId } = parsed.data;

    const latestUserMessage =
      messages
        .slice()
        .reverse()
        .find((m) => m.role === "user") ??
      messages[messages.length - 1];

    let memoryContext = "";
    if (conversationId && latestUserMessage) {
      const text = latestUserMessage.parts
        .filter((p) => p.type === "text")
        .map((p) => p.text)
        .join(" ");

      if (isRecallQuery(text)) {
        try {
          const relevant = await memory.searchRelevant(conversationId, text, 6);
          memoryContext = toSystemMemoryContext(relevant);
        } catch (error) {
          console.error("[API /api/chat] memory search failed", error);
        }
      }
    }

    const systemPrompt = memoryContext
      ? `${SYSTEM_PROMPT}${memoryContext}`
      : SYSTEM_PROMPT;

    const result = streamText({
      model: openrouter(resolveModel(model)),
      system: systemPrompt,
      messages: await convertToModelMessages(messages),
    });

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({ stream: result.stream }),
    });
  } catch (error) {
    console.error("[API /api/chat]", error);
    return jsonError(500, "Failed to start chat stream");
  }
}
