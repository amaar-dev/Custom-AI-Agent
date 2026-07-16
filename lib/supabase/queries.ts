import type { Conversation } from "@/types/conversation";
import type { Message } from "@/types/message";
import { createClient } from "./client";

/**
 * Supabase data-access layer for chat persistence (single-user, no auth).
 *
 * Maps between DB rows (snake_case, ISO timestamps) and the app's domain types
 * (`Conversation`, `Message` with numeric ms `createdAt`). These are the only
 * functions that know about the database shape, so the UI/store stay unchanged.
 *
 * Tables:
 *   conversations(id, title, model, created_at, updated_at)
 *   messages(id, conversation_id, role, content, created_at)
 */

interface ConversationRow {
  id: string;
  title: string | null;
  model: string;
  created_at: string;
  updated_at: string;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  created_at: string;
}

const toMs = (iso: string) => new Date(iso).getTime();
const toIso = (ms: number) => new Date(ms).toISOString();

function rowToMessage(row: MessageRow): Message {
  return {
    id: row.id,
    role: row.role as Message["role"],
    content: row.content,
    createdAt: toMs(row.created_at),
  };
}

/**
 * Load all conversations (newest first) with their messages, mapped to domain
 * types. Returns `[]` on any error so the app can start empty.
 */
export async function getConversations(): Promise<Conversation[]> {
  const supabase = createClient();

  const { data: convRows, error } = await supabase
    .from("conversations")
    .select("id, title, model, created_at, updated_at")
    .order("updated_at", { ascending: false });

  if (error || !convRows) return [];

  const { data: msgRows } = await supabase
    .from("messages")
    .select("id, conversation_id, role, content, created_at")
    .order("created_at", { ascending: true });

  const byConversation = new Map<string, Message[]>();
  for (const row of (msgRows ?? []) as MessageRow[]) {
    const list = byConversation.get(row.conversation_id) ?? [];
    list.push(rowToMessage(row));
    byConversation.set(row.conversation_id, list);
  }

  return (convRows as ConversationRow[]).map((c) => ({
    id: c.id,
    title: c.title ?? "",
    model: c.model,
    createdAt: toMs(c.created_at),
    updatedAt: toMs(c.updated_at),
    messages: byConversation.get(c.id) ?? [],
  }));
}

/** Insert a new (empty) conversation. */
export async function createConversation(
  conversation: Conversation,
): Promise<void> {
  const supabase = createClient();
  await supabase.from("conversations").insert({
    id: conversation.id,
    title: conversation.title,
    model: conversation.model,
    created_at: toIso(conversation.createdAt),
    updated_at: toIso(conversation.updatedAt),
  });
}

/** Update a conversation's title / model / updatedAt. */
export async function updateConversation(
  id: string,
  patch: Partial<Pick<Conversation, "title" | "model" | "updatedAt">>,
): Promise<void> {
  const supabase = createClient();
  const update: Record<string, unknown> = {};
  if (patch.title !== undefined) update.title = patch.title;
  if (patch.model !== undefined) update.model = patch.model;
  if (patch.updatedAt !== undefined) update.updated_at = toIso(patch.updatedAt);
  if (Object.keys(update).length === 0) return;
  await supabase.from("conversations").update(update).eq("id", id);
}

/**
 * Persist the full message set for a conversation and bump the conversation's
 * `updated_at`.
 *
 * `messages.id` is a DB-generated `uuid`, and the AI SDK's message ids are not
 * UUIDs, so we do NOT send client ids. Because `saveMessages` always receives
 * the full, current message list, we replace the conversation's rows (delete
 * then insert). This keeps persistence correct and idempotent without relying
 * on client-provided ids.
 */
export async function saveMessages(
  conversationId: string,
  messages: Message[],
  updatedAt: number,
): Promise<void> {
  const supabase = createClient();

  // Replace the conversation's messages with the current set.
  await supabase.from("messages").delete().eq("conversation_id", conversationId);

  if (messages.length > 0) {
    await supabase.from("messages").insert(
      messages.map((m) => ({
        // id is DB-generated (uuid); do not send the AI SDK's non-uuid id.
        conversation_id: conversationId,
        role: m.role,
        content: m.content,
        created_at: toIso(m.createdAt),
      })),
    );
  }

  await supabase
    .from("conversations")
    .update({ updated_at: toIso(updatedAt) })
    .eq("id", conversationId);
}
