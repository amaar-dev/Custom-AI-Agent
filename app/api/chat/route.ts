import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
} from "ai";
import { openrouter } from "@/lib/openrouter";
import { DEFAULT_MODEL, SYSTEM_PROMPT } from "@/lib/constants";
import type { ChatRequestBody } from "@/types/chat";

// Next.js requires route segment config exports to be static literals, so this
// cannot be imported from `lib/constants`.
export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages }: ChatRequestBody = await req.json();

  const result = streamText({
    model: openrouter(DEFAULT_MODEL),
    system: SYSTEM_PROMPT,
    messages: await convertToModelMessages(messages),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}
