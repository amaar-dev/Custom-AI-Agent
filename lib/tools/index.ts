import { formatRecallContext, recall } from "@/lib/recall";
import { runCalculator } from "./calculator";
import { runDateTime } from "./datetime";
import { selectTool } from "./router";
import type { ToolContext, ToolId, ToolResult } from "./types";
import { TOOL_LABELS } from "./types";

export { selectTool } from "./router";
export { TOOL_LABELS } from "./types";
export type { ToolId, ToolResult, ToolContext } from "./types";

async function runRecall(ctx: ToolContext): Promise<string> {
  if (!ctx.userId) {
    return "[Conversation Recall]\nUser not authenticated; no prior chats available.";
  }
  try {
    const snippets = await recall.search({
      userId: ctx.userId,
      query: ctx.query,
      excludeConversationId: ctx.conversationId,
      limit: 4,
      client: ctx.client,
    });
    const formatted = formatRecallContext(snippets);
    return formatted || "[Conversation Recall]\nNo matching messages found in other chats.";
  } catch (error) {
    console.error("[tools/recall]", error);
    return "[Conversation Recall]\nSearch failed; continue without prior-chat context.";
  }
}

export async function runTool(
  tool: ToolId,
  ctx: ToolContext,
): Promise<ToolResult> {
  let context: string;
  switch (tool) {
    case "calculator":
      context = runCalculator(ctx.query);
      break;
    case "datetime":
      context = runDateTime();
      break;
    case "recall":
      context = await runRecall(ctx);
      break;
    case "web_search":
      context = "[Web Search]\nHandled natively by OpenRouter; continue without local web-search context.";
      break;
    default: {
      const _exhaustive: never = tool;
      context = String(_exhaustive);
    }
  }
  return { tool, context };
}

/**
 * Select at most one tool and run it. Returns null when none is needed.
 */
export async function maybeRunTool(
  ctx: ToolContext,
): Promise<ToolResult | null> {
  const tool = selectTool(ctx.query);
  if (!tool) return null;
  return runTool(tool, ctx);
}

export function toolStatusLabel(tool: ToolId | null | undefined): string {
  if (!tool) return "Thinking...";
  return TOOL_LABELS[tool] ?? "Thinking...";
}
