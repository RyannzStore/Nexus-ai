import assert from "node:assert/strict";
import { test } from "node:test";
import { hashPassword, verifyPassword } from "../src/lib/auth/password";
import { isAllowedAttachment } from "../src/lib/limits";
import { isSameOrigin } from "../src/lib/origin";
import { safeRedirect } from "../src/lib/safe-redirect";
import { chatRequestSchema, registerSchema, renameSchema } from "../src/lib/validation";

test("password di-hash dengan salt dan diverifikasi", async () => {
  const a = await hashPassword("rahasia-123");
  const b = await hashPassword("rahasia-123");
  assert.notEqual(a, b);
  assert.ok(await verifyPassword("rahasia-123", a));
  assert.ok(!(await verifyPassword("salah", a)));
  assert.ok(!(await verifyPassword("rahasia-123", "rusak")));
});

test("open redirect ditolak", () => {
  assert.equal(safeRedirect("/chat/abc"), "/chat/abc");
  for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "/\tevil", null]) {
    assert.equal(safeRedirect(bad), "/chat");
  }
});

test("cek origin", () => {
  const make = (headers: Record<string, string>) => new Request("http://x/api", { method: "POST", headers });
  assert.ok(isSameOrigin(make({ origin: "https://app.test", host: "app.test" })));
  assert.ok(!isSameOrigin(make({ origin: "https://evil.test", host: "app.test" })));
  assert.ok(!isSameOrigin(make({ host: "app.test" })));
});

test("validasi request chat", () => {
  const send = (message: unknown, extra: object = {}) =>
    chatRequestSchema.safeParse({ action: "send", conversationId: null, model: "nova", message, ...extra }).success;
  assert.ok(send({ content: "halo" }));
  assert.ok(send({ content: "", attachments: [{ name: "a.ts", content: "x" }] }));
  assert.ok(!send({ content: "   " }));
  assert.ok(!send({ content: "x".repeat(8001) }));
  assert.ok(!send({ content: "x" }, { model: "gpt-9" }));
  assert.ok(!send({ content: "x", attachments: [{ name: "a.exe", content: "x" }] }));
  assert.ok(!send({ content: "x", attachments: [{ name: "../a.txt", content: "x" }] }));
  assert.ok(!send({ content: "x", attachments: [1, 2].map((i) => ({ name: `${i}.txt`, content: "x".repeat(5000) })) }));
  assert.ok(!chatRequestSchema.safeParse({ action: "regenerate", conversationId: null, model: "nova" }).success);
  assert.ok(isAllowedAttachment("A.JSON") && !isAllowedAttachment("tanpa-ekstensi"));
});

test("validasi akun dan judul", () => {
  const parsed = registerSchema.parse({ name: " Ran ", email: " A@Mail.COM ", password: "12345678" });
  assert.equal(parsed.email, "a@mail.com");
  assert.equal(parsed.name, "Ran");
  assert.ok(!registerSchema.safeParse({ name: "Ran", email: "a", password: "12345678" }).success);
  assert.ok(!registerSchema.safeParse({ name: "Ran", email: "a@b.co", password: "123" }).success);
  assert.ok(!renameSchema.safeParse({ title: " " }).success);
});
