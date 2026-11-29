import type { Attachment, ChatRole } from "../types";
import { MODEL_PRESETS, type ModelKey } from "./catalog";
import { DEVELOPER_IDENTITY } from "./identity";

export interface HistoryItem {
  role: ChatRole;
  content: string;
  attachments?: Attachment[] | null;
}

export interface GroqMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/** Jawaban lama yang panjang dipotong sampai batas ini. */
const OLD_REPLY_CHARS = 1500;
const MAX_HISTORY_MESSAGES = 16;

/** Estimasi konservatif; cukup untuk membatasi ukuran konteks. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3.5);
}

export function buildSystemPrompt(model: ModelKey, customInstructions: string): string {
  const preset = MODEL_PRESETS[model];
  const base =
    `Kamu ${preset.name}, asisten AI di aplikasi Nexus AI. ` +
    `Balas dalam bahasa pengguna. Pakai Markdown seperlunya; kode dalam blok berbahasa. ` +
    `Jujur bila tidak tahu. ${preset.systemHint}\n\n${DEVELOPER_IDENTITY}`;
  const custom = customInstructions.trim();
  return custom ? `${base}\nPreferensi pengguna: ${custom}` : base;
}

function fenceFor(text: string): string {
  let fence = "```";
  while (text.includes(fence)) fence += "`";
  return fence;
}

function renderContent(item: HistoryItem, includeFiles: boolean): string {
  const files = item.attachments ?? [];
  if (files.length === 0) return item.content;
  const parts = files.map((file) => {
    if (!includeFiles) return `[Lampiran "${file.name}" sudah dibahas sebelumnya]`;
    const fence = fenceFor(file.content);
    return `Lampiran "${file.name}":\n${fence}\n${file.content}\n${fence}`;
  });
  return [item.content, ...parts].filter(Boolean).join("\n\n");
}

/**
 * Susun pesan untuk Groq dengan hemat token:
 * - pesan terakhir selalu dikirim utuh;
 * - riwayat lama diisi dari yang terbaru sampai anggaran token habis;
 * - isi lampiran hanya dikirim untuk pesan berlampiran yang paling baru;
 * - jawaban lama yang panjang dipotong.
 */
export function buildContext(options: {
  model: ModelKey;
  customInstructions: string;
  history: HistoryItem[];
  contextTokens: number;
}): GroqMessage[] {
  const { model, customInstructions, history, contextTokens } = options;
  const system: GroqMessage = {
    role: "system",
    content: buildSystemPrompt(model, customInstructions),
  };

  let lastFileIndex = -1;
  history.forEach((item, index) => {
    if (item.attachments?.length) lastFileIndex = index;
  });

  const picked: GroqMessage[] = [];
  let used = 0;
  const lastReplyIndex = history.map((item) => item.role).lastIndexOf("assistant");

  for (let i = history.length - 1; i >= 0; i--) {
    const item = history[i]!;
    const isNewest = i === history.length - 1;
    let content = renderContent(item, i === lastFileIndex);
    if (item.role === "assistant" && i !== lastReplyIndex && content.length > OLD_REPLY_CHARS) {
      content = `${content.slice(0, OLD_REPLY_CHARS)}\n[dipotong]`;
    }
    const cost = estimateTokens(content);
    if (!isNewest && (used + cost > contextTokens || picked.length >= MAX_HISTORY_MESSAGES)) break;
    used += cost;
    picked.push({ role: item.role, content });
  }

  picked.reverse();
  // Riwayat harus diawali pesan pengguna.
  while (picked.length > 1 && picked[0]!.role === "assistant") picked.shift();
  return [system, ...picked];
}

/** Judul percakapan dibuat lokal supaya tidak memakai kuota AI. */
export function titleFrom(content: string, attachments: Attachment[] = []): string {
  const source = content.replace(/[`*_#>]/g, "").replace(/\s+/g, " ").trim();
  const text = source || attachments[0]?.name || "Percakapan baru";
  if (text.length <= 48) return text;
  const cut = text.slice(0, 48);
  const space = cut.lastIndexOf(" ");
  return `${(space > 24 ? cut.slice(0, space) : cut).trim()}…`;
}
