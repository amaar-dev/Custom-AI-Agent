import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
} from "ai";
import { cookies } from "next/headers";
import { openrouter } from "@/lib/openrouter";
import { DEFAULT_MODEL, SYSTEM_PROMPT } from "@/lib/constants";
import { jsonError } from "@/lib/errors";
import { chatRequestBodySchema } from "@/lib/validation";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import {
  recall,
  isRecallQuery,
  formatRecallContext,
} from "@/lib/recall";
import { createClient as createServerSupabase } from "@/lib/supabase/server";

export const maxDuration = 30;

function resolveModel(model: string | undefined): string {
  if (typeof model === "string" && /^[\w.-]+\/[\w.:-]+$/.test(model)) {
    return model;
  }
  return DEFAULT_MODEL;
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

    let recallContext = "";
    if (latestUserMessage) {
      const text = latestUserMessage.parts
        .filter((p) => p.type === "text")
        .map((p) => p.text)
        .join(" ");

      if (isRecallQuery(text)) {
        try {
          const cookieStore = await cookies();
          const supabase = createServerSupabase(cookieStore);
          const { data: authData } = await supabase.auth.getUser();
          const userId = authData.user?.id;

          if (userId) {
            const snippets = await recall.search({
              userId,
              query: text,
              excludeConversationId: conversationId,
              limit: 4,
              client: supabase,
            });
            recallContext = formatRecallContext(snippets);
          }
        } catch (error) {
          // Recall is best-effort — never fail the chat turn.
          console.error("[API /api/chat] recall search failed", error);
        }
      }
    }

    const systemPrompt = recallContext
      ? `${SYSTEM_PROMPT}${recallContext}`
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
