"use server";

import { AuthError } from "next-auth";
import { headers } from "next/headers";
import { signIn, signOut } from "@/auth";
import { hashPassword } from "../auth/password";
import { db } from "../db";
import { rateLimit } from "../rate-limit";
import { safeRedirect } from "../safe-redirect";
import { firstIssue, registerSchema } from "../validation";

export interface FormState {
  error?: string;
  success?: string;
  values?: { name?: string; email?: string };
}

const field = (data: FormData, name: string) => {
  const value = data.get(name);
  return typeof value === "string" ? value : "";
};

async function signInWith(email: string, password: string, redirectTo: string, values: FormState["values"]) {
  try {
    await signIn("credentials", { email, password, redirectTo });
  } catch (error) {
    if (error instanceof AuthError) {
      const code = (error as AuthError & { code?: string }).code;
      if (code === "rate_limited") {
        return { error: "Terlalu banyak percobaan. Coba lagi dalam 10 menit.", values };
      }
      if (error.type === "CredentialsSignin") return { error: "Email atau password salah.", values };
      return { error: "Login gagal. Periksa konfigurasi server.", values };
    }
    throw error; // redirect Next.js
  }
  return {};
}

export async function loginAction(_state: FormState, data: FormData): Promise<FormState> {
  const email = field(data, "email");
  return signInWith(email, field(data, "password"), safeRedirect(data.get("callbackUrl")), { email });
}

export async function registerAction(_state: FormState, data: FormData): Promise<FormState> {
  const values = { name: field(data, "name"), email: field(data, "email") };
  if (process.env.ALLOW_REGISTRATION === "false") {
    return { error: "Pendaftaran sedang ditutup oleh pemilik aplikasi.", values };
  }
  const parsed = registerSchema.safeParse({ ...values, password: field(data, "password") });
  if (!parsed.success) return { error: firstIssue(parsed.error), values };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limit = await rateLimit(`register:${ip}`, 5, 3600);
  if (!limit.allowed) return { error: "Terlalu banyak pendaftaran dari jaringan ini. Coba lagi nanti.", values };

  const { name, email, password } = parsed.data;
  const passwordHash = await hashPassword(password);
  try {
    await db.user.create({ data: { name, email, passwordHash } });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return { error: "Email ini sudah terdaftar. Silakan login.", values };
    }
    throw error;
  }
  return signInWith(email, password, safeRedirect(data.get("callbackUrl")), values);
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
