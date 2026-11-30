"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, FileText, Paperclip, Square, X } from "lucide-react";
import { useEffect, useRef, type ChangeEvent, type KeyboardEvent } from "react";
import { ACCEPT, readAttachmentFiles } from "@/lib/chat/attachments";
import { LIMITS } from "@/lib/limits";
import type { Attachment } from "@/lib/types";
import { useToast } from "../ui/Toast";

export interface Draft {
  text: string;
  files: Attachment[];
}

interface Props {
  draft: Draft;
  onChange: (update: (draft: Draft) => Draft) => void;
  onSend: () => void;
  onStop: () => void;
  streaming: boolean;
  blocked: boolean;
  sendOnEnter: boolean;
}

export function Composer({ draft, onChange, onSend, onStop, streaming, blocked, sendOnEnter }: Props) {
  const area = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const notify = useToast();
  const ready = (draft.text.trim().length > 0 || draft.files.length > 0) && !blocked;

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [draft.text]);

  async function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(event.target.files ?? []);
    event.target.value = "";
    const { attachments, problems } = await readAttachmentFiles(chosen, draft.files);
    onChange((d) => ({ ...d, files: attachments }));
    if (problems.length) notify(problems.join(" "));
  }

  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const submit = event.ctrlKey || event.metaKey || (sendOnEnter && !touch && !event.shiftKey);
    if (!submit) return;
    event.preventDefault();
    if (ready && !streaming) onSend();
  }

  return (
    <form
      className="glass composer"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && !streaming) onSend();
      }}
    >
      {draft.files.length > 0 && (
        <ul className="chips">
          <AnimatePresence>
            {draft.files.map((file, index) => (
              <motion.li key={`${file.name}-${index}`} className="chip" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}>
                <FileText size={14} />
                <span>{file.name}</span>
                <button type="button" aria-label={`Hapus lampiran ${file.name}`} onClick={() => onChange((d) => ({ ...d, files: d.files.filter((_, i) => i !== index) }))}>
                  <X size={14} />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      <div className="composer-row">
        <input ref={picker} type="file" multiple hidden accept={ACCEPT} onChange={addFiles} />
        <button type="button" className="icon-btn !h-11 !w-11" aria-label="Lampirkan file (PDF, DOCX, teks, kode)" title="Lampirkan file (PDF, DOCX, teks, kode)" disabled={draft.files.length >= LIMITS.attachmentCount} onClick={() => picker.current?.click()}>
          <Paperclip size={19} />
        </button>
        <textarea
          ref={area}
          rows={1}
          aria-label="Tulis pesan"
          placeholder="Tulis pesan untuk Nexus"
          value={draft.text}
          maxLength={LIMITS.messageChars}
          onChange={(e) => {
            const text = e.target.value;
            onChange((d) => ({ ...d, text }));
          }}
          onKeyDown={keyDown}
        />
        <motion.button
          type={streaming ? "button" : "submit"}
          className={`btn send ${streaming ? "btn-glass" : "btn-primary"}`}
          aria-label={streaming ? "Hentikan jawaban" : "Kirim pesan"}
          disabled={!streaming && !ready}
          whileTap={{ scale: 0.88 }}
          onClick={
            streaming
              ? (event) => {
                  event.preventDefault();
                  onStop();
                }
              : undefined
          }
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={streaming ? "stop" : "send"} initial={{ opacity: 0, y: 10, rotate: -30 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.15 }}>
              {streaming ? <Square size={15} fill="currentColor" /> : <ArrowUp size={21} />}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </div>
    </form>
  );
}
