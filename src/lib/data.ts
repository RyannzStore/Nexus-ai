import "server-only";
import { toModelKey } from "./ai/catalog";
import { db } from "./db";
import { LIMITS } from "./limits";
import type { Attachment, ChatMessage, ConversationSummary, ReplyStatus } from "./types";

export async function listConversations(userId: string): Promise<ConversationSummary[]> {
  const rows = await db.conversation.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: LIMITS.conversationList,
    select: { id: true, title: true, model: true, updatedAt: true },
  });
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    model: toModelKey(row.model),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export function readAttachments(value: unknown): Attachment[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Attachment =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as Attachment).name === "string" &&
      typeof (item as Attachment).content === "string",
  );
}

/** Selalu difilter dengan userId: pengguna hanya bisa membaca miliknya sendiri. */
export async function getConversation(userId: string, id: string) {
  const row = await db.conversation.findFirst({
    where: { id, userId },
    include: {
      messages: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: LIMITS.messagesPerConversation,
      },
    },
  });
  if (!row) return null;
  const messages: ChatMessage[] = row.messages.reverse().map((m) => ({
    id: m.id,
    role: m.role === "USER" ? "user" : "assistant",
    content: m.content,
    attachments: readAttachments(m.attachments),
    model: m.model ? toModelKey(m.model) : null,
    status: m.status.toLowerCase() as ReplyStatus,
  }));
  return { id: row.id, title: row.title, model: toModelKey(row.model), messages };
}

export function utcDay(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}
