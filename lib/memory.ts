import type { Message } from "@/types/message";
import { embedMessages } from "./embeddings";

// Re-export so existing imports of isRecallQuery from memory keep working.
export { isRecallQuery } from "@/lib/recall";

export interface MemorySearchResult {
  role: Message["role"];
  content: string;
  score: number;
  messageId: string;
}

const DEFAULT_TOP_K = 6;
const MIN_SCORE = 0.25;

function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function norm(a: number[]): number {
  return Math.sqrt(dot(a, a));
}

function cosineSimilarity(a: number[], b: number[]): number {
  const na = norm(a);
  const nb = norm(b);
  if (na === 0 || nb === 0) return 0;
  return dot(a, b) / (na * nb);
}

export interface MemoryStore {
  indexMessages(conversationId: string, messages: Array<{ id: string; content: string }>): Promise<void>;
  searchRelevant(conversationId: string, query: string, topK?: number): Promise<MemorySearchResult[]>;
}

class SupabaseMemoryStore implements MemoryStore {
  async indexMessages(
    conversationId: string,
    messages: Array<{ id: string; content: string }>,
  ): Promise<void> {
    if (messages.length === 0) return;
    const vectors = await embedMessages(conversationId, messages);
    if (vectors.length === 0) return;
    const { saveEmbeddings } = await import("@/lib/supabase/queries");
    await saveEmbeddings(conversationId, vectors);
  }

  async searchRelevant(
    conversationId: string,
    query: string,
    topK = DEFAULT_TOP_K,
  ): Promise<MemorySearchResult[]> {
    if (!query.trim()) return [];
    const { getEmbeddingsByConversation } = await import("@/lib/supabase/queries");
    const rows = await getEmbeddingsByConversation(conversationId);
    if (rows.length === 0) return [];

    const queryEmbedding = await embedMessages(conversationId, [{ id: "query", content: query }]);
    const qv = queryEmbedding[0]?.embedding;
    if (!qv) return [];

    const scored = rows
      .map((row) => ({
        role: (row.role ?? "user") as Message["role"],
        content: row.content ?? "",
        messageId: row.messageId,
        score: cosineSimilarity(qv, row.embedding),
      }))
      .filter((item) => item.score >= MIN_SCORE)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    return scored;
  }
}

const store = new SupabaseMemoryStore();

export const memory = {
  indexMessages: (conversationId: string, messages: Array<{ id: string; content: string }>) =>
    store.indexMessages(conversationId, messages),
  searchRelevant: (conversationId: string, query: string, topK?: number) =>
    store.searchRelevant(conversationId, query, topK),
};
