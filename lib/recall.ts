/**
 * Cross-conversation recall via lightweight text search.
 *
 * Backend is swappable: implement `RecallSearchBackend` (e.g. later vector
 * search) and assign it to `recallBackend` without changing the chat route.
 */

import type { Message } from "@/types/message";
import {
  getMessagesForConversations,
  searchMessagesByText,
  type SupabaseLikeClient,
} from "@/lib/supabase/queries";

export interface RecallMessage {
  role: Message["role"];
  content: string;
  messageId: string;
}

/** One turn (user + assistant when available) from a prior conversation. */
export interface RecallSnippet {
  conversationId: string;
  conversationTitle: string;
  messages: RecallMessage[];
  score: number;
}

export interface RecallSearchParams {
  userId: string;
  query: string;
  /** Skip the active chat — it's already in the model context. */
  excludeConversationId?: string;
  /** Max snippets to return (each is ~1–2 messages). */
  limit?: number;
  /** Prefer the authenticated server client so RLS applies. */
  client?: SupabaseLikeClient;
}

/**
 * Pluggable search backend. Replace `IlikeRecallBackend` with a vector
 * implementation later without touching callers.
 */
export interface RecallSearchBackend {
  search(params: RecallSearchParams): Promise<RecallSnippet[]>;
}

const DEFAULT_LIMIT = 4;

const RECALL_TRIGGER =
  /\b(remember|recall|what\s+did\s+we\s+say|what\s+did\s+I\s+say|find\s+the\s+chat|did\s+we\s+discuss|when\s+we\s+talked\s+about|you\s+told\s+me|I\s+told\s+you|earlier|last\s+time|previously|in\s+our\s+(earlier|previous|last)\s+(chat|conversation)|look\s+back|go\s+back\s+to|we\s+(talked|spoke|discussed|mentioned)|you\s+(said|mentioned)|I\s+(said|mentioned|asked)|what\s+did\s+(you|we|I)|bring\s+up|revisit)\b/i;

const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "but", "if", "in", "on", "at", "to", "for",
  "of", "as", "is", "was", "were", "be", "been", "being", "have", "has", "had",
  "do", "does", "did", "will", "would", "could", "should", "can", "may", "might",
  "with", "from", "by", "about", "into", "over", "after", "before", "between",
  "this", "that", "these", "those", "it", "its", "my", "your", "our", "their",
  "me", "you", "we", "they", "he", "she", "him", "her", "them", "what", "when",
  "where", "which", "who", "how", "why", "any", "some", "all", "not", "no",
  "yes", "please", "just", "like", "also", "than", "then", "there", "here",
  "chat", "conversation", "message", "messages", "discuss", "discussed",
  "talk", "talked", "tell", "told", "say", "said", "mention", "mentioned",
  "remember", "recall", "find", "search", "earlier", "previous", "previously",
  "last", "time", "again", "back",
]);

export function isRecallQuery(text: string): boolean {
  if (!text.trim()) return false;
  return RECALL_TRIGGER.test(text);
}

/** Pull meaningful keywords from a recall prompt for ILIKE matching. */
export function extractRecallTerms(query: string): string[] {
  const cleaned = query
    .toLowerCase()
    .replace(RECALL_TRIGGER, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ");

  const terms = cleaned
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));

  return [...new Set(terms)].slice(0, 5);
}

function scoreContent(content: string, terms: string[]): number {
  const lower = content.toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (lower.includes(term)) {
      score += 1;
      // Prefer denser matches.
      const occurrences = lower.split(term).length - 1;
      score += Math.min(occurrences - 1, 2) * 0.25;
    }
  }
  return score;
}

function pairAroundHit(
  ordered: Array<{
    id: string;
    role: string;
    content: string;
  }>,
  hitId: string,
): RecallMessage[] {
  const idx = ordered.findIndex((m) => m.id === hitId);
  if (idx < 0) return [];

  const hit = ordered[idx];
  const asRecall = (m: { id: string; role: string; content: string }): RecallMessage => ({
    messageId: m.id,
    role: (m.role === "assistant" ? "assistant" : "user") as Message["role"],
    content: m.content,
  });

  if (hit.role === "user") {
    const next = ordered[idx + 1];
    if (next && next.role === "assistant") {
      return [asRecall(hit), asRecall(next)];
    }
    return [asRecall(hit)];
  }

  // Assistant hit — prefer the preceding user message.
  const prev = ordered[idx - 1];
  if (prev && prev.role === "user") {
    return [asRecall(prev), asRecall(hit)];
  }
  return [asRecall(hit)];
}

class IlikeRecallBackend implements RecallSearchBackend {
  async search(params: RecallSearchParams): Promise<RecallSnippet[]> {
    const {
      userId,
      query,
      excludeConversationId,
      limit = DEFAULT_LIMIT,
      client,
    } = params;

    const terms = extractRecallTerms(query);
    if (terms.length === 0) return [];

    const hits = await searchMessagesByText({
      userId,
      terms,
      excludeConversationId,
      limit: Math.max(limit * 4, 16),
      client,
    });

    if (hits.length === 0) return [];

    const convIds = [...new Set(hits.map((h) => h.conversationId))];
    const allMessages = await getMessagesForConversations(convIds, client);

    const byConv = new Map<string, typeof allMessages>();
    for (const m of allMessages) {
      const list = byConv.get(m.conversationId) ?? [];
      list.push(m);
      byConv.set(m.conversationId, list);
    }

    const titleById = new Map(
      hits.map((h) => [h.conversationId, h.conversationTitle]),
    );

    const snippets: RecallSnippet[] = [];
    const seenPairKeys = new Set<string>();

    for (const hit of hits) {
      const ordered = byConv.get(hit.conversationId) ?? [];
      const messages = pairAroundHit(ordered, hit.id);
      if (messages.length === 0) continue;

      const pairKey = `${hit.conversationId}:${messages.map((m) => m.messageId).join("-")}`;
      if (seenPairKeys.has(pairKey)) continue;
      seenPairKeys.add(pairKey);

      const score = messages.reduce(
        (sum, m) => sum + scoreContent(m.content, terms),
        0,
      );
      if (score <= 0) continue;

      snippets.push({
        conversationId: hit.conversationId,
        conversationTitle: titleById.get(hit.conversationId) ?? "",
        messages,
        score,
      });
    }

    return snippets
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }
}

/** Active backend — swap this for vector search later. */
export let recallBackend: RecallSearchBackend = new IlikeRecallBackend();

export const recall = {
  search: (params: RecallSearchParams) => recallBackend.search(params),
};

export function formatRecallContext(snippets: RecallSnippet[]): string {
  if (snippets.length === 0) return "";

  const blocks = snippets.map((s, i) => {
    const title = s.conversationTitle.trim() || "Untitled chat";
    const lines = s.messages
      .map((m) => `  (${m.role}) ${m.content}`)
      .join("\n");
    return `[recall-${i + 1}] conversation "${title}"\n${lines}`;
  });

  return (
    `\n\n[Conversation Recall — relevant excerpts from other chats]\n` +
    `${blocks.join("\n\n")}\n` +
    `[end of recall context]`
  );
}
