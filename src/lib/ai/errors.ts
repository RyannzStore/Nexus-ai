export type AiErrorCode =
  | "quota_minute"
  | "quota_day"
  | "too_large"
  | "model_unavailable"
  | "not_configured"
  | "upstream";

export class AiError extends Error {
  constructor(
    public readonly code: AiErrorCode,
    message: string,
    public readonly status: number,
    public readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "AiError";
  }
}

/** "2m59.56s", "7.66s", "1h2m", "120ms" → detik */
export function parseDuration(value: string): number | undefined {
  let total = 0;
  let found = false;
  for (const match of value.matchAll(/(\d+(?:\.\d+)?)(ms|h|m|s)/g)) {
    found = true;
    const amount = Number(match[1]);
    const unit = match[2];
    total += unit === "h" ? amount * 3600 : unit === "m" ? amount * 60 : unit === "s" ? amount : amount / 1000;
  }
  return found ? Math.ceil(total) : undefined;
}

/**
 * Terjemahkan respons error Groq ke pesan yang aman ditampilkan.
 * Detail asli (ID organisasi, dll.) tidak pernah diteruskan ke browser.
 */
export function mapGroqError(status: number, body: string, retryAfterHeader: string | null): AiError {
  const lower = body.toLowerCase();

  if (status === 413 || lower.includes("request too large") || lower.includes("context_length")) {
    return new AiError(
      "too_large",
      "Permintaan terlalu besar untuk batas model. Persingkat pesan, kurangi lampiran, atau mulai percakapan baru.",
      413,
    );
  }

  if (status === 429 || status === 498) {
    const header = Number(retryAfterHeader);
    const fromText = lower.match(/try again in ([0-9hms.]+)/)?.[1];
    const retryAfter =
      Number.isFinite(header) && header > 0
        ? Math.ceil(header)
        : fromText
          ? parseDuration(fromText)
          : undefined;
    const daily = /per day|\(tpd\)|\(rpd\)/.test(lower);
    return new AiError(
      daily ? "quota_day" : "quota_minute",
      daily
        ? "Batas penggunaan harian AI gratis sudah habis. Coba lagi setelah kuota pulih. Tidak ada upgrade atau pembelian otomatis."
        : "Batas penggunaan AI sedang tercapai. Tunggu sebentar lalu coba lagi. Tidak ada upgrade atau pembelian otomatis.",
      429,
      retryAfter,
    );
  }

  if (status === 401 || status === 403) {
    return new AiError("not_configured", "Server AI menolak kunci API. Periksa GROQ_API_KEY.", 503);
  }

  if (status === 404 || lower.includes("model_not_found") || lower.includes("decommissioned")) {
    return new AiError(
      "model_unavailable",
      "Model ini tidak tersedia di Groq. Perbarui ID model di environment variable.",
      503,
    );
  }

  return new AiError("upstream", "Layanan AI sedang bermasalah. Coba lagi sebentar lagi.", 502);
}
