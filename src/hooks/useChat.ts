"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ModelKey } from "@/lib/ai/catalog";
import { readError, readEvents } from "@/lib/chat/client";
import type { ApiErrorBody, Attachment, ChatMessage, ReplyStatus } from "@/lib/types";

interface Options {
  conversationId: string | null;
  initialMessages: ChatMessage[];
  onConversation: (id: string, title: string, model: ModelKey) => void;
  onApiError: (error: ApiErrorBody, model: ModelKey) => void;
}

type Body =
  | { action: "send"; conversationId: string | null; model: ModelKey; message: { content: string; attachments: Attachment[] } }
  | { action: "regenerate"; conversationId: string; model: ModelKey };

export function useChat({ conversationId, initialMessages, onConversation, onApiError }: Options) {
  const [messages, setMessages] = useState(initialMessages);
  const [streaming, setStreaming] = useState(false);
  const idRef = useRef(conversationId);
  const controller = useRef<AbortController | null>(null);
  const touched = useRef(false);

  useEffect(() => () => controller.current?.abort(), []);

  // Segarkan riwayat: cache navigasi (tombol back) bisa menyimpan data lama.
  useEffect(() => {
    if (!conversationId) return;
    const abort = new AbortController();
    fetch(`/api/conversations/${conversationId}`, { signal: abort.signal, cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ messages: ChatMessage[] }>) : null))
      .then((data) => {
        if (data && !touched.current) setMessages(data.messages);
      })
      .catch(() => {});
    return () => abort.abort();
  }, [conversationId]);

  const run = useCallback(
    async (body: Body, onRejected: () => void) => {
      if (controller.current) return;
      const abort = new AbortController();
      controller.current = abort;
      touched.current = true;
      setStreaming(true);

      const stamp = crypto.randomUUID();
      let userId = `local-user-${stamp}`;
      let replyId = `local-reply-${stamp}`;
      let accepted = false;
      let text = "";
      let frame = 0;
      let snapshot: ChatMessage[] = [];

      setMessages((list) => {
        snapshot = list;
        let next = list;
        if (body.action === "regenerate" && next.at(-1)?.role === "assistant") next = next.slice(0, -1);
        const added: ChatMessage[] = [];
        if (body.action === "send") {
          added.push({ id: userId, role: "user", ...body.message, model: null, status: "complete" });
        }
        added.push({ id: replyId, role: "assistant", content: "", attachments: [], model: body.model, status: "complete" });
        return [...next, ...added];
      });

      const patchReply = (patch: Partial<ChatMessage>) => {
        const id = replyId;
        setMessages((list) => list.map((m) => (m.id === id ? { ...m, ...patch } : m)));
      };
      const flush = () => {
        cancelAnimationFrame(frame);
        frame = 0;
        patchReply({ content: text });
      };
      /** Akhiri balasan. Balasan kosong dibuang. */
      const finish = (status: ReplyStatus) => {
        flush();
        if (text) patchReply({ status });
        else {
          const id = replyId;
          setMessages((list) => list.filter((m) => m.id !== id));
        }
      };
      const reject = () => {
        setMessages(snapshot);
        onRejected();
      };

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: abort.signal,
        });
        if (!response.ok || !response.body) {
          const error = await readError(response);
          reject();
          onApiError(error, body.model);
          return;
        }

        let ended = false;
        for await (const event of readEvents(response.body)) {
          if (event.type === "meta") {
            accepted = true;
            const oldUser = userId;
            const oldReply = replyId;
            userId = event.userMessageId ?? userId;
            replyId = event.assistantMessageId;
            const newUser = userId;
            const newReply = replyId;
            setMessages((list) =>
              list.map((m) => (m.id === oldUser ? { ...m, id: newUser } : m.id === oldReply ? { ...m, id: newReply } : m)),
            );
            idRef.current = event.conversationId;
            onConversation(event.conversationId, event.title, body.model);
          } else if (event.type === "delta") {
            text += event.text;
            if (!frame) frame = requestAnimationFrame(flush);
          } else if (event.type === "done") {
            ended = true;
            finish(event.status);
          } else {
            ended = true;
            if (!text && body.action === "regenerate") setMessages(snapshot);
            else finish("error");
            onApiError({ error: event.message }, body.model);
          }
        }
        if (!ended) {
          finish("error");
          onApiError({ error: "Koneksi terputus sebelum jawaban selesai." }, body.model);
        }
      } catch (error) {
        const stopped = abort.signal.aborted;
        if (!accepted) reject();
        else if (!text && body.action === "regenerate") setMessages(snapshot);
        else finish(stopped ? "stopped" : "error");
        if (!stopped) {
          console.error(error);
          onApiError({ error: "Koneksi bermasalah. Periksa internetmu lalu coba lagi." }, body.model);
        }
      } finally {
        cancelAnimationFrame(frame);
        controller.current = null;
        setStreaming(false);
      }
    },
    [onApiError, onConversation],
  );

  const send = useCallback(
    (model: ModelKey, content: string, attachments: Attachment[], onRejected: () => void) =>
      run({ action: "send", conversationId: idRef.current, model, message: { content, attachments } }, onRejected),
    [run],
  );

  const regenerate = useCallback(
    (model: ModelKey) => {
      if (idRef.current) void run({ action: "regenerate", conversationId: idRef.current, model }, () => {});
    },
    [run],
  );

  const stop = useCallback(() => controller.current?.abort(), []);

  return { messages, streaming, send, regenerate, stop };
}
