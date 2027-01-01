import "server-only";

import type { NextRequest } from "next/server";
import type { ZodType } from "zod";
import { apiError } from "@/lib/api/owner-request";

export const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/** Parses and validates a JSON body; returns a ready error response on failure. */
export async function readBody<T>(request: NextRequest, schema: ZodType<T>): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return { ok: false, response: apiError(400, "VALIDATION_ERROR", "errors.validation") };
  }
  const parsed = schema.safeParse(json);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, response: apiError(400, "VALIDATION_ERROR", "errors.validation") };
}

/** Maps a Postgres error to the API's standard responses. */
export function dbError(error: { code?: string }) {
  if (error.code === "23505") return apiError(409, "DUPLICATE", "planner.watchlist.duplicate");
  if (error.code === "23514" || error.code === "23503") return apiError(400, "VALIDATION_ERROR", "errors.validation");
  return apiError(503, "DATABASE_ERROR", "errors.database");
}
