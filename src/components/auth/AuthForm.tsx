"use client";

import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { MODEL_PRESETS } from "@/lib/ai/catalog";
import { loginAction, registerAction, type FormState } from "@/lib/actions/auth";
import { LIMITS } from "@/lib/limits";
import { NexusOrb } from "../orb/NexusOrb";
import { Brand } from "../ui/Brand";

interface Props {
  mode: "login" | "register";
  callbackUrl?: string;
  closed?: boolean;
}

export function AuthForm({ mode, callbackUrl = "/chat", closed = false }: Props) {
  const register = mode === "register";
  const [state, action, pending] = useActionState<FormState, FormData>(register ? registerAction : loginAction, {});
  const [show, setShow] = useState(false);
  const [typing, setTyping] = useState(false);

  return (
    <main className="auth">
      <div className="glass auth-box">
        <aside className="auth-side">
          <NexusOrb colors={MODEL_PRESETS.nova.colors} active={typing || pending} />
          <p>{pending ? "Memeriksa akunmu" : "Percakapanmu tersimpan aman di akunmu."}</p>
        </aside>
        <form action={action} className="auth-form" onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}>
          <Link href="/"><Brand /></Link>
          <h1>{register ? "Buat akun" : "Masuk"}</h1>
          <input type="hidden" name="callbackUrl" value={callbackUrl} />
          {closed ? (
            <p className="notice notice-error">Pendaftaran sedang ditutup oleh pemilik aplikasi.</p>
          ) : (
            <>
              {register && (
                <label className="field">
                  Nama
                  <input className="input" name="name" autoComplete="name" required minLength={2} maxLength={LIMITS.nameChars} defaultValue={state.values?.name} />
                </label>
              )}
              <label className="field">
                Email
                <input className="input" type="email" name="email" autoComplete="email" required maxLength={254} defaultValue={state.values?.email} />
              </label>
              <div className="field">
                <label htmlFor="password">Password</label>
                <div className="relative">
                  <input id="password" className="input !pr-12" type={show ? "text" : "password"} name="password" autoComplete={register ? "new-password" : "current-password"} required minLength={register ? LIMITS.passwordMin : 1} maxLength={LIMITS.passwordMax} />
                  <button type="button" className="icon-btn !absolute right-1 top-1" aria-label={show ? "Sembunyikan password" : "Tampilkan password"} onClick={() => setShow((s) => !s)}>
                    {show ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                {register && <span className="text-xs">Minimal {LIMITS.passwordMin} karakter.</span>}
              </div>
              {state.error && <p className="notice notice-error" role="alert">{state.error}</p>}
              <button className="btn btn-primary" disabled={pending}>
                {pending ? "Memproses" : register ? "Buat akun" : "Masuk"}
              </button>
            </>
          )}
          <p className="text-sm text-mist">
            {register ? "Sudah punya akun? " : "Belum punya akun? "}
            <Link className="text-link" href={register ? "/login" : "/register"}>{register ? "Masuk" : "Daftar"}</Link>
          </p>
        </form>
      </div>
    </main>
  );
}
