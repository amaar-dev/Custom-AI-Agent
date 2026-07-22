import { z } from "zod";

export const chatRequestBodySchema = z.object({
  messages: z.array(
    z.object({
      id: z.string().optional(),
      role: z.enum(["user", "assistant", "system"]),
      parts: z.array(
        z.object({
          type: z.literal("text"),
          text: z.string(),
        }),
      ),
    }),
  ),
  model: z.string().optional(),
  conversationId: z.string().optional(),
});

export type ChatRequestBody = z.infer<typeof chatRequestBodySchema>;
