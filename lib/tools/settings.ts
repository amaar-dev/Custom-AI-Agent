import {
  TOOL_DEFINITIONS,
  isAvailableTool,
  isToolId,
} from "./registry";
import type { ToolId } from "./types";

/** User defaults and optional conversation overrides use the same shape. */
export type ToolSettings = Partial<Record<ToolId, boolean>>;

export const DEFAULT_GLOBAL_TOOL_SETTINGS: Record<ToolId, boolean> =
  Object.fromEntries(
    TOOL_DEFINITIONS.map((tool) => [tool.id, tool.defaultEnabled]),
  ) as Record<ToolId, boolean>;

export function normalizeToolSettings(
  settings?: ToolSettings | Record<string, unknown> | null,
): ToolSettings | undefined {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    return undefined;
  }

  const normalized: ToolSettings = {};
  for (const [tool, enabled] of Object.entries(settings)) {
    if (!isToolId(tool) || typeof enabled !== "boolean") {
      continue;
    }
    normalized[tool] = enabled;
  }

  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

export function validateRequestedEnabledTools(
  requestedEnabledTools: readonly unknown[] | undefined,
): ToolId[] | undefined {
  if (requestedEnabledTools === undefined) {
    return undefined;
  }

  if (requestedEnabledTools.length === 0) {
    return [];
  }

  const normalized: ToolId[] = [];
  for (const value of requestedEnabledTools) {
    if (typeof value !== "string" || !isToolId(value)) {
      throw new Error("Unknown or invalid tool ids were provided");
    }
    normalized.push(value);
  }

  if (new Set(normalized).size !== normalized.length) {
    throw new Error("Tool ids must not be duplicated");
  }

  return normalized;
}

export function hasSameEnabledToolSet(
  left: readonly ToolId[],
  right: readonly ToolId[],
): boolean {
  if (left.length !== right.length) {
    return false;
  }

  const leftSet = new Set(left);
  const rightSet = new Set(right);
  return leftSet.size === rightSet.size && [...leftSet].every((tool) => rightSet.has(tool));
}

/**
 * Global defaults are applied first. A conversation override only replaces the
 * values it explicitly contains, preserving inheritance for older rows.
 */
export function resolveToolSettings({
  globalSettings,
  conversationOverride,
}: {
  globalSettings?: ToolSettings;
  conversationOverride?: ToolSettings | null;
} = {}): Record<ToolId, boolean> {
  return {
    ...DEFAULT_GLOBAL_TOOL_SETTINGS,
    ...globalSettings,
    ...conversationOverride,
  };
}

/** A stable, fully resolved snapshot suitable for one chat request. */
export function resolveEnabledTools(options?: {
  globalSettings?: ToolSettings;
  conversationOverride?: ToolSettings | null;
}): ToolId[] {
  const settings = resolveToolSettings(options);
  return TOOL_DEFINITIONS
    .filter((tool) => settings[tool.id] && isAvailableTool(tool.id))
    .map((tool) => tool.id);
}

/** Legacy clients may omit a snapshot; this preserves the current behavior. */
export const DEFAULT_ENABLED_TOOL_IDS = resolveEnabledTools();

export function isToolEnabled(
  tool: ToolId,
  enabledTools: readonly ToolId[],
): boolean {
  return enabledTools.includes(tool) && isAvailableTool(tool);
}
