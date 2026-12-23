import type { SupabaseClient } from "@supabase/supabase-js";

type Row = Record<string, unknown>;

const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T/;

/** Stable, representation-independent form used only for equality checks. */
export function normalizeForCompare(value: unknown): string {
  if (value == null) return "null";
  if (typeof value === "string" && ISO_TIMESTAMP.test(value)) {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? JSON.stringify(value) : `t:${ms}`;
  }
  if (Array.isArray(value)) {
    return `[${value.map(normalizeForCompare).join(",")}]`;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Row).sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0,
    );
    return `{${entries
      .map(([key, item]) => `${key}:${normalizeForCompare(item)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

/** True when every field of `next` already matches the stored row. */
export function rowUnchanged(next: Row, stored: Row | undefined): boolean {
  if (!stored) return false;
  return Object.keys(next).every(
    (key) => normalizeForCompare(next[key]) === normalizeForCompare(stored[key]),
  );
}

export type WriteChangedOptions = {
  table: string;
  /** Unique-index columns, comma separated (same value as Supabase onConflict). */
  onConflict: string;
  /** Column used to narrow the lookup of stored rows (must be in onConflict). */
  lookupColumn: string;
  ownerId: string;
  provider: string;
};

/**
 * Upserts only rows that differ from what is already stored. Frequent syncs
 * therefore cause no writes (no WAL, no dead tuples, no updated_at churn)
 * when Garmin data has not changed. A failed lookup falls back to writing
 * everything, so skipping is purely an optimization and never loses data.
 */
export async function writeChangedRows(
  supabase: SupabaseClient,
  rows: Row[],
  options: WriteChangedOptions,
): Promise<{ written: number; unchanged: number }> {
  if (rows.length === 0) return { written: 0, unchanged: 0 };

  const keyColumns = options.onConflict.split(",").map((c) => c.trim());
  const keyOf = (row: Row) => keyColumns.map((c) => String(row[c])).join("|");

  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const lookupValues = [...new Set(rows.map((row) => String(row[options.lookupColumn])))];

  let toWrite = rows;
  const { data, error } = await supabase
    .from(options.table)
    .select(columns.join(","))
    .eq("owner_id", options.ownerId)
    .eq("provider", options.provider)
    .in(options.lookupColumn, lookupValues);

  if (!error && Array.isArray(data)) {
    const stored = new Map<string, Row>(
      (data as unknown as Row[]).map((row) => [keyOf(row), row]),
    );
    toWrite = rows.filter((row) => !rowUnchanged(row, stored.get(keyOf(row))));
  }

  if (toWrite.length > 0) {
    const { error: writeError } = await supabase
      .from(options.table)
      .upsert(toWrite, { onConflict: options.onConflict });
    if (writeError) throw new Error(`db_${options.table}`);
  }
  return { written: toWrite.length, unchanged: rows.length - toWrite.length };
}
