import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { MessageRole, MessageStatus } from "@prisma/client";
import { MODEL_PRESETS } from "@/lib/ai/catalog";
import { intEnv, resolveModel } from "@/lib/ai/config";
import { buildContext, titleFrom, type HistoryItem } from "@/lib/ai/context";
import { AiError } from "@/lib/ai/errors";
import { openGroqStream } from "@/lib/ai/groq";
import { parseSseLine, readLines, type TokenUsage } from "@/lib/ai/sse";
import { encodeEvent, type StreamEvent } from "@/lib/chat/protocol";
import { readAttachments, utcDay } from "@/lib/data";
import { db } from "@/lib/db";
import { guard, jsonError } from "@/lib/http";
import { LIMITS } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";
import type { ReplyStatus } from "@/lib/types";
import { chatRequestSchema, firstIssue } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BODY_BYTES = 128 * 1024;
/** Hentikan generate sebelum batas fungsi, supaya jawaban sempat disimpan. */
const GENERATION_TIMEOUT_MS = 52_000;

export async function POST(request: Request) {
  const result = await guard(request);
  if ("response" in result) return result.response;
  const { user } = result;

  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) {
    return jsonError(413, { error: "Request terlalu besar.", code: "too_large" });
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return jsonError(400, { error: "JSON tidak valid." });
  }
  const parsed = chatRequestSchema.safeParse(json);
  if (!parsed.success) return jsonError(400, { error: firstIssue(parsed.error) });
  const input = parsed.data;

  // Pembatas per pengguna agar kuota gratis awet.
  const perMinute = await rateLimit(`chat-m:${user.id}`, intEnv(process.env, "CHAT_LIMIT_PER_MINUTE", 8, 1, 1000), 60);
  if (!perMinute.allowed) {
    return jsonError(429, {
      error: "Terlalu cepat. Tunggu sebentar sebelum mengirim lagi.",
      code: "quota_minute",
      retryAfter: perMinute.retryAfter,
    });
  }
  const perDay = await rateLimit(`chat-d:${user.id}`, intEnv(process.env, "CHAT_LIMIT_PER_DAY", 100, 1, 100000), 86400);
  if (!perDay.allowed) {
    return jsonError(429, {
      error: "Batas pesan harian akunmu sudah tercapai. Tidak ada upgrade atau pembelian otomatis.",
      code: "quota_day",
      retryAfter: perDay.retryAfter,
    });
  }

  // Ambil riwayat (hanya milik pengguna ini).
  const conversation = input.conversationId
    ? await db.conversation.findFirst({
        where: { id: input.conversationId, userId: user.id },
        include: { messages: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 30 } },
      })
    : null;
  if (input.conversationId && !conversation) {
    return jsonError(404, { error: "Percakapan tidak ditemukan.", code: "not_found" });
  }
  if (conversation && input.action === "send") {
    const total = await db.message.count({ where: { conversationId: conversation.id } });
    if (total >= LIMITS.messagesPerConversation - 1) {
      return jsonError(409, { error: "Percakapan ini sudah penuh. Mulai percakapan baru." });
    }
  }

  const stored = conversation ? [...conversation.messages].reverse() : [];
  let replaceId: string | null = null;
  if (input.action === "regenerate") {
    const last = stored.at(-1);
    if (last?.role === MessageRole.ASSISTANT) {
      replaceId = last.id;
      stored.pop();
    }
    if (stored.at(-1)?.role !== MessageRole.USER) {
      return jsonError(409, { error: "Tidak ada pesan yang bisa dijawab ulang." });
    }
  }

  const history: HistoryItem[] = stored.map((m) => ({
    role: m.role === MessageRole.USER ? "user" : "assistant",
    content: m.content,
    attachments: readAttachments(m.attachments),
  }));
  if (input.action === "send") history.push({ role: "user", ...input.message });

  const model = resolveModel(input.model);
  const messages = buildContext({
    model: input.model,
    customInstructions: user.customInstructions,
    history,
    contextTokens: model.contextTokens,
  });

  const upstreamAbort = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    upstreamAbort.abort();
  }, GENERATION_TIMEOUT_MS);
  const onClientAbort = () => upstreamAbort.abort();
  request.signal.addEventListener("abort", onClientAbort);

  const cleanup = () => {
    clearTimeout(timer);
    request.signal.removeEventListener("abort", onClientAbort);
  };

  // Panggil AI dulu: kalau gagal, tidak ada data setengah jadi di database.
  let upstream: ReadableStream<Uint8Array>;
  try {
    upstream = await openGroqStream({
      apiKey: process.env.GROQ_API_KEY,
      modelId: model.modelId,
      messages,
      maxOutputTokens: model.maxOutputTokens,
      reasoningEffort: MODEL_PRESETS[input.model].reasoningEffort,
      signal: upstreamAbort.signal,
    });
  } catch (error) {
    cleanup();
    if (error instanceof AiError) {
      return jsonError(error.status, { error: error.message, code: error.code, retryAfter: error.retryAfter });
    }
    if (timedOut) return jsonError(504, { error: "Model terlalu lama merespons. Coba lagi." });
    if (request.signal.aborted) return new Response(null, { status: 499 });
    console.error("[chat]", error);
    return jsonError(502, { error: "Layanan AI sedang bermasalah." });
  }

  let conversationId: string;
  let title: string;
  let userMessageId: string | null = null;
  try {
    if (input.action === "send") {
      userMessageId = randomUUID();
      const newMessage = {
        id: userMessageId,
        role: MessageRole.USER,
        content: input.message.content,
        attachments: input.message.attachments.map((a) => ({ name: a.name, content: a.content })),
      };
      if (conversation) {
        await db.$transaction([
          db.message.create({ data: { ...newMessage, conversationId: conversation.id } }),
          db.conversation.update({ where: { id: conversation.id }, data: { model: input.model } }),
        ]);
        conversationId = conversation.id;
        title = conversation.title;
      } else {
        title = titleFrom(input.message.content, input.message.attachments);
        const created = await db.conversation.create({
          data: { userId: user.id, title, model: input.model, messages: { create: newMessage } },
        });
        conversationId = created.id;
      }
    } else {
      conversationId = conversation!.id;
      title = conversation!.title;
    }
  } catch (error) {
    cleanup();
    upstreamAbort.abort();
    console.error("[chat] gagal menyimpan pesan", error);
    return jsonError(500, { error: "Pesan gagal disimpan. Coba lagi." });
  }

  const assistantMessageId = randomUUID();
  let answer = "";
  let usage: TokenUsage = { promptTokens: 0, completionTokens: 0 };
  let finishReason = "";
  let failed = false;

  let resolveSaved!: () => void;
  const saved = new Promise<void>((resolve) => (resolveSaved = resolve));
  // Menjaga fungsi tetap hidup sampai penyimpanan selesai, termasuk saat dibatalkan.
  after(() => saved);

  async function persist(status: ReplyStatus) {
    try {
      if (answer) {
        await db.$transaction([
          ...(replaceId ? [db.message.deleteMany({ where: { id: replaceId, conversationId } })] : []),
          db.message.create({
            data: {
              id: assistantMessageId,
              conversationId,
              role: MessageRole.ASSISTANT,
              content: answer,
              model: input.model,
              status: status.toUpperCase() as MessageStatus,
            },
          }),
          db.conversation.update({
            where: { id: conversationId },
            data: { model: input.model, updatedAt: new Date() },
          }),
        ]);
      }
      const day = utcDay();
      await db.dailyUsage.upsert({
        where: { userId_day: { userId: user.id, day } },
        create: { userId: user.id, day, requests: 1, ...usage },
        update: {
          requests: { increment: 1 },
          promptTokens: { increment: usage.promptTokens },
          completionTokens: { increment: usage.completionTokens },
        },
      });
    } catch (error) {
      console.error("[chat] gagal menyimpan jawaban", error);
      throw error;
    }
  }

  const encoder = new TextEncoder();
  let clientGone = false;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: StreamEvent) => {
        if (clientGone) return;
        try {
          controller.enqueue(encoder.encode(encodeEvent(event)));
        } catch {
          clientGone = true;
        }
      };

      send({ type: "meta", conversationId, title, userMessageId, assistantMessageId });

      const run = async () => {
        let completed = false;
        try {
          for await (const line of readLines(upstream)) {
            for (const event of parseSseLine(line)) {
              if (event.type === "delta") {
                answer += event.text;
                send({ type: "delta", text: event.text });
              } else if (event.type === "finish") finishReason = event.reason;
              else if (event.type === "usage") usage = event.usage;
              else if (event.type === "error") failed = true;
              else completed = true;
            }
          }
          if (!completed && !finishReason) failed = true;
        } catch (error) {
          if (!upstreamAbort.signal.aborted) {
            failed = true;
            console.error("[chat] stream terputus", error);
          }
        }

        cleanup();
        const status: ReplyStatus = timedOut || finishReason === "length"
          ? "truncated"
          : upstreamAbort.signal.aborted
            ? "stopped"
            : failed
              ? "error"
              : "complete";

        try {
          await persist(status);
          if (!answer && !upstreamAbort.signal.aborted) {
            send({
              type: "error",
              message:
                finishReason === "length"
                  ? "Token jawaban habis dipakai untuk penalaran. Persingkat pertanyaan atau naikkan batas output."
                  : "Model tidak mengirim jawaban. Coba buat ulang.",
            });
          } else {
            send({ type: "done", status });
          }
        } catch {
          send({ type: "error", message: "Jawaban gagal disimpan ke database." });
        } finally {
          resolveSaved();
          if (!clientGone) controller.close();
        }
      };

      void run();
    },
    cancel() {
      clientGone = true;
      upstreamAbort.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
