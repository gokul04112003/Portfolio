import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let cachedSql: NeonQueryFunction<false, false> | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

/**
 * Lazily initializes the Neon serverless SQL client so `next build`
 * never throws when DATABASE_URL is absent at build time.
 */
export function getSql(): NeonQueryFunction<false, false> {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is not configured. Connect Neon Postgres to persist projects.");
  }
  if (!cachedSql) {
    cachedSql = neon(url);
  }
  return cachedSql;
}
