import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  safeValidateUIMessages,
  streamText,
  toUIMessageStream,
} from "ai";
import { cookies } from "next/headers";
import { openrouter } from "@/lib/openrouter";
import { DEFAULT_MODEL, SYSTEM_PROMPT } from "@/lib/constants";
import { jsonError } from "@/lib/errors";
import { chatRequestBodySchema } from "@/lib/validation";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { maybeRunTool } from "@/lib/tools";
import {
  DEFAULT_ENABLED_TOOL_IDS,
  isToolEnabled,
  validateRequestedEnabledTools,
} from "@/lib/tools/settings";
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
    const {
      messages: rawMessages,
      model,
      conversationId,
      enabledTools: requestedEnabledTools,
    } = parsed.data;

    const cookieStore = await cookies();
    const supabase = createServerSupabase(cookieStore);
    const { data: authData } = await supabase.auth.getUser();
    const userId = authData.user?.id;

    let enabledTools = DEFAULT_ENABLED_TOOL_IDS;
    try {
      const validatedRequestedEnabledTools = validateRequestedEnabledTools(
        requestedEnabledTools,
      );

      if (validatedRequestedEnabledTools !== undefined) {
        enabledTools = validatedRequestedEnabledTools;
      }
    } catch (error) {
      return jsonError(400, "Invalid request body", {
        fieldErrors: {
          enabledTools: [
            error instanceof Error ? error.message : "Unknown or invalid tool ids were provided",
          ],
        },
      });
    }

    const validatedMessages = await safeValidateUIMessages({
      messages: rawMessages,
    });
    if (!validatedMessages.success) {
      return jsonError(400, "Invalid request body", {
        fieldErrors: {
          messages: [validatedMessages.error.message],
        },
      });
    }
    const messages = validatedMessages.data;

    const latestUserMessage =
      messages
        .slice()
        .reverse()
        .find((m) => m.role === "user") ??
      messages[messages.length - 1];

    let toolContext = "";
    if (latestUserMessage) {
      const text = latestUserMessage.parts
        .filter((p) => p.type === "text")
        .map((p) => p.text)
        .join(" ");

      try {
        const toolResult = await maybeRunTool({
          query: text,
          conversationId,
          userId,
          client: supabase,
        }, enabledTools);

        if (toolResult?.context) {
          toolContext = `\n\n${toolResult.context}\n`;
        }
      } catch (error) {
        // Tools are best-effort — never fail the chat turn.
        console.error("[API /api/chat] tool failed", error);
      }
    }

    const systemPrompt = toolContext
      ? `${SYSTEM_PROMPT}${toolContext}`
      : SYSTEM_PROMPT;

    const result = streamText({
      model: openrouter(resolveModel(model)),
      system: systemPrompt,
      messages: await convertToModelMessages(messages),
      providerOptions: isToolEnabled("web_search", enabledTools)
        ? {
            openrouter: {
              plugins: [{ id: "web" }],
            },
          }
        : undefined,
    });

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({ stream: result.stream }),
    });
  } catch (error) {
    console.error("[API /api/chat]", error);
    return jsonError(500, "Failed to start chat stream");
  }
}
