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
  hasSameEnabledToolSet,
  isToolEnabled,
  normalizeToolSettings,
  resolveEnabledTools,
  validateRequestedEnabledTools,
} from "@/lib/tools/settings";
import { createClient as createServerSupabase } from "@/lib/supabase/server";

export const maxDuration = 30;

async function getUserGlobalToolSettings(
  supabase: ReturnType<typeof createServerSupabase>,
  userId?: string,
) {
  if (!userId) {
    return undefined;
  }

  const { data, error } = await supabase
    .from("user_tool_settings")
    .select("tool_settings")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("[API /api/chat] failed to load global tool settings", error);
    return undefined;
  }

  return normalizeToolSettings(data?.tool_settings ?? undefined);
}

async function getConversationToolOverride(
  supabase: ReturnType<typeof createServerSupabase>,
  conversationId?: string,
  userId?: string,
) {
  if (!conversationId || !userId) {
    return undefined;
  }

  const { data, error } = await supabase
    .from("conversations")
    .select("tool_settings")
    .eq("id", conversationId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("[API /api/chat] failed to load conversation tool settings", error);
    return undefined;
  }

  return normalizeToolSettings(data?.tool_settings ?? undefined);
}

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

    const globalSettings = await getUserGlobalToolSettings(supabase, userId);
    const conversationOverride = await getConversationToolOverride(
      supabase,
      conversationId,
      userId,
    );

    const serverResolvedEnabledTools = resolveEnabledTools({
      globalSettings,
      conversationOverride,
    });

    let enabledTools = serverResolvedEnabledTools;
    try {
      const validatedRequestedEnabledTools = validateRequestedEnabledTools(
        requestedEnabledTools,
      );

      if (validatedRequestedEnabledTools) {
        if (!hasSameEnabledToolSet(validatedRequestedEnabledTools, serverResolvedEnabledTools)) {
          return jsonError(400, "Invalid request body", {
            fieldErrors: {
              enabledTools: [
                "Tool snapshot must match the server-resolved settings",
              ],
            },
          });
        }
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
