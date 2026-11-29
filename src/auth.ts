import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "./auth.config";
import { hashPassword, verifyPassword } from "./lib/auth/password";
import { db } from "./lib/db";
import { rateLimit } from "./lib/rate-limit";
import { loginSchema } from "./lib/validation";

class TooManyAttempts extends CredentialsSignin {
  code = "rate_limited";
}

/** Hash pembanding agar waktu respons sama saat email tidak terdaftar. */
let decoyHash: Promise<string> | undefined;

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials, request) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
        const [byAccount, byIp] = await Promise.all([
          rateLimit(`login:${ip}:${email}`, 8, 600),
          rateLimit(`login-ip:${ip}`, 40, 600),
        ]);
        if (!byAccount.allowed || !byIp.allowed) throw new TooManyAttempts();

        const user = await db.user.findUnique({ where: { email } });
        decoyHash ??= hashPassword("nexus-decoy-password");
        const valid = await verifyPassword(password, user?.passwordHash ?? (await decoyHash));
        if (!user || !valid) return null;
        return { id: user.id, name: user.name, email: user.email, sessionVersion: user.sessionVersion };
      },
    }),
  ],
});
