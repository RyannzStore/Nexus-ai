import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/AuthForm";
import { getCurrentUser } from "@/lib/auth/session";
import { safeRedirect } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  if (await getCurrentUser()) redirect("/chat");
  const { callbackUrl } = await searchParams;
  // Middleware Auth.js mengirim URL absolut; ambil path-nya saja.
  let target = callbackUrl;
  if (target && /^https?:\/\//.test(target)) {
    try {
      const url = new URL(target);
      target = url.pathname + url.search;
    } catch {
      target = undefined;
    }
  }
  return <AuthForm mode="login" callbackUrl={safeRedirect(target)} />;
}
