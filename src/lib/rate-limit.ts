import "server-only";
import { db } from "./db";

export interface RateResult {
  allowed: boolean;
  retryAfter: number;
}

/**
 * Fixed window berbasis PostgreSQL (aman untuk serverless, tanpa layanan tambahan).
 * Kolom resetAt disimpan dalam UTC.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<RateResult> {
  const rows = await db.$queryRaw<{ count: number; retry: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt")
    VALUES (${key}, 1, (now() AT TIME ZONE 'utc') + make_interval(secs => ${windowSeconds}::int))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" <= (now() AT TIME ZONE 'utc')
                     THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" <= (now() AT TIME ZONE 'utc')
                       THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
    RETURNING "count",
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM ("resetAt" - (now() AT TIME ZONE 'utc')))))::int AS "retry"
  `;
  const row = rows[0]!;

  // Bersihkan entri kedaluwarsa sesekali supaya tabel tetap kecil.
  if (Math.random() < 0.01) {
    await db.$executeRaw`DELETE FROM "RateLimit" WHERE "resetAt" < (now() AT TIME ZONE 'utc') - interval '1 day'`;
  }
  return { allowed: row.count <= limit, retryAfter: row.retry };
}
