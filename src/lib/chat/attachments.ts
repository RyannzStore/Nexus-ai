import { ATTACHMENT_EXTENSIONS, LIMITS, isAllowedAttachment } from "../limits";
import type { Attachment } from "../types";
import mammoth from "mammoth";
import * as pdfjs from "pdfjs-dist";

export const ACCEPT = ATTACHMENT_EXTENSIONS.map((ext) => `.${ext}`).join(",");

async function extractText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf")) {
    const buf = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: buf }).promise;
    let out = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      out += tc.items.map((it: any) => (it as any).str).join(" ") + "\n";
    }
    return out;
  }
  if (name.endsWith(".docx")) {
    const buf = await file.arrayBuffer();
    const res = await mammoth.extractRawText({ arrayBuffer: buf });
    return res.value;
  }
  return await file.text();
}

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
      problems.push(`${file.name}: format file tidak didukung.`);
      continue;
    }
    if (file.size > LIMITS.attachmentBytes) {
      problems.push(`${file.name}: file terlalu besar.`);
      continue;
    }
    try {
      const content = await extractText(file);
      const total = attachments.reduce((sum, a) => sum + a.content.length, 0);
      if (!content.trim() || content.includes("\u0000")) {
        problems.push(`${file.name}: file kosong atau tidak bisa dibaca.`);
      } else if (total + content.length > LIMITS.attachmentTotalChars) {
        problems.push(`${file.name}: melebihi batas ${LIMITS.attachmentTotalChars.toLocaleString("id-ID")} karakter.`);
      } else {
        attachments.push({ name: file.name, content });
      }
    } catch {
      problems.push(`${file.name}: gagal membaca file.`);
    }
  }
  return { attachments, problems };
}
