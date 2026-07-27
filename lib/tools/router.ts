import type { ToolId } from "./types";
import { isRecallQuery } from "@/lib/recall";

/** Math-heavy prompts: expression or explicit calculate/compute ask. */
const CALCULATOR_RE =
  /^(?:what(?:'s| is)|calculate|compute|solve|evaluate)?\s*[\d(].*[\d)]$|^\s*[\d\s+\-*/().^%]+\s*=?\s*$|^\s*(?:calculate|compute|solve|evaluate|what(?:'s| is))\s+.+\d/i;

const HAS_MATH_EXPR =
  /(?:\d+\s*[+\-*/^%]\s*\d+|\d+\s*[+\-*/^%]\s*\(|\([^)]+\)\s*[+\-*/^%])/;

const DATETIME_RE =
  /\b((what|what'?s|tell me|give me).{0,24}(date|time|day|today|now|current (date|time))|(current|today'?s|local)\s+(date|time)|what day is it|what time is it)\b/i;

/** Prompts that explicitly ask for web research or need up-to-date facts. */
const WEB_SEARCH_RE =
  /\b(?:search(?:\s+(?:the\s+)?web|\s+for)?|(?:do\s+)?(?:a\s+)?quick\s+search|web\s+search|look\s+(?:for|up)|look\s+(?:this|it)\s+up|find\s+(?:online|on\s+the\s+web)|browse|google|latest|current(?:ly)?|today'?s|recent|news|breaking|up[- ]to[- ]date|live|price|prices|weather|score|scores|schedule|stock|stocks|exchange\s+rate)\b/i;

/**
 * Tool selector: pick at most one tool. Order is intentional: cheap/local tools first,
 * then recall, then web research. Returns null → answer normally.
 */
export function selectTool(
  query: string,
  enabledTools: readonly ToolId[] = [],
): ToolId | null {
  const text = query.trim();
  if (!text) return null;

  if (
    (CALCULATOR_RE.test(text) || HAS_MATH_EXPR.test(text)) &&
    !DATETIME_RE.test(text) &&
    !isRecallQuery(text)
  ) {
    // Avoid treating "remember when we calculated 2+2" as calculator.
    if (!/\b(remember|recall|we (said|talked|discussed)|you told|i told)\b/i.test(text)) {
      return "calculator";
    }
  }

  if (DATETIME_RE.test(text) && !isRecallQuery(text)) {
    return "datetime";
  }

  if (isRecallQuery(text)) {
    return "recall";
  }

  // Web Search is an explicit per-turn capability: when enabled, use it for
  // any remaining prompt rather than falling back to the model's training data.
  if (WEB_SEARCH_RE.test(text) || enabledTools.includes("web_search")) {
    return "web_search";
  }

  return null;
}
