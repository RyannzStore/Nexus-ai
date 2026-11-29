"use client";

import { AnimatePresence, motion } from "framer-motion";
import { LogOut, PanelLeftClose, PanelLeftOpen, Pencil, Search, Settings, SquarePen, Trash2, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { logoutAction } from "@/lib/actions/auth";
import { LIMITS } from "@/lib/limits";
import type { ConversationSummary } from "@/lib/types";
import { Brand } from "../ui/Brand";
import { Modal } from "../ui/Modal";
import { useChatContext } from "./ChatContext";

interface Props {
  collapsed: boolean;
  onToggle: () => void;
  drawer?: boolean;
}

function groupByDate(list: ConversationSummary[]) {
  const today = new Date().setHours(0, 0, 0, 0);
  const week = today - 6 * 86_400_000;
  const groups = [
    { label: "Hari ini", items: [] as ConversationSummary[] },
    { label: "7 hari terakhir", items: [] as ConversationSummary[] },
    { label: "Lebih lama", items: [] as ConversationSummary[] },
  ];
  for (const item of list) {
    const time = new Date(item.updatedAt).getTime();
    groups[time >= today ? 0 : time >= week ? 1 : 2]!.items.push(item);
  }
  return groups.filter((g) => g.items.length);
}

export function Sidebar({ collapsed, onToggle, drawer }: Props) {
  const { user, conversations, newChat } = useChatContext();
  const [query, setQuery] = useState("");
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return groupByDate(needle ? conversations.filter((c) => c.title.toLowerCase().includes(needle)) : conversations);
  }, [conversations, query]);

  const initial = user.name.trim().charAt(0).toUpperCase() || "N";
  const logout = (
    <form action={logoutAction}>
      <button className="icon-btn" aria-label="Keluar" title="Keluar">
        <LogOut size={18} />
      </button>
    </form>
  );

  if (collapsed) {
    return (
      <div className="rail flex h-full flex-col">
        <button type="button" className="icon-btn" aria-label="Lebarkan sidebar" aria-expanded={false} onClick={onToggle}>
          <PanelLeftOpen size={19} />
        </button>
        <button type="button" className="btn btn-primary send" aria-label="Percakapan baru" title="Percakapan baru" onClick={newChat}>
          <SquarePen size={18} />
        </button>
        <div className="flex-1" />
        <Link href="/settings" className="icon-btn" aria-label="Pengaturan" title="Pengaturan">
          <Settings size={18} />
        </Link>
        {logout}
        <span className="avatar" title={user.name}>{initial}</span>
      </div>
    );
  }

  return (
    <motion.div className="flex h-full min-w-[250px] flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="side-head">
        <Link href="/" aria-label="Beranda Nexus AI">
          <Brand />
        </Link>
        <button type="button" className="icon-btn" aria-label={drawer ? "Tutup menu" : "Ciutkan sidebar"} aria-expanded onClick={onToggle}>
          {drawer ? <X size={19} /> : <PanelLeftClose size={19} />}
        </button>
      </div>
      <button type="button" className="btn btn-primary" onClick={newChat}>
        <SquarePen size={17} /> Percakapan baru
      </button>
      <label className="relative mt-3 block">
        <span className="sr-only">Cari percakapan</span>
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
        <input className="input !min-h-10 !pl-9 !text-sm" placeholder="Cari percakapan" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>

      <nav className="side-scroll" aria-label="Riwayat chat">
        {mounted &&
          groups.map((group) => (
            <section key={group.label}>
              <p className="group-label">{group.label}</p>
              <ul>
                <AnimatePresence initial={false}>
                  {group.items.map((item) => (
                    <motion.li key={item.id} layout="position" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }}>
                      <ConversationItem item={item} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        {mounted && groups.length === 0 && (
          <p className="group-label">{query ? "Tidak ada judul yang cocok." : "Percakapanmu akan muncul di sini."}</p>
        )}
      </nav>

      <div className="profile">
        <span className="avatar" aria-hidden="true">{initial}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          <p className="truncate text-xs text-mist">{user.email}</p>
        </div>
        <Link href="/settings" className="icon-btn" aria-label="Pengaturan" title="Pengaturan">
          <Settings size={18} />
        </Link>
        {logout}
      </div>
    </motion.div>
  );
}

function ConversationItem({ item }: { item: ConversationSummary }) {
  const { renameConversation, deleteConversation } = useChatContext();
  const active = usePathname() === `/chat/${item.id}`;
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState(item.title);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  async function save(event: FormEvent) {
    event.preventDefault();
    const next = title.trim();
    if (!next || next === item.title) return setEditing(false);
    setBusy(true);
    if (await renameConversation(item.id, next)) setEditing(false);
    setBusy(false);
  }

  if (editing) {
    return (
      <form onSubmit={save} className="py-1">
        <input
          ref={input}
          className="input !min-h-10 !text-sm"
          aria-label="Judul percakapan. Enter untuk simpan, Escape untuk batal."
          value={title}
          maxLength={LIMITS.titleChars}
          disabled={busy}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setEditing(false);
            }
          }}
          onBlur={() => !busy && setEditing(false)}
        />
      </form>
    );
  }

  return (
    <div className="convo">
      {active && <motion.span layoutId="convo-active" className="convo-active" />}
      <Link href={`/chat/${item.id}`} onClick={(e) => active && e.preventDefault()} aria-current={active ? "page" : undefined} title={item.title}>
        {item.title}
      </Link>
      <div className="convo-actions">
        <button type="button" className="icon-btn" aria-label={`Ganti nama ${item.title}`} onClick={() => { setTitle(item.title); setEditing(true); }}>
          <Pencil size={14} />
        </button>
        <button type="button" className="icon-btn" aria-label={`Hapus ${item.title}`} onClick={() => setConfirming(true)}>
          <Trash2 size={14} />
        </button>
      </div>
      <Modal open={confirming} title="Hapus percakapan?" onClose={() => setConfirming(false)}>
        <p className="text-sm text-mist">“{item.title}” beserta semua pesannya akan dihapus permanen.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-glass" onClick={() => setConfirming(false)}>Batal</button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              if (await deleteConversation(item.id)) return;
              setBusy(false);
              setConfirming(false);
            }}
          >
            Hapus
          </button>
        </div>
      </Modal>
    </div>
  );
}
