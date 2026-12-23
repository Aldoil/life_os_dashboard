import "server-only";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Fetches exactly one public web page that the owner pasted (recipe import).
 * Guards: http(s) only, ports 80/443, no credentials, every resolved address must be public
 * (SSRF), manual redirects (max 3, each re-validated), 8 s timeout, 2 MB cap, HTML only.
 * No cookies, no login, no crawling. Residual risk: DNS can change between lookup and connect.
 */

export type ImportErrorCode =
  | "invalid_url"
  | "blocked"
  | "timeout"
  | "fetch_failed"
  | "not_html"
  | "too_many_redirects";

export class ImportError extends Error {
  constructor(readonly code: ImportErrorCode) {
    super(code);
  }
}

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 8000;

function ipv4Public(ip: string): boolean {
  const [a = 0, b = 0, c = 0] = ip.split(".").map(Number);
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 192 && b === 0 && c === 0) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  return true;
}

/** True only for globally routable unicast addresses. */
export function isPublicAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return ipv4Public(ip);
  if (version !== 6) return false;
  const lower = ip.toLowerCase();
  const mapped = /^(?:::ffff:|::)(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
  if (mapped) return ipv4Public(mapped[1]!);
  if (lower === "::" || lower === "::1") return false;
  const first = parseInt(lower.split(":")[0] || "0", 16);
  if ((first & 0xfe00) === 0xfc00) return false; // fc00::/7 unique local
  if ((first & 0xffc0) === 0xfe80) return false; // fe80::/10 link local
  if ((first & 0xff00) === 0xff00) return false; // multicast
  if (/^::ffff:[0-9a-f]+:[0-9a-f]+$/.test(lower)) return false; // hex-form mapped: refuse
  return true;
}

export function parseImportUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ImportError("invalid_url");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new ImportError("invalid_url");
  if (url.username || url.password) throw new ImportError("invalid_url");
  if (url.port && url.port !== "80" && url.port !== "443") throw new ImportError("blocked");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal"))
    throw new ImportError("blocked");
  return url;
}

async function assertPublicHost(url: URL): Promise<void> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  let addresses: string[];
  try {
    addresses = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);
  } catch {
    throw new ImportError("fetch_failed");
  }
  if (addresses.length === 0 || !addresses.every(isPublicAddress)) throw new ImportError("blocked");
}

async function readCapped(response: Response): Promise<string> {
  const type = response.headers.get("content-type") ?? "";
  if (!/text\/html|application\/xhtml\+xml/i.test(type)) throw new ImportError("not_html");
  const charset = /charset=([\w-]+)/i.exec(type)?.[1] ?? "utf-8";
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
  }
  await reader.cancel().catch(() => undefined);
  const bytes = new Uint8Array(Math.min(size, MAX_BYTES));
  let offset = 0;
  for (const chunk of chunks) {
    const part = chunk.subarray(0, bytes.length - offset);
    bytes.set(part, offset);
    offset += part.length;
    if (offset >= bytes.length) break;
  }
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

export async function fetchPublicPage(rawUrl: string): Promise<{ html: string; finalUrl: string }> {
  let url = parseImportUrl(rawUrl);
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    await assertPublicHost(url);
    let response: Response;
    try {
      response = await fetch(url, {
        redirect: "manual",
        signal,
        cache: "no-store",
        headers: {
          "User-Agent": "LifeOS-RecipeImport/1.0 (single page requested by the owner)",
          Accept: "text/html,application/xhtml+xml",
        },
      });
    } catch (error) {
      throw new ImportError(error instanceof Error && error.name === "TimeoutError" ? "timeout" : "fetch_failed");
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.body?.cancel().catch(() => undefined);
      if (!location) throw new ImportError("fetch_failed");
      try {
        url = parseImportUrl(new URL(location, url).toString());
      } catch (error) {
        throw error instanceof ImportError ? error : new ImportError("invalid_url");
      }
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      throw new ImportError("fetch_failed");
    }
    try {
      return { html: await readCapped(response), finalUrl: url.toString() };
    } catch (error) {
      if (error instanceof ImportError) throw error;
      throw new ImportError(error instanceof Error && error.name === "TimeoutError" ? "timeout" : "fetch_failed");
    }
  }
  throw new ImportError("too_many_redirects");
}
