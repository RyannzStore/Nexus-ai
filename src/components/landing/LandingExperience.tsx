"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DEFAULT_MODEL, MODEL_IDS, MODEL_PRESETS, type ModelKey } from "@/lib/ai/catalog";
import { dropStyle } from "../chat/ModelSelector";
import { NexusOrb } from "../orb/NexusOrb";
import { Brand } from "../ui/Brand";
import { GlassCard } from "../ui/GlassCard";

const FEATURES = [
  { span: "span-7", title: "Jawaban mengalir saat dibuat", text: "Teks muncul bertahap lengkap dengan Markdown dan kode berwarna. Hentikan kapan saja, salin, atau minta dibuat ulang." },
  { span: "span-5", title: "Riwayat yang tetap milikmu", text: "Percakapan tersimpan di akunmu. Cari, ganti nama, atau hapus permanen." },
  { span: "span-5", title: "Lampirkan teks dan kode", text: "Sertakan file kecil seperti .ts, .py, .md, atau .csv sebagai bahan pertanyaan." },
  { span: "span-7", title: "Hemat dari awal", text: "Hanya riwayat yang relevan yang dikirim ke model, jadi kuota gratis lebih awet. Saat batas tercapai, kamu diberi tahu dan tidak ada tagihan otomatis dari aplikasi ini." },
];

export function LandingExperience({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const [model, setModel] = useState<ModelKey>(DEFAULT_MODEL);
  const [prompt, setPrompt] = useState("");
  const preset = MODEL_PRESETS[model];

  function start(event: FormEvent) {
    event.preventDefault();
    try {
      if (prompt.trim()) sessionStorage.setItem("nexus:draft", prompt.trim());
      sessionStorage.setItem("nexus:model", model);
    } catch {}
    router.push(signedIn ? "/chat" : "/register");
  }

  return (
    <div className="landing">
      <header className="topbar">
        <Brand />
        <nav className="flex gap-2">
          {signedIn ? (
            <Link href="/chat" className="btn btn-glass">Buka chat</Link>
          ) : (
            <>
              <Link href="/login" className="btn btn-glass">Masuk</Link>
              <Link href="/register" className="btn btn-primary">Daftar</Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="hero">
          <div>
            <h1>Satu orb, tiga cara berpikir.</h1>
            <p className="hero-copy">
              Pilih Nova untuk keseharian, Core saat ingin cepat dan hemat, atau Zenith untuk masalah yang butuh penalaran.
            </p>
            <form className="glass hero-prompt" onSubmit={start}>
              <input aria-label="Pertanyaan pertamamu" placeholder="Tulis pertanyaan pertamamu" value={prompt} maxLength={2000} onChange={(e) => setPrompt(e.target.value)} />
              <button type="submit" className="btn btn-primary" aria-label="Mulai chat">
                <span>Mulai chat</span>
                <ArrowUp size={18} />
              </button>
            </form>
          </div>

          <div className="orb-side">
            <div className="orb-stage">
              <NexusOrb colors={preset.colors} tempo={preset.tempo} active={prompt.length > 0} />
              <div className="droplets" role="group" aria-label="Pilih model">
                {MODEL_IDS.map((key) => (
                  <button key={key} type="button" className="droplet" aria-pressed={key === model} onClick={() => setModel(key)}>
                    {key === model && <motion.span layoutId="droplet" className="droplet-bg" transition={{ type: "spring", stiffness: 360, damping: 30 }} />}
                    <span className="drop" style={dropStyle(key)} />
                    <span>{MODEL_PRESETS[key].name.replace("Nexus ", "")}</span>
                  </button>
                ))}
              </div>
              <AnimatePresence mode="wait">
                <motion.p key={model} className="model-caption" aria-live="polite" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                  {preset.description}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>
        </section>

        <section className="bento" aria-label="Fitur">
          {FEATURES.map((feature) => (
            <GlassCard key={feature.title} className={feature.span}>
              <h2>{feature.title}</h2>
              <p>{feature.text}</p>
            </GlassCard>
          ))}
        </section>
      </main>
      <footer className="foot">Nexus AI memakai model terbuka melalui Groq. Jawaban AI bisa keliru.</footer>
    </div>
  );
}
