import type { ToolDefinition, ToolId } from "./types";

/**
 * The single catalog for every tool the application can expose. Add a registry
 * entry and its executor to introduce a future tool without redesigning the
 * settings or request-validation paths.
 */
export const TOOL_REGISTRY = {
  web_search: {
    id: "web_search",
    label: "Web Search",
    description: "Search the web with Tavily before the model responds.",
    executionType: "local-preprocessor",
    availability: "available",
    defaultEnabled: true,
    category: "research",
    provider: "application",
  },
  calculator: {
    id: "calculator",
    label: "Calculator",
    description: "Evaluate arithmetic expressions before the model responds.",
    executionType: "local-preprocessor",
    availability: "available",
    defaultEnabled: true,
    category: "utility",
    provider: "application",
  },
  datetime: {
    id: "datetime",
    label: "Date & Time",
    description: "Provide the current UTC date and time before the model responds.",
    executionType: "local-preprocessor",
    availability: "available",
    defaultEnabled: true,
    category: "utility",
    provider: "application",
  },
  recall: {
    id: "recall",
    label: "Memory",
    description: "Search the user's prior conversations for relevant context.",
    executionType: "local-preprocessor",
    availability: "available",
    defaultEnabled: true,
    category: "memory",
    provider: "application",
  },
} as const satisfies Record<ToolId, ToolDefinition>;

export const TOOL_DEFINITIONS = Object.values(TOOL_REGISTRY);

export const TOOL_LABELS: Record<ToolId, string> = {
  web_search: "🌐 Searching the web...",
  calculator: "🧮 Calculating...",
  datetime: "🕒 Getting Date & Time...",
  recall: "💬 Searching Conversations...",
};

export function isToolId(value: unknown): value is ToolId {
  return typeof value === "string" && value in TOOL_REGISTRY;
}

export function isAvailableTool(tool: ToolId): boolean {
  return TOOL_REGISTRY[tool].availability === "available";
}
