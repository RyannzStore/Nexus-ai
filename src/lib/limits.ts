/** Batas input yang dipakai bersama client dan server. */
export const LIMITS = {
  messageChars: 50000,
  attachmentCount: 3,
  attachmentTotalChars: 100000,
  attachmentBytes: 10 * 1024 * 1024,
  titleChars: 80,
  nameChars: 60,
  instructionChars: 600,
  passwordMin: 8,
  passwordMax: 128,
  conversationList: 100,
  messagesPerConversation: 400,
} as const;

export const ATTACHMENT_EXTENSIONS = [
  "txt", "md", "csv", "json", "xml", "yaml", "yml", "toml", "log", "sql",
  "js", "jsx", "mjs", "ts", "tsx", "html", "css", "py", "java", "kt", "c", "h",
  "cpp", "cs", "go", "rs", "php", "rb", "sh", "dart", "swift", "prisma",
  "pdf", "docx",
] as const;

export function isAllowedAttachment(name: string): boolean {
  const dot = name.lastIndexOf(".");
  if (dot < 0) return false;
  const ext = name.slice(dot + 1).toLowerCase();
  return (ATTACHMENT_EXTENSIONS as readonly string[]).includes(ext);
}
