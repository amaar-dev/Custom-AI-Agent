import type { MessageEmbeddingRow } from "@/lib/supabase/queries";

const EMBEDDING_MODEL = "openai/text-embedding-3-small";

interface EmbeddingResponse {
  data: Array<{ embedding: number[]; index: number }>;
}

async function callOpenRouter(input: string): Promise<number[]> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured");
  }

  const res = await fetch("https://openrouter.ai/api/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: EMBEDDING_MODEL,
      input,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Embedding provider error ${res.status}: ${text}`);
  }

  const json = (await res.json()) as EmbeddingResponse;
  const item = json.data[0];
  if (!item || !Array.isArray(item.embedding) || item.embedding.length === 0) {
    throw new Error("Embedding provider returned an empty embedding");
  }

  return item.embedding;
}

let warned = false;
function deterministicFallback(text: string): number[] {
  if (!warned) {
    console.warn("[embeddings] Using deterministic fallback embedding; verify OPENROUTER_API_KEY and embedding model availability.");
    warned = true;
  }
  const dim = 384;
  const vec = new Array(dim).fill(0);
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (h << 5) - h + text.charCodeAt(i);
    h |= 0;
  }
  for (let i = 0; i < dim; i++) {
    vec[i] = Math.tanh(((h * (i + 1) * 9301 + 49297) % 233280) / 233280 * 2 - 1);
  }
  return vec;
}

export async function createEmbedding(text: string): Promise<number[]> {
  try {
    return await callOpenRouter(text);
  } catch (error) {
    console.error("[embeddings] createEmbedding failed, using fallback", error);
    return deterministicFallback(text);
  }
}

export async function embedMessages(
  conversationId: string,
  messages: Array<{ id: string; content: string }>,
): Promise<MessageEmbeddingRow[]> {
  const results: MessageEmbeddingRow[] = [];
  for (const message of messages) {
    const text = message.content.trim();
    if (!text) continue;
    const embedding = await createEmbedding(text);
    results.push({
      messageId: message.id,
      conversationId,
      embedding,
    });
  }
  return results;
}

export { EMBEDDING_MODEL };
