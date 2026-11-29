import type { ReasoningEffort } from "./catalog";
import type { GroqMessage } from "./context";
import { AiError, mapGroqError } from "./errors";

const DEFAULT_BASE_URL = "https://api.groq.com/openai/v1";

export interface GroqRequest {
  apiKey: string | undefined;
  modelId: string;
  messages: GroqMessage[];
  maxOutputTokens: number;
  reasoningEffort: ReasoningEffort;
  signal: AbortSignal;
  baseUrl?: string;
}

/**
 * Buka stream chat completion. Tidak ada retry otomatis agar kuota gratis
 * tidak terpakai dua kali.
 */
export async function openGroqStream(request: GroqRequest): Promise<ReadableStream<Uint8Array>> {
  if (!request.apiKey) {
    throw new AiError("not_configured", "GROQ_API_KEY belum diisi di server.", 503);
  }

  const body: Record<string, unknown> = {
    model: request.modelId,
    messages: request.messages,
    stream: true,
    max_completion_tokens: request.maxOutputTokens,
  };
  // Parameter reasoning hanya didukung sebagian model.
  if (request.modelId.startsWith("openai/gpt-oss")) {
    body.reasoning_effort = request.reasoningEffort;
    body.include_reasoning = false;
  }

  let response: Response;
  try {
    response = await fetch(`${request.baseUrl ?? DEFAULT_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${request.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: request.signal,
      cache: "no-store",
    });
  } catch (error) {
    if (request.signal.aborted) throw error;
    throw new AiError("upstream", "Tidak bisa menghubungi layanan AI. Coba lagi.", 502);
  }

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => "");
    console.error(`[groq] HTTP ${response.status}: ${text.slice(0, 300)}`);
    throw mapGroqError(response.status, text, response.headers.get("retry-after"));
  }
  return response.body;
}
