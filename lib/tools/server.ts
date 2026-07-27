import "server-only";

import { formatRecallContext, recall } from "@/lib/recall";
import { runCalculator } from "./calculator";
import { runDateTime } from "./datetime";
import { selectTool } from "./router";
import { DEFAULT_ENABLED_TOOL_IDS, isToolEnabled } from "./settings";
import type { ToolContext, ToolId, ToolResult } from "./types";
import { runWebSearch } from "./webSearch";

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
      context = await runWebSearch(ctx.query);
      break;
    default: {
      const _exhaustive: never = tool;
      context = String(_exhaustive);
    }
  }
  return { tool, context };
}

/** Tool executor: run the single enabled tool selected by the shared selector. */
export async function maybeRunTool(
  ctx: ToolContext,
  enabledTools: readonly ToolId[] = DEFAULT_ENABLED_TOOL_IDS,
): Promise<ToolResult | null> {
  const tool = selectTool(ctx.query, enabledTools);
  if (!tool || !isToolEnabled(tool, enabledTools)) return null;
  return runTool(tool, ctx);
}
