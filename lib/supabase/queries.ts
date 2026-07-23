import type { Conversation } from "@/types/conversation";
import type { Message } from "@/types/message";
import { createClient } from "./client";

export interface ConversationRow {
  id: string;
  title: string | null;
  model: string;
  created_at: string;
  updated_at: string;
  user_id?: string | null;
  tool_settings?: Record<string, unknown> | null;
}

export interface MessageRow {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  created_at: string;
}

export interface MessageEmbeddingRow {
  messageId: string;
  conversationId: string;
  embedding: number[];
  role?: string;
  content?: string;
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

function logDbError(context: string, error: unknown, payload?: Record<string, unknown>) {
  const details = typeof error === "object" && error !== null
    ? {
        message: (error as { message?: string }).message,
        code: (error as { code?: string }).code,
        details: (error as { details?: string }).details,
        hint: (error as { hint?: string }).hint,
      }
    : { raw: String(error) };

  console.error(`[DB ${context}]`, {
    ...details,
    payload,
  });
}

function toPlainError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === "object" && error !== null) {
    const err = new Error(
      (error as { message?: string }).message ?? JSON.stringify(error),
    );
    err.name = (error as { name?: string }).name ?? err.name;
    err.stack = (error as { stack?: string }).stack ?? err.stack;
    return err;
  }
  return new Error(String(error));
}

/** Thrown when a conversation insert cannot be proven in Supabase. */
export class ConversationPersistError extends Error {
  readonly data: unknown;
  readonly supabaseError: unknown;
  readonly status: number | null;
  readonly statusText: string | null;

  constructor(
    message: string,
    response: {
      data: unknown;
      error: unknown;
      status: number | null;
      statusText?: string | null;
    },
  ) {
    super(message);
    this.name = "ConversationPersistError";
    this.data = response.data;
    this.supabaseError = response.error;
    this.status = response.status;
    this.statusText = response.statusText ?? null;
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      data: this.data,
      error: this.supabaseError,
      status: this.status,
      statusText: this.statusText,
    };
  }
}

type PostgrestLikeResponse = {
  data: unknown;
  error: unknown;
  status: number;
  statusText: string;
};

function throwPersistFailure(
  phase: string,
  response: PostgrestLikeResponse,
  context?: Record<string, unknown>,
): never {
  const payload = {
    phase,
    data: response.data,
    error: response.error,
    status: response.status,
    statusText: response.statusText,
    ...context,
  };
  console.error(`[createConversation] ${phase} failed — exact Supabase response:`, payload);
  throw new ConversationPersistError(
    `createConversation ${phase} failed (status ${response.status})`,
    {
      data: response.data,
      error: response.error,
      status: response.status,
      statusText: response.statusText,
    },
  );
}

export function isNotFoundError(error: unknown): boolean {
  if (!error) return false;
  const msg =
    typeof error === "object" && error !== null && "message" in error
      ? String((error as { message?: string }).message)
      : String(error);
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: string }).code)
      : "";

  return (
    msg.toLowerCase().includes("not found") ||
    msg.toLowerCase().includes("access denied") ||
    msg.toLowerCase().includes("foreign key constraint") ||
    code === "PGRST116" ||
    code === "23503" ||
    code === "42501"
  );
}

/**
 * Load all conversations (newest first) with their messages, mapped to domain
 * types. Returns `[]` on any error so the app can start empty.
 */
function normalizeToolSettings(
  value: Record<string, unknown> | null | undefined,
): Conversation["toolSettings"] | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }

  const normalized: Record<string, boolean> = {};
  for (const [key, enabled] of Object.entries(value)) {
    if (typeof enabled === "boolean") {
      normalized[key] = enabled;
    }
  }

  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

export async function getConversations(
  userId?: string,
): Promise<Conversation[]> {
  const supabase = createClient();

  if (!userId) {
    return [];
  }

  const { data: convRows, error } = await supabase
    .from("conversations")
    .select("id, title, model, created_at, updated_at, user_id, tool_settings")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error || !convRows || convRows.length === 0) {
    if (error) {
      logDbError("getConversations", error);
    }
    return [];
  }

  const conversationIds = convRows.map((c) => c.id);

  let msgRows: MessageRow[] = [];
  if (conversationIds.length > 0) {
    const { data: messages, error: msgError } = await supabase
      .from("messages")
      .select("id, conversation_id, role, content, created_at")
      .in("conversation_id", conversationIds)
      .order("created_at", { ascending: true });

    if (msgError) {
      logDbError("getConversations.messages", msgError);
    } else {
      msgRows = messages ?? [];
    }
  }

  const byConversation = new Map<string, Message[]>();
  for (const row of msgRows) {
    const list = byConversation.get(row.conversation_id) ?? [];
    list.push(rowToMessage(row));
    byConversation.set(row.conversation_id, list);
  }

  return convRows.map((c) => ({
    id: c.id,
    title: c.title ?? "",
    model: c.model,
    createdAt: toMs(c.created_at),
    updatedAt: toMs(c.updated_at),
    messages: byConversation.get(c.id) ?? [],
    toolSettings: normalizeToolSettings(c.tool_settings),
  }));
}

/**
 * Insert a conversation and prove the row exists before resolving.
 * Resolves only after a post-insert SELECT returns the row.
 * On any failure, throws ConversationPersistError with the exact
 * Supabase `{ data, error, status, statusText }` and does not resolve.
 */
export async function createConversation(
  conversation: Pick<Conversation, "id" | "title" | "model" | "createdAt" | "updatedAt" | "toolSettings">,
  userId?: string,
): Promise<{ id: string }> {
  const supabase = createClient();
  const { id, title, model, createdAt, updatedAt } = conversation;

  let effectiveUserId = userId;
  if (!effectiveUserId) {
    const { data: authData } = await supabase.auth.getUser();
    effectiveUserId = authData.user?.id;
  }

  const row = {
    id,
    title,
    model,
    created_at: toIso(createdAt),
    updated_at: toIso(updatedAt),
    ...(conversation.toolSettings ? { tool_settings: conversation.toolSettings } : {}),
    ...(effectiveUserId ? { user_id: effectiveUserId } : {}),
  };

  // Insert and request the row back so a silent RLS/no-op cannot look like success.
  let insertResult = await supabase
    .from("conversations")
    .insert(row)
    .select("id, title, model, user_id, created_at, updated_at")
    .single();

  // Legacy schema without user_id column.
  if (
    insertResult.error &&
    (insertResult.error as { code?: string }).code === "PGRST204"
  ) {
    insertResult = await supabase
      .from("conversations")
      .insert({
        id,
        title,
        model,
        created_at: toIso(createdAt),
        updated_at: toIso(updatedAt),
      })
      .select("id, title, model, created_at, updated_at")
      .single();
  }

  const insertCode = (insertResult.error as { code?: string } | null)?.code;
  // Unique violation: row already exists — fall through to verify SELECT.
  const insertOk =
    (!insertResult.error && !!insertResult.data) || insertCode === "23505";

  if (!insertOk) {
    logDbError("createConversation.insert", insertResult.error, {
      conversation,
      userId: effectiveUserId,
      status: insertResult.status,
      statusText: insertResult.statusText,
      data: insertResult.data,
    });
    throwPersistFailure("insert", insertResult, {
      conversationId: id,
      userId: effectiveUserId,
    });
  }

  // Independent proof: re-read by primary key. Insert alone is not enough.
  const verifyResult = await supabase
    .from("conversations")
    .select("id, title, model, user_id, created_at, updated_at")
    .eq("id", id)
    .maybeSingle();

  if (verifyResult.error || !verifyResult.data) {
    logDbError("createConversation.verify", verifyResult.error, {
      conversationId: id,
      userId: effectiveUserId,
      status: verifyResult.status,
      statusText: verifyResult.statusText,
      data: verifyResult.data,
      insertData: insertResult.data,
    });
    throwPersistFailure("verify", verifyResult, {
      conversationId: id,
      userId: effectiveUserId,
      insertData: insertResult.data,
    });
  }

  if ((verifyResult.data as { id: string }).id !== id) {
    throwPersistFailure(
      "verify",
      {
        data: verifyResult.data,
        error: {
          message: `Verified id mismatch: expected ${id}, got ${(verifyResult.data as { id?: string }).id}`,
        },
        status: verifyResult.status,
        statusText: verifyResult.statusText,
      },
      { conversationId: id },
    );
  }

  return { id };
}

export async function updateConversation(
  id: string,
  patch: { title?: string; model?: string; updatedAt?: number; toolSettings?: Conversation["toolSettings"] },
  userId?: string,
): Promise<void> {
  const supabase = createClient();

  let effectiveUserId = userId;
  if (!effectiveUserId) {
    const { data: authData } = await supabase.auth.getUser();
    effectiveUserId = authData.user?.id;
  }

  if (effectiveUserId) {
    const { data: existing, error: fetchError } = await supabase
      .from("conversations")
      .select("id")
      .eq("id", id)
      .eq("user_id", effectiveUserId)
      .maybeSingle();

    if (fetchError) {
      logDbError("updateConversation.verify", fetchError, { id, userId: effectiveUserId });
      throw toPlainError(fetchError);
    }
    if (!existing) {
      const err = new Error("Conversation not found or access denied");
      logDbError("updateConversation.forbidden", err, { id, userId: effectiveUserId });
      throw err;
    }
  }

  const update: Record<string, unknown> = {};
  if (patch.title !== undefined) update.title = patch.title;
  if (patch.model !== undefined) update.model = patch.model;
  if (patch.updatedAt !== undefined) update.updated_at = toIso(patch.updatedAt);
  if (patch.toolSettings !== undefined) update.tool_settings = patch.toolSettings;

  if (Object.keys(update).length === 0) return;

  const { error } = await supabase
    .from("conversations")
    .update(update)
    .eq("id", id);

  if (error) {
    logDbError("updateConversation", error, { id, patch });
    throw toPlainError(error);
  }
}

/**
 * Persist the full message set for a conversation and bump the conversation's
 * `updated_at`.
 *
 * Uses raw delete + insert so it works without a custom RPC. Because the AI
 * SDK's message ids are not UUIDs, we do NOT send client ids: the DB generates
 * them.
 */
export async function saveMessages(
  conversationId: string,
  messages: Message[],
  updatedAt: number,
  userId?: string,
): Promise<void> {
  const supabase = createClient();

  let effectiveUserId = userId;
  if (!effectiveUserId) {
    const { data: authData } = await supabase.auth.getUser();
    effectiveUserId = authData.user?.id;
  }

  if (effectiveUserId) {
    const { data: existing, error: fetchError } = await supabase
      .from("conversations")
      .select("id")
      .eq("id", conversationId)
      .eq("user_id", effectiveUserId)
      .maybeSingle();

    if (fetchError) {
      logDbError("saveMessages.verify", fetchError, { conversationId, userId: effectiveUserId });
      throw toPlainError(fetchError);
    }
    if (!existing) {
      const err = new Error("Conversation not found or access denied");
      logDbError("saveMessages.forbidden", err, { conversationId, userId: effectiveUserId });
      throw err;
    }
  }

  const { error: deleteError } = await supabase
    .from("messages")
    .delete()
    .eq("conversation_id", conversationId);

  if (deleteError) {
    logDbError("saveMessages.delete", deleteError, { conversationId });
    throw toPlainError(deleteError);
  }

  if (messages.length > 0) {
    const { error: insertError } = await supabase
      .from("messages")
      .insert(
        messages.map((m) => ({
          conversation_id: conversationId,
          role: m.role,
          content: m.content,
          created_at: toIso(m.createdAt),
        })),
      );

    if (insertError) {
      logDbError("saveMessages.insert", insertError, {
        conversationId,
        messageCount: messages.length,
      });
      throw toPlainError(insertError);
    }
  }

  const { error: updateError } = await supabase
    .from("conversations")
    .update({ updated_at: toIso(updatedAt) })
    .eq("id", conversationId);

  if (updateError) {
    logDbError("saveMessages.updateConversation", updateError, { conversationId });
    throw toPlainError(updateError);
  }
}

export async function deleteConversation(id: string, userId?: string): Promise<void> {
  const supabase = createClient();

  if (userId) {
    const { data: existing, error: fetchError } = await supabase
      .from("conversations")
      .select("id")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();

    if (fetchError) {
      logDbError("deleteConversation.verify", fetchError, { id, userId });
      throw toPlainError(fetchError);
    }
    if (!existing) {
      const err = new Error("Conversation not found or access denied");
      logDbError("deleteConversation.forbidden", err, { id, userId });
      throw err;
    }
  }

  const { error } = await supabase
    .from("conversations")
    .delete()
    .eq("id", id);

  if (error) {
    logDbError("deleteConversation", error, { id });
    throw toPlainError(error);
  }
}

export async function saveEmbeddings(
  conversationId: string,
  vectors: MessageEmbeddingRow[],
  client?: ReturnType<typeof createClient> | ReturnType<typeof import("@/lib/supabase/server").createClient> | ReturnType<typeof import("@supabase/supabase-js").createClient>,
): Promise<void> {
  const supabase = client ?? createClient();

  const { error: deleteError } = await supabase
    .from("message_embeddings")
    .delete()
    .eq("conversation_id", conversationId);

  if (deleteError) {
    logDbError("saveEmbeddings.delete", deleteError, { conversationId });
    throw toPlainError(deleteError);
  }

  if (vectors.length > 0) {
    const { error: insertError } = await supabase
      .from("message_embeddings")
      .insert(
        vectors.map((v) => ({
          message_id: v.messageId,
          conversation_id: conversationId,
          embedding: v.embedding,
        })),
      );

    if (insertError) {
      logDbError("saveEmbeddings.insert", insertError, {
        conversationId,
        vectorCount: vectors.length,
      });
      throw toPlainError(insertError);
    }
  }
}

export async function getEmbeddingsByConversation(
  conversationId: string,
): Promise<MessageEmbeddingRow[]> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("message_embeddings")
    .select("message_id, conversation_id, embedding")
    .eq("conversation_id", conversationId);

  if (error || !data || data.length === 0) {
    if (error) {
      logDbError("getEmbeddingsByConversation", error, { conversationId });
    }
    return [];
  }

  const messageIds = data.map((r) => r.message_id);
  const { data: messages, error: msgError } = await supabase
    .from("messages")
    .select("id, role, content")
    .in("id", messageIds);

  const byId = new Map<string, { role: string; content: string }>();
  if (!msgError && messages) {
    for (const m of messages as Array<{ id: string; role: string; content: string }>) {
      byId.set(m.id, { role: m.role, content: m.content });
    }
  }

  return data.map((r) => {
    const meta = byId.get(r.message_id) ?? { role: "user", content: "" };
    return {
      messageId: r.message_id,
      conversationId: r.conversation_id,
      embedding: r.embedding as number[],
      role: meta.role,
      content: meta.content,
    };
  });
}

export interface TextMessageHit {
  id: string;
  conversationId: string;
  conversationTitle: string;
  role: string;
  content: string;
  createdAt: number;
}

export type SupabaseLikeClient =
  | ReturnType<typeof createClient>
  | ReturnType<typeof import("@/lib/supabase/server").createClient>;

/**
 * Lightweight text search across a user's messages (ILIKE).
 * Scoped by conversation ownership — no embeddings, no new tables.
 */
export async function searchMessagesByText(options: {
  userId: string;
  terms: string[];
  excludeConversationId?: string;
  limit?: number;
  client?: SupabaseLikeClient;
}): Promise<TextMessageHit[]> {
  const {
    userId,
    terms,
    excludeConversationId,
    limit = 24,
    client,
  } = options;

  if (!userId || terms.length === 0) return [];

  const supabase = client ?? createClient();

  let convQuery = supabase
    .from("conversations")
    .select("id, title")
    .eq("user_id", userId);

  if (excludeConversationId) {
    convQuery = convQuery.neq("id", excludeConversationId);
  }

  const { data: convRows, error: convError } = await convQuery;
  if (convError || !convRows || convRows.length === 0) {
    if (convError) {
      logDbError("searchMessagesByText.conversations", convError, { userId });
    }
    return [];
  }

  const titleById = new Map(
    convRows.map((c) => [c.id as string, (c.title as string | null) ?? ""]),
  );
  const conversationIds = convRows.map((c) => c.id as string);

  // Escape ILIKE wildcards in user terms.
  const escaped = terms
    .map((t) => t.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_"))
    .filter(Boolean)
    .slice(0, 6);

  if (escaped.length === 0) return [];

  const orFilter = escaped.map((t) => `content.ilike.%${t}%`).join(",");

  const { data: msgRows, error: msgError } = await supabase
    .from("messages")
    .select("id, conversation_id, role, content, created_at")
    .in("conversation_id", conversationIds)
    .or(orFilter)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (msgError || !msgRows) {
    if (msgError) {
      logDbError("searchMessagesByText.messages", msgError, { userId, terms });
    }
    return [];
  }

  return msgRows.map((row) => ({
    id: String(row.id),
    conversationId: row.conversation_id as string,
    conversationTitle: titleById.get(row.conversation_id as string) ?? "",
    role: row.role as string,
    content: row.content as string,
    createdAt: toMs(row.created_at as string),
  }));
}

/**
 * Fetch messages for the given conversations (for pairing neighbors around hits).
 */
export async function getMessagesForConversations(
  conversationIds: string[],
  client?: SupabaseLikeClient,
): Promise<
  Array<{
    id: string;
    conversationId: string;
    role: string;
    content: string;
    createdAt: number;
  }>
> {
  if (conversationIds.length === 0) return [];

  const supabase = client ?? createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("id, conversation_id, role, content, created_at")
    .in("conversation_id", conversationIds)
    .order("created_at", { ascending: true });

  if (error || !data) {
    if (error) {
      logDbError("getMessagesForConversations", error, { conversationIds });
    }
    return [];
  }

  return data.map((row) => ({
    id: String(row.id),
    conversationId: row.conversation_id as string,
    role: row.role as string,
    content: row.content as string,
    createdAt: toMs(row.created_at as string),
  }));
}

