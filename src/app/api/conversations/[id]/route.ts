import { NextResponse } from "next/server";
import { getConversation } from "@/lib/data";
import { db } from "@/lib/db";
import { guard, jsonError } from "@/lib/http";
import { firstIssue, renameSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

const notFound = () => jsonError(404, { error: "Percakapan tidak ditemukan.", code: "not_found" });

export async function GET(request: Request, context: Context) {
  const result = await guard(request);
  if ("response" in result) return result.response;

  const { id } = await context.params;
  const conversation = await getConversation(result.user.id, id);
  if (!conversation) return notFound();
  return NextResponse.json(conversation, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request, context: Context) {
  const result = await guard(request);
  if ("response" in result) return result.response;

  const parsed = renameSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, { error: firstIssue(parsed.error) });

  const { id } = await context.params;
  const existing = await db.conversation.findFirst({
    where: { id, userId: result.user.id },
    select: { updatedAt: true },
  });
  if (!existing) return notFound();
  // updatedAt dipertahankan agar rename tidak mengubah urutan riwayat.
  await db.conversation.updateMany({
    where: { id, userId: result.user.id },
    data: { title: parsed.data.title, updatedAt: existing.updatedAt },
  });
  return NextResponse.json({ ok: true, title: parsed.data.title });
}

export async function DELETE(request: Request, context: Context) {
  const result = await guard(request);
  if ("response" in result) return result.response;

  const { id } = await context.params;
  const { count } = await db.conversation.deleteMany({ where: { id, userId: result.user.id } });
  return count ? NextResponse.json({ ok: true }) : notFound();
}
