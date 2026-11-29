import { ATTACHMENT_EXTENSIONS, LIMITS, isAllowedAttachment } from "../limits";
import type { Attachment } from "../types";

export const ACCEPT = ATTACHMENT_EXTENSIONS.map((ext) => `.${ext}`).join(",");

export async function readAttachmentFiles(
  files: File[],
  current: Attachment[],
): Promise<{ attachments: Attachment[]; problems: string[] }> {
  const attachments = [...current];
  const problems: string[] = [];
  for (const file of files) {
    if (attachments.length >= LIMITS.attachmentCount) {
      problems.push(`Maksimal ${LIMITS.attachmentCount} lampiran.`);
      break;
    }
    if (!isAllowedAttachment(file.name) || /["\\/]/.test(file.name) || file.name.length > 120) {
      problems.push(`${file.name}: hanya file teks dan kode yang didukung.`);
      continue;
    }
    if (file.size > LIMITS.attachmentBytes) {
      problems.push(`${file.name}: file terlalu besar.`);
      continue;
    }
    const content = await file.text();
    const total = attachments.reduce((sum, a) => sum + a.content.length, 0);
    if (!content || content.includes("\u0000")) {
      problems.push(`${file.name}: file kosong atau biner.`);
    } else if (total + content.length > LIMITS.attachmentTotalChars) {
      problems.push(
        `${file.name}: melebihi batas ${LIMITS.attachmentTotalChars.toLocaleString("id-ID")} karakter untuk menghemat kuota.`,
      );
    } else {
      attachments.push({ name: file.name, content });
    }
  }
  return { attachments, problems };
}
