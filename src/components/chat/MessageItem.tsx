"use client";

import { motion } from "framer-motion";
import { Check, Copy, FileText, RefreshCw } from "lucide-react";
import { memo, useState } from "react";
import { MODEL_PRESETS, toModelKey } from "@/lib/ai/catalog";
import { copyText } from "@/lib/chat/client";
import type { ChatMessage, ReplyStatus } from "@/lib/types";
import { useToast } from "../ui/Toast";
import { Markdown } from "./Markdown";
import { dropStyle } from "./ModelSelector";
import { TypingIndicator } from "./TypingIndicator";

const NOTES: Partial<Record<ReplyStatus, string>> = {
  stopped: "Jawaban dihentikan.",
  truncated: "Jawaban terpotong karena batas panjang atau waktu. Minta “lanjutkan” bila perlu.",
  error: "Jawaban tidak lengkap karena gangguan. Coba buat ulang.",
};

interface Props {
  message: ChatMessage;
  delay: number;
  pending: boolean;
  canRegenerate: boolean;
  onRegenerate: () => void;
}

export const MessageItem = memo(function MessageItem({ message, delay, pending, canRegenerate, onRegenerate }: Props) {
  const [copied, setCopied] = useState(false);
  const notify = useToast();
  const motionProps = {
    initial: { opacity: 0, y: 16, scale: 0.985 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: { delay, duration: 0.4 },
  };

  if (message.role === "user") {
    return (
      <motion.article className="row-user" aria-label="Pesanmu" {...motionProps}>
        {message.attachments.map((file, index) => (
          <span className="chip" key={`${file.name}-${index}`}>
            <FileText size={14} /> <span>{file.name}</span>
          </span>
        ))}
        {message.content && <div className="bubble-user">{message.content}</div>}
      </motion.article>
    );
  }

  const model = toModelKey(message.model);
  async function copy() {
    if (await copyText(message.content)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } else notify("Gagal menyalin ke clipboard.");
  }

  return (
    <motion.article className="reply" aria-label={`Jawaban ${MODEL_PRESETS[model].name}`} aria-busy={pending} {...motionProps}>
      <span className="drop" style={dropStyle(model)} aria-hidden="true" />
      <div>
        <p className="reply-name">{MODEL_PRESETS[model].name}</p>
        {message.content ? <Markdown text={message.content} /> : pending && <TypingIndicator model={model} />}
        {!pending && NOTES[message.status] && <p className="status-note">{NOTES[message.status]}</p>}
        {!pending && (
          <div className="reply-actions">
            <button type="button" className="icon-btn" onClick={copy} aria-label="Salin jawaban" title="Salin">
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
            {canRegenerate && (
              <button type="button" className="icon-btn" onClick={onRegenerate} aria-label="Buat ulang jawaban" title="Buat ulang">
                <RefreshCw size={16} />
              </button>
            )}
          </div>
        )}
      </div>
    </motion.article>
  );
});
