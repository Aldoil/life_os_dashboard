/** Text import for the word base: pasted text or the contents of .txt/.csv/.tsv/.md/.json files. */

export type ParsedWord = { term: string; translation: string; example: string | null };
export type SkippedLine = { line: number; text: string; reason: "format" | "empty" | "tooLong" | "duplicate" };
export type ParseResult = { rows: ParsedWord[]; skipped: SkippedLine[]; delimiter: string };

export const MAX_IMPORT_CHARS = 1_000_000;
export const MAX_IMPORT_ROWS = 2000;
const LIMITS = { term: 200, translation: 300, example: 500 } as const;

/** In preference order; ties on the number of matching lines go to the earlier one. Comma is last (it occurs inside translations). */
const DELIMITERS: { key: string; test: (line: string) => boolean }[] = [
  { key: "tab", test: (l) => l.includes("\t") },
  { key: "semicolon", test: (l) => l.includes(";") },
  { key: "pipe", test: (l) => l.includes("|") },
  { key: "dash", test: (l) => / [-–—] /.test(l) },
  { key: "equals", test: (l) => /\s=\s|=/.test(l) },
  { key: "colon", test: (l) => /:\s/.test(l) },
  { key: "comma", test: (l) => l.includes(",") },
];

const LIST_PREFIX = /^\s*(?:\d{1,4}[.)]\s+|[-*•·]\s+)/;

/** Splits one line with quotes support (CSV style) on a single-character delimiter. */
function splitQuoted(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell.trim() === "") {
      quoted = true;
      cell = "";
    } else if (ch === delimiter) {
      cells.push(cell);
      cell = "";
    } else cell += ch;
  }
  cells.push(cell);
  return cells.map((c) => c.trim());
}

function splitLine(line: string, key: string): string[] {
  switch (key) {
    case "tab":
      return splitQuoted(line, "\t");
    case "semicolon":
      return splitQuoted(line, ";");
    case "pipe":
      return splitQuoted(line, "|");
    case "comma":
      return splitQuoted(line, ",");
    case "dash": {
      const m = /^(.*?)\s[-–—]\s(.*)$/.exec(line);
      return m ? [m[1]!.trim(), m[2]!.trim()] : [line];
    }
    case "equals": {
      const i = line.indexOf("=");
      return i < 0 ? [line] : [line.slice(0, i).trim(), line.slice(i + 1).trim()];
    }
    default: {
      const m = /^(.*?):\s+(.*)$/.exec(line);
      return m ? [m[1]!.trim(), m[2]!.trim()] : [line];
    }
  }
}

const clean = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");

function fromJson(text: string): ParsedWord[] | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  const list = Array.isArray(data) ? data : data && typeof data === "object" && Array.isArray((data as { words?: unknown }).words) ? (data as { words: unknown[] }).words : null;
  if (!list) return null;
  const out: ParsedWord[] = [];
  for (const item of list) {
    if (Array.isArray(item)) {
      out.push({ term: clean(item[0]), translation: clean(item[1]), example: clean(item[2]) || null });
    } else if (item && typeof item === "object") {
      const o = item as Record<string, unknown>;
      out.push({
        term: clean(o.term ?? o.word ?? o.front),
        translation: clean(o.translation ?? o.meaning ?? o.back ?? o.definition),
        example: clean(o.example ?? o.sentence) || null,
      });
    }
  }
  return out;
}

export function parseVocabText(input: string): ParseResult {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const skipped: SkippedLine[] = [];
  const candidates: { line: number; text: string; cells: string[] }[] = [];
  let delimiter = "json";

  const trimmed = text.trim();
  const json = trimmed.startsWith("[") || trimmed.startsWith("{") ? fromJson(trimmed) : null;
  if (json) {
    json.forEach((row, i) => candidates.push({ line: i + 1, text: JSON.stringify(row), cells: [row.term, row.translation, row.example ?? ""] }));
  } else {
    const lines = text
      .split("\n")
      .map((raw, i) => ({ line: i + 1, text: raw.replace(LIST_PREFIX, "").trim() }))
      .filter((l) => l.text && !l.text.startsWith("#") && !l.text.startsWith("//"));
    const best = DELIMITERS.map((d) => ({ d, n: lines.filter((l) => d.test(l.text)).length })).reduce((a, b) => (b.n > a.n ? b : a));
    delimiter = best.n > 0 ? best.d.key : "none";
    for (const l of lines) candidates.push({ line: l.line, text: l.text, cells: best.n > 0 ? splitLine(l.text, best.d.key) : [l.text] });
  }

  const seen = new Set<string>();
  const rows: ParsedWord[] = [];
  for (const c of candidates) {
    const [term = "", translation = "", ...rest] = c.cells.map(clean);
    const example = rest.join(" ").trim() || null;
    if (!term || !translation) {
      skipped.push({ line: c.line, text: c.text.slice(0, 120), reason: term || translation ? "format" : "empty" });
      continue;
    }
    if (term.length > LIMITS.term || translation.length > LIMITS.translation || (example && example.length > LIMITS.example)) {
      skipped.push({ line: c.line, text: c.text.slice(0, 120), reason: "tooLong" });
      continue;
    }
    const key = `${term.toLowerCase()}|${translation.toLowerCase()}`;
    if (seen.has(key)) {
      skipped.push({ line: c.line, text: c.text.slice(0, 120), reason: "duplicate" });
      continue;
    }
    seen.add(key);
    rows.push({ term, translation, example });
  }
  return { rows, skipped, delimiter };
}
