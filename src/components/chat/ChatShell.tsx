"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Menu, SquarePen } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { ModelKey } from "@/lib/ai/catalog";
import { readError } from "@/lib/chat/client";
import type { ApiErrorBody, ConversationSummary, UserProfile } from "@/lib/types";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { Brand } from "../ui/Brand";
import { useToast } from "../ui/Toast";
import { ChatContext, type Quota } from "./ChatContext";
import { ModelSelector } from "./ModelSelector";
import { Sidebar } from "./Sidebar";

const COLLAPSE_KEY = "nexus:sidebar";

interface Props {
  user: UserProfile;
  initialConversations: ConversationSummary[];
  children: ReactNode;
}

export function ChatShell({ user, initialConversations, children }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const notify = useToast();
  const mobile = useMediaQuery("(max-width: 767px)");
  const [conversations, setConversations] = useState(initialConversations);
  const [model, setModel] = useState<ModelKey>(user.defaultModel);
  const [session, setSession] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [quota, setQuota] = useState<Quota | null>(null);

  useEffect(() => setConversations(initialConversations), [initialConversations]);

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(COLLAPSE_KEY);
    } catch {}
    setCollapsed(saved ? saved === "1" : window.innerWidth < 1024);
  }, []);

  useEffect(() => setDrawer(false), [pathname]);

  useEffect(() => {
    if (!drawer) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [drawer]);

  const toggleSidebar = () => {
    setCollapsed((value) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, value ? "0" : "1");
      } catch {}
      return !value;
    });
  };

  const newChat = useCallback(() => {
    setSession((n) => n + 1);
    setModel(user.defaultModel);
    setDrawer(false);
    router.push("/chat");
  }, [router, user.defaultModel]);

  const upsertConversation = useCallback((id: string, title: string, used: ModelKey) => {
    // URL diperbarui tanpa remount supaya streaming tidak terputus.
    if (window.location.pathname === "/chat") window.history.replaceState(null, "", `/chat/${id}`);
    setConversations((list) => [
      { id, title, model: used, updatedAt: new Date().toISOString() },
      ...list.filter((c) => c.id !== id),
    ]);
  }, []);

  const handleApiError = useCallback(
    (error: ApiErrorBody, used: ModelKey) => {
      if (error.code === "unauthorized") {
        window.location.assign("/api/session-reset");
      } else if (error.code === "quota_day" || error.code === "quota_minute") {
        setQuota({
          model: used,
          message: error.error,
          until: error.retryAfter ? Date.now() + error.retryAfter * 1000 : null,
        });
      } else {
        notify(error.error);
      }
    },
    [notify],
  );

  async function mutate(id: string, init: RequestInit): Promise<boolean> {
    try {
      const response = await fetch(`/api/conversations/${id}`, init);
      if (response.ok) return true;
      handleApiError(await readError(response), model);
    } catch {
      notify("Koneksi bermasalah. Perubahan belum tersimpan.");
    }
    return false;
  }

  async function renameConversation(id: string, title: string) {
    const ok = await mutate(id, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (ok) setConversations((list) => list.map((c) => (c.id === id ? { ...c, title } : c)));
    return ok;
  }

  async function deleteConversation(id: string) {
    const ok = await mutate(id, { method: "DELETE" });
    if (ok) {
      setConversations((list) => list.filter((c) => c.id !== id));
      if (window.location.pathname === `/chat/${id}`) newChat();
      notify("Percakapan dihapus.");
    }
    return ok;
  }

  return (
    <ChatContext.Provider
      value={{
        user,
        conversations,
        model,
        setModel,
        session,
        newChat,
        upsertConversation,
        renameConversation,
        deleteConversation,
        quota,
        dismissQuota: () => setQuota(null),
        handleApiError,
      }}
    >
      <div className="shell">
        {!mobile && (
          <motion.aside
            className="glass sidebar hidden md:flex"
            initial={false}
            animate={{ width: collapsed ? 72 : 288 }}
            transition={{ type: "spring", stiffness: 280, damping: 32 }}
            aria-label="Navigasi"
          >
            <Sidebar collapsed={collapsed} onToggle={toggleSidebar} />
          </motion.aside>
        )}

        <AnimatePresence>
          {mobile && drawer && (
            <>
              <motion.div key="scrim" className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
              <motion.div
                key="drawer"
                className="drawer"
                role="dialog"
                aria-label="Navigasi"
                initial={{ x: "-110%" }}
                animate={{ x: 0 }}
                exit={{ x: "-110%" }}
                transition={{ type: "spring", stiffness: 320, damping: 34 }}
              >
                <aside className="glass sidebar">
                  <Sidebar collapsed={false} onToggle={() => setDrawer(false)} drawer />
                </aside>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        <main className="glass stage" inert={mobile && drawer}>
          <header className="stage-head">
            <button type="button" className="icon-btn md:!hidden" aria-label="Buka menu" onClick={() => setDrawer(true)}>
              <Menu size={20} />
            </button>
            <Brand />
            <ModelSelector value={model} onChange={setModel} />
            <button type="button" className="icon-btn" aria-label="Percakapan baru" title="Percakapan baru" onClick={newChat}>
              <SquarePen size={19} />
            </button>
          </header>
          {children}
        </main>
      </div>
    </ChatContext.Provider>
  );
}
