"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useActionState, useState, useTransition, type FormEvent } from "react";
import { MODEL_IDS, MODEL_PRESETS } from "@/lib/ai/catalog";
import type { FormState } from "@/lib/actions/auth";
import { changePasswordAction, deleteAccountAction, deleteAllConversationsAction, saveSettingsAction } from "@/lib/actions/settings";
import { LIMITS } from "@/lib/limits";
import type { UserProfile } from "@/lib/types";
import { dropStyle } from "../chat/ModelSelector";
import { useMotionPreference } from "../motion/MotionProvider";
import { Modal } from "../ui/Modal";
import { Switch } from "../ui/Switch";
import { useToast } from "../ui/Toast";

interface Usage {
  day: string;
  requests: number;
  promptTokens: number;
  completionTokens: number;
}

const Message = ({ state }: { state: FormState }) =>
  state.error ? (
    <p className="notice notice-error" role="alert">{state.error}</p>
  ) : state.success ? (
    <p className="notice notice-ok" role="status">{state.success}</p>
  ) : null;

export function SettingsView({ user, usage }: { user: UserProfile; usage: Usage[] }) {
  const [form, setForm] = useState({
    name: user.name,
    defaultModel: user.defaultModel,
    customInstructions: user.customInstructions,
    sendOnEnter: user.sendOnEnter,
    reduceMotion: user.reduceMotion,
  });
  const [saving, startSaving] = useTransition();
  const [clearing, startClearing] = useTransition();
  const [modal, setModal] = useState<"clear" | "account" | null>(null);
  const [passwordState, passwordAction, changing] = useActionState(changePasswordAction, {});
  const [accountState, accountAction, deleting] = useActionState(deleteAccountAction, {});
  const { setUserPreference } = useMotionPreference();
  const notify = useToast();
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  function save(event: FormEvent) {
    event.preventDefault();
    startSaving(async () => {
      const result = await saveSettingsAction(form);
      if (result.success) setUserPreference(form.reduceMotion);
      notify(result.error ?? result.success ?? "Selesai.");
    });
  }

  return (
    <main className="settings">
      <header className="flex items-center gap-3 py-2">
        <Link href="/chat" className="icon-btn" aria-label="Kembali ke chat">
          <ArrowLeft size={20} />
        </Link>
        <h1 className="text-3xl font-bold">Pengaturan</h1>
      </header>

      <section className="glass">
        <form className="panel" onSubmit={save}>
          <h2>Profil dan chat</h2>
          <label className="field">
            Nama
            <input className="input" required minLength={2} maxLength={LIMITS.nameChars} value={form.name} onChange={(e) => set("name", e.target.value)} />
          </label>
          <div className="field">
            <span id="model-label">Model bawaan untuk percakapan baru</span>
            <div className="model-grid" role="radiogroup" aria-labelledby="model-label">
              {MODEL_IDS.map((key) => (
                <button key={key} type="button" role="radio" aria-checked={form.defaultModel === key} className="model-choice" onClick={() => set("defaultModel", key)}>
                  <span className="drop" style={dropStyle(key)} />
                  <strong className="text-ink">{MODEL_PRESETS[key].name}</strong>
                  <small>{MODEL_PRESETS[key].tagline}</small>
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            Instruksi khusus untuk AI
            <textarea className="input" rows={3} maxLength={LIMITS.instructionChars} placeholder="Contoh: pakai bahasa santai dan beri contoh kode TypeScript." value={form.customInstructions} onChange={(e) => set("customInstructions", e.target.value)} />
            <span className="text-xs">{form.customInstructions.length}/{LIMITS.instructionChars}. Ikut dikirim di setiap pesan, jadi singkat lebih hemat.</span>
          </label>
          <Switch label="Kirim dengan Enter" description="Jika mati, kirim dengan Ctrl atau Cmd + Enter." checked={form.sendOnEnter} onChange={(v) => set("sendOnEnter", v)} />
          <Switch label="Kurangi animasi" description="Matikan gerak orb, partikel, dan transisi." checked={form.reduceMotion} onChange={(v) => set("reduceMotion", v)} />
          <button className="btn btn-primary justify-self-start" disabled={saving}>{saving ? "Menyimpan" : "Simpan pengaturan"}</button>
        </form>
      </section>

      <section className="glass panel">
        <h2>Pemakaian AI</h2>
        {usage.length ? (
          <table className="usage">
            <thead>
              <tr><th>Tanggal (UTC)</th><th>Pesan</th><th>Token masuk</th><th>Token keluar</th></tr>
            </thead>
            <tbody>
              {usage.map((row) => (
                <tr key={row.day}>
                  <td>{row.day}</td>
                  <td>{row.requests.toLocaleString("id-ID")}</td>
                  <td>{row.promptTokens.toLocaleString("id-ID")}</td>
                  <td>{row.completionTokens.toLocaleString("id-ID")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-mist">Belum ada pemakaian. Angka muncul setelah pesan pertamamu.</p>
        )}
        <p className="text-sm text-mist">Dicatat dari akunmu di aplikasi ini. Jawaban yang dihentikan bisa tidak tercatat tokennya. Sisa kuota resmi ada di konsol Groq.</p>
      </section>

      <section className="glass panel">
        <h2>Ganti password</h2>
        <p className="text-sm text-mist">Setelah diganti, semua perangkat keluar dan kamu perlu login lagi.</p>
        <form action={passwordAction} className="grid gap-4">
          <label className="field">
            Password saat ini
            <input className="input" type="password" name="currentPassword" autoComplete="current-password" required />
          </label>
          <label className="field">
            Password baru
            <input className="input" type="password" name="newPassword" autoComplete="new-password" required minLength={LIMITS.passwordMin} maxLength={LIMITS.passwordMax} />
          </label>
          <Message state={passwordState} />
          <button className="btn btn-glass justify-self-start" disabled={changing}>{changing ? "Mengganti" : "Ganti password"}</button>
        </form>
      </section>

      <section className="glass panel">
        <h2>Data</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-glass" onClick={() => setModal("clear")}>Hapus semua percakapan</button>
          <button type="button" className="btn btn-danger" onClick={() => setModal("account")}>Hapus akun</button>
        </div>
      </section>

      <Modal open={modal === "clear"} title="Hapus semua percakapan?" onClose={() => setModal(null)}>
        <p className="text-sm text-mist">Semua riwayat chat akan dihapus permanen.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-glass" onClick={() => setModal(null)}>Batal</button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={clearing}
            onClick={() =>
              startClearing(async () => {
                const result = await deleteAllConversationsAction();
                notify(result.error ?? result.success ?? "Selesai.");
                setModal(null);
              })
            }
          >
            Hapus semua
          </button>
        </div>
      </Modal>

      <Modal open={modal === "account"} title="Hapus akun?" onClose={() => setModal(null)}>
        <p className="text-sm text-mist">Akun dan seluruh datamu hilang permanen. Masukkan password untuk melanjutkan.</p>
        <form action={accountAction} className="grid gap-3">
          <input className="input" type="password" name="password" aria-label="Password" autoComplete="current-password" required />
          <Message state={accountState} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-glass" onClick={() => setModal(null)}>Batal</button>
            <button className="btn btn-danger" disabled={deleting}>Hapus akun</button>
          </div>
        </form>
      </Modal>
    </main>
  );
}
