/**
 * SATU-SATUNYA tempat mendefinisikan preset model.
 * ID model Groq diambil dari environment variable (lihat config.ts),
 * jadi ganti model cukup ubah .env tanpa menyentuh kode.
 * File ini aman diimpor di client: tidak berisi secret.
 */
export const MODEL_IDS = ["nova", "core", "zenith"] as const;
export type ModelKey = (typeof MODEL_IDS)[number];

export type ReasoningEffort = "low" | "medium" | "high";

export interface ModelPreset {
  key: ModelKey;
  name: string;
  tagline: string;
  description: string;
  thinkingLabel: string;
  /** Dua warna orb (hex) */
  colors: [string, string];
  /** Kecepatan gerak orb */
  tempo: number;
  modelEnv: string;
  maxOutputEnv: string;
  defaultMaxOutput: number;
  reasoningEffort: ReasoningEffort;
  systemHint: string;
}

export const MODEL_PRESETS: Record<ModelKey, ModelPreset> = {
  nova: {
    key: "nova",
    name: "Nexus Nova",
    tagline: "Asisten harian",
    description: "Seimbang untuk tanya jawab, menulis, dan ngoding. Pilihan bawaan.",
    thinkingLabel: "Nova sedang menyusun jawaban",
    colors: ["#8b6cff", "#4cc9ff"],
    tempo: 1,
    modelEnv: "GROQ_MODEL_NOVA",
    maxOutputEnv: "GROQ_MAX_OUTPUT_NOVA",
    defaultMaxOutput: 2048,
    reasoningEffort: "low",
    systemHint: "Jawab jelas dan proporsional.",
  },
  core: {
    key: "core",
    name: "Nexus Core",
    tagline: "Ringan dan hemat",
    description: "Jawaban singkat dengan pemakaian kuota paling kecil.",
    thinkingLabel: "Core sedang merespons",
    colors: ["#5eead4", "#6d8cff"],
    tempo: 1.5,
    modelEnv: "GROQ_MODEL_CORE",
    maxOutputEnv: "GROQ_MAX_OUTPUT_CORE",
    defaultMaxOutput: 1024,
    reasoningEffort: "low",
    systemHint: "Jawab sesingkat mungkin, langsung ke inti.",
  },
  zenith: {
    key: "zenith",
    name: "Nexus Zenith",
    tagline: "Penalaran mendalam",
    description: "Untuk analisis, logika, dan debugging rumit. Paling boros kuota.",
    thinkingLabel: "Zenith sedang bernalar",
    colors: ["#e879f9", "#5b4bff"],
    tempo: 0.65,
    modelEnv: "GROQ_MODEL_ZENITH",
    maxOutputEnv: "GROQ_MAX_OUTPUT_ZENITH",
    defaultMaxOutput: 3072,
    reasoningEffort: "high",
    systemHint: "Pikirkan teliti, periksa asumsi, lalu jelaskan hasilnya terstruktur.",
  },
};

export const DEFAULT_MODEL: ModelKey = "nova";

export function isModelKey(value: unknown): value is ModelKey {
  return typeof value === "string" && (MODEL_IDS as readonly string[]).includes(value);
}

export function toModelKey(value: unknown): ModelKey {
  return isModelKey(value) ? value : DEFAULT_MODEL;
}
