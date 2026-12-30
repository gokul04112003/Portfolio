import type { NextRequest } from "next/server";

/**
 * Placeholder write-access guard.
 *
 * Owner authentication was intentionally deferred for now.
 * Before exposing project CRUD/upload endpoints publicly on Vercel,
 * enforce a verified owner session or signed cookie check here and
 * return a 401/403 Response when unauthorized.
 */
export async function requireProjectWriteAccess(_req: NextRequest): Promise<Response | null> {
  void _req;
  return null;
}
