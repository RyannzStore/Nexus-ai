import { z } from "zod";
import { MODEL_IDS } from "./ai/catalog";
import { LIMITS, isAllowedAttachment } from "./limits";

const attachmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .refine((name) => !/[\\/\u0000-\u001f"]/.test(name), "Nama file tidak valid.")
    .refine(isAllowedAttachment, "Tipe file tidak didukung."),
  content: z
    .string()
    .min(1, "File kosong.")
    .max(LIMITS.attachmentTotalChars)
    .refine((text) => !text.includes("\u0000"), "File biner tidak didukung."),
});

const messageSchema = z
  .object({
    content: z.string().trim().max(LIMITS.messageChars, "Pesan terlalu panjang."),
    attachments: z.array(attachmentSchema).max(LIMITS.attachmentCount).default([]),
  })
  .refine((m) => m.content.length > 0 || m.attachments.length > 0, "Pesan masih kosong.")
  .refine(
    (m) => m.attachments.reduce((sum, a) => sum + a.content.length, 0) <= LIMITS.attachmentTotalChars,
    "Total isi lampiran terlalu besar.",
  );

const idSchema = z.string().regex(/^[a-zA-Z0-9_-]{8,64}$/, "ID tidak valid.");

export const chatRequestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("send"),
    conversationId: idSchema.nullable(),
    model: z.enum(MODEL_IDS),
    message: messageSchema,
  }),
  z.object({
    action: z.literal("regenerate"),
    conversationId: idSchema,
    model: z.enum(MODEL_IDS),
  }),
]);
export type ChatRequest = z.infer<typeof chatRequestSchema>;

export const renameSchema = z.object({
  title: z.string().trim().min(1, "Judul tidak boleh kosong.").max(LIMITS.titleChars),
});

const emailSchema = z.string().trim().toLowerCase().email("Format email tidak valid.").max(254);
const passwordSchema = z
  .string()
  .min(LIMITS.passwordMin, `Password minimal ${LIMITS.passwordMin} karakter.`)
  .max(LIMITS.passwordMax, "Password terlalu panjang.");
const nameSchema = z.string().trim().min(2, "Nama minimal 2 karakter.").max(LIMITS.nameChars);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(LIMITS.passwordMax),
});

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const settingsSchema = z.object({
  name: nameSchema,
  defaultModel: z.enum(MODEL_IDS),
  customInstructions: z.string().trim().max(LIMITS.instructionChars),
  sendOnEnter: z.boolean(),
  reduceMotion: z.boolean(),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, "Isi password saat ini.").max(LIMITS.passwordMax),
  newPassword: passwordSchema,
});

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Input tidak valid.";
}
