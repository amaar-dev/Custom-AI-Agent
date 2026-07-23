import { z } from "zod";

export const chatRequestBodySchema = z.object({
  // The AI SDK owns the UIMessage schema. Its validator runs in the route
  // after this request envelope is parsed.
  messages: z.array(z.unknown()),
  model: z.string().optional(),
  conversationId: z.string().optional(),
});

export type ChatRequestBody = z.infer<typeof chatRequestBodySchema>;
