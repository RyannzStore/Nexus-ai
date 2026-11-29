import type { ApiErrorBody } from "../types";
import type { StreamEvent } from "./protocol";
import { readLines } from "../ai/sse";

export async function readError(response: Response): Promise<ApiErrorBody> {
  try {
    const body = (await response.json()) as ApiErrorBody;
    if (typeof body.error === "string") return body;
  } catch {
    // respons bukan JSON
  }
  return { error: `Request gagal (HTTP ${response.status}).` };
}

export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<StreamEvent> {
  for await (const line of readLines(body)) {
    if (line.trim()) yield JSON.parse(line) as StreamEvent;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function formatWait(seconds: number): string {
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)} j ${Math.ceil((seconds % 3600) / 60)} mnt`;
  if (seconds >= 60) return `${Math.floor(seconds / 60)} mnt ${seconds % 60} dtk`;
  return `${seconds} dtk`;
}
