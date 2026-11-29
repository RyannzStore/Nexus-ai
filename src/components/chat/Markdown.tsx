"use client";

import { Check, Copy } from "lucide-react";
import { isValidElement, memo, useRef, useState, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";
import { copyText } from "@/lib/chat/client";
import { useToast } from "../ui/Toast";

function CodeBlock({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  const notify = useToast();
  const className = isValidElement<{ className?: string }>(children) ? children.props.className : undefined;
  const language = className?.match(/language-([\w+#-]+)/)?.[1] ?? "teks";

  async function copy() {
    if (await copyText(ref.current?.textContent ?? "")) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } else notify("Gagal menyalin. Blok kode bisa disalin manual.");
  }

  return (
    <div className="code">
      <div className="code-head">
        <span>{language}</span>
        <button type="button" className="icon-btn" onClick={copy} aria-label="Salin kode">
          {copied ? <Check size={15} /> : <Copy size={15} />}
        </button>
      </div>
      <pre ref={ref} tabIndex={0}>{children}</pre>
    </div>
  );
}

const components: Components = {
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow">{children}</a>
  ),
  // Gambar tidak dimuat otomatis (cegah pelacakan dan kebocoran data lewat URL).
  img: ({ src, alt }) =>
    typeof src === "string" && src ? (
      <a href={src} target="_blank" rel="noopener noreferrer nofollow">{alt || "Buka gambar"}</a>
    ) : null,
  table: ({ children }) => (
    <div className="table-wrap"><table>{children}</table></div>
  ),
};

export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]} components={components}>
        {text}
      </ReactMarkdown>
    </div>
  );
});
