export { selectTool } from "./router";
export { TOOL_DEFINITIONS, TOOL_LABELS, TOOL_REGISTRY } from "./registry";
export {
  DEFAULT_ENABLED_TOOL_IDS,
  DEFAULT_GLOBAL_TOOL_SETTINGS,
  hasSameEnabledToolSet,
  normalizeToolSettings,
  resolveEnabledTools,
  resolveToolSettings,
  validateRequestedEnabledTools,
} from "./settings";
export type { ToolId, ToolResult, ToolContext } from "./types";
export type { ToolSettings } from "./settings";

export function toolStatusLabel(tool: ToolId | null | undefined): string {
  if (!tool) return "Thinking...";
  return TOOL_LABELS[tool] ?? "Thinking...";
}
import { TOOL_LABELS } from "./registry";
import type { ToolId } from "./types";
