"use client";

import { motion } from "framer-motion";
import { ArrowDown } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { MODEL_PRESETS, isModelKey, type ModelKey } from "@/lib/ai/catalog";
import type { ChatMessage } from "@/lib/types";
import { useChat } from "@/hooks/useChat";
import { NexusOrb } from "../orb/NexusOrb";
import { useChatContext } from "./ChatContext";
import { Composer, type Draft } from "./Composer";
import { MessageItem } from "./MessageItem";
import { QuotaNotice } from "./QuotaNotice";

const SUGGESTIONS = [
  { label: "Jelaskan konsep", prompt: "Jelaskan dengan analogi sederhana: " },
  { label: "Bantu debug", prompt: "Bantu cari penyebab error ini:\n\n" },
  { label: "Susun rencana", prompt: "Buatkan rencana langkah demi langkah untuk: " },
  { label: "Perbaiki tulisan", prompt: "Perbaiki tulisan ini tanpa mengubah maksudnya:\n\n" },
];

interface Props {
  conversationId: string | null;
  initialMessages: ChatMessage[];
  conversationModel?: ModelKey;
}

export function ChatView({ conversationId, initialMessages, conversationModel }: Props) {
  const { user, model, setModel, upsertConversation, handleApiError, quota, dismissQuota } = useChatContext();
  const { messages, streaming, send, regenerate, stop } = useChat({
    conversationId,
    initialMessages,
    onConversation: upsertConversation,
    onApiError: handleApiError,
  });
  const [draft, setDraft] = useState<Draft>({ text: "", files: [] });
  const [atBottom, setAtBottom] = useState(true);
  const thread = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const initialCount = useRef(initialMessages.length);

  useEffect(() => {
    if (conversationModel) setModel(conversationModel);
  }, [conversationModel, setModel]);

  // Prompt yang ditulis di halaman depan sebelum login.
  useEffect(() => {
    if (conversationId) return;
    try {
      const text = sessionStorage.getItem("nexus:draft");
      const chosen = sessionStorage.getItem("nexus:model");
      if (text) setDraft({ text, files: [] });
      if (isModelKey(chosen)) setModel(chosen);
      sessionStorage.removeItem("nexus:draft");
      sessionStorage.removeItem("nexus:model");
    } catch {}
  }, [conversationId, setModel]);

  const scrollDown = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = thread.current;
    el?.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  useEffect(() => {
    if (stick.current && messages.length) scrollDown();
  }, [messages, scrollDown]);

  const blocked = Boolean(quota && quota.model === model && quota.until && quota.until > Date.now());

  function submit() {
    const sent = draft;
    setDraft({ text: "", files: [] });
    stick.current = true;
    dismissQuota();
    void send(model, sent.text.trim(), sent.files, () => {
      // Kembalikan input bila ditolak, tanpa menimpa ketikan baru.
      setDraft((current) => (current.text || current.files.length ? current : sent));
    });
  }

  const retry = useCallback(() => {
    stick.current = true;
    regenerate(model);
  }, [regenerate, model]);

  const last = messages.at(-1);

  return (
    <>
      <div
        ref={thread}
        className="thread"
        onScroll={(event) => {
          const el = event.currentTarget;
          const near = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
          stick.current = near;
          setAtBottom(near);
        }}
      >
        {messages.length === 0 ? (
          <motion.div className="empty column" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
            <div className="orb-wrap">
              <NexusOrb colors={MODEL_PRESETS[model].colors} tempo={MODEL_PRESETS[model].tempo} active={draft.text.length > 0} />
            </div>
            <h1>Mau mulai dari mana, {user.name.split(" ")[0]}?</h1>
            <p>{MODEL_PRESETS[model].description}</p>
            <div className="suggestions">
              {SUGGESTIONS.map((s, index) => (
                <motion.button key={s.label} type="button" className="btn btn-glass" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + index * 0.07 }} onClick={() => { setDraft((d) => ({ ...d, text: s.prompt })); document.querySelector<HTMLTextAreaElement>(".composer textarea")?.focus(); }}>
                  {s.label}
                </motion.button>
              ))}
            </div>
          </motion.div>
        ) : (
          <div className="messages column">
            {messages.map((message, index) => (
              <MessageItem
                key={index}
                message={message}
                delay={index < initialCount.current ? Math.max(0, index - (initialCount.current - 8)) * 0.06 : 0}
                pending={streaming && index === messages.length - 1}
                canRegenerate={!streaming && index === messages.length - 1}
                onRegenerate={retry}
              />
            ))}
            {!streaming && last?.role === "user" && (
              <div className="flex justify-center">
                <button type="button" className="btn btn-glass" onClick={retry}>Buat jawaban untuk pesan ini</button>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="dock column">
        {!atBottom && messages.length > 0 && (
          <button type="button" className="icon-btn jump" aria-label="Ke pesan terbaru" onClick={() => { stick.current = true; scrollDown("smooth"); }}>
            <ArrowDown size={18} />
          </button>
        )}
        {quota && <QuotaNotice quota={quota} onDismiss={dismissQuota} />}
        <Composer draft={draft} onChange={setDraft} onSend={submit} onStop={stop} streaming={streaming} blocked={blocked} sendOnEnter={user.sendOnEnter} />
        <p className="hint">Jawaban AI bisa keliru. Periksa informasi penting.</p>
      </div>
    </>
  );
}
