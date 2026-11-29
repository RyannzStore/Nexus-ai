import { MODEL_PRESETS, type ModelKey } from "./catalog";

/** Dipakai bila GROQ_MODEL_DEFAULT tidak diisi. */
export const FALLBACK_MODEL_ID = "openai/gpt-oss-20b";

type Env = Record<string, string | undefined>;

export function intEnv(env: Env, name: string, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(env[name] ?? "", 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export interface ResolvedModel {
  modelId: string;
  maxOutputTokens: number;
  contextTokens: number;
}

export function resolveModel(key: ModelKey, env: Env = process.env): ResolvedModel {
  const preset = MODEL_PRESETS[key];
  const modelId =
    env[preset.modelEnv]?.trim() || env.GROQ_MODEL_DEFAULT?.trim() || FALLBACK_MODEL_ID;
  return {
    modelId,
    maxOutputTokens: intEnv(env, preset.maxOutputEnv, preset.defaultMaxOutput, 128, 32768),
    contextTokens: intEnv(env, "GROQ_CONTEXT_TOKENS", 3000, 500, 100000),
  };
}
