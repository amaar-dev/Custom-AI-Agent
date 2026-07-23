import { z } from "zod";
import { TOOL_IDS } from "@/lib/tools/types";

export const chatRequestBodySchema = z.object({
  // The AI SDK owns the UIMessage schema. Its validator runs in the route
  // after this request envelope is parsed.
  messages: z.array(z.unknown()),
  model: z.string().optional(),
  conversationId: z.string().optional(),
  // New clients send the fully resolved snapshot. Optional only so existing
  // deployed clients remain compatible while they upgrade.
  enabledTools: z
    .array(z.enum(TOOL_IDS))
    .refine((tools) => new Set(tools).size === tools.length, {
      message: "Tool ids must not be duplicated",
    })
    .optional(),
});

export type ChatRequestBody = z.infer<typeof chatRequestBodySchema>;
