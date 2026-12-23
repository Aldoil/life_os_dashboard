import "server-only";

/**
 * Garmin Connect Personal API client (server-only).
 *
 * Verified against the official OpenAPI spec and an owner capability test
 * (docs/G0_DISCOVERY.md §1a): the personal API key is exchanged for a
 * plain-text JWT valid ≤ 24h (no refresh token), used as a Bearer token.
 * Read-only: only GET endpoints are ever called.
 *
 * Safety: the key and token are never logged; errors carry only a code and
 * HTTP status. Requests are throttled and retried with bounded backoff.
 */

export const GARMIN_BASE_URL = "https://personal.connectapi.garmin.com";
const TOKEN_PATH =
  "/personalapitoken-service/personal-api/personal-api-key/token";

const REQUEST_TIMEOUT_MS = 20_000;
const MIN_INTERVAL_MS = 400;
const MAX_ATTEMPTS = 3;
const MAX_BACKOFF_MS = 8_000;

export type GarminErrorCode =
  | "not_configured"
  | "auth_failed"
  | "rate_limited"
  | "budget_exceeded"
  | "upstream_error"
  | "bad_request"
  | "network";

export class GarminError extends Error {
  constructor(
    readonly code: GarminErrorCode,
    readonly status: number | null = null,
  ) {
    super(`garmin:${code}${status ? `:${status}` : ""}`);
    this.name = "GarminError";
  }
}

type FetchLike = typeof fetch;

export type GarminClientOptions = {
  apiKey: string | undefined;
  fetchImpl?: FetchLike;
  sleep?: (ms: number) => Promise<void>;
  /** Hard cap on upstream requests per client instance (scheduled runs). */
  maxRequests?: number;
};

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export function backoffDelayMs(attempt: number, retryAfterHeader: string | null) {
  const retryAfter = Number(retryAfterHeader);
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_BACKOFF_MS);
  }
  return Math.min(500 * 2 ** attempt, MAX_BACKOFF_MS);
}

export class GarminClient {
  private token: string | null = null;
  private lastRequestAt = 0;
  private requestCount = 0;
  private readonly fetchImpl: FetchLike;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(private readonly options: GarminClientOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.sleep = options.sleep ?? defaultSleep;
  }

  private async throttle() {
    const wait = this.lastRequestAt + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await this.sleep(wait);
    this.lastRequestAt = Date.now();
  }

  private async request(
    url: string,
    init: RequestInit,
  ): Promise<Response> {
    let lastError: GarminError | null = null;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const cap = this.options.maxRequests;
      if (cap != null && this.requestCount >= cap) {
        throw new GarminError("budget_exceeded");
      }
      this.requestCount += 1;
      await this.throttle();
      try {
        const response = await this.fetchImpl(url, {
          ...init,
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (response.status === 429 || response.status >= 500) {
          lastError = new GarminError(
            response.status === 429 ? "rate_limited" : "upstream_error",
            response.status,
          );
          if (attempt < MAX_ATTEMPTS - 1) {
            await this.sleep(
              backoffDelayMs(attempt, response.headers.get("retry-after")),
            );
            continue;
          }
          throw lastError;
        }
        return response;
      } catch (error) {
        if (error instanceof GarminError) throw error;
        lastError = new GarminError("network");
        if (attempt < MAX_ATTEMPTS - 1) {
          await this.sleep(backoffDelayMs(attempt, null));
          continue;
        }
      }
    }
    throw lastError ?? new GarminError("network");
  }

  private async ensureToken(): Promise<string> {
    if (this.token) return this.token;
    if (!this.options.apiKey) throw new GarminError("not_configured");
    const response = await this.request(`${GARMIN_BASE_URL}${TOKEN_PATH}`, {
      method: "POST",
      headers: { Authorization: `ApiKey ${this.options.apiKey}` },
    });
    if (response.status === 401 || response.status === 403) {
      throw new GarminError("auth_failed", response.status);
    }
    if (!response.ok) throw new GarminError("upstream_error", response.status);
    // The endpoint returns the JWT as plain text; tolerate a JSON wrapper too.
    const text = (await response.text()).trim();
    let token = text;
    if (text.startsWith("{")) {
      try {
        const parsed = JSON.parse(text) as Record<string, unknown>;
        const value = parsed.access_token ?? parsed.accessToken ?? parsed.token;
        token = typeof value === "string" ? value : "";
      } catch {
        token = "";
      }
    }
    if (!token) throw new GarminError("auth_failed", response.status);
    this.token = token;
    return token;
  }

  /** GET JSON from an endpoint documented in the official spec. */
  async get(
    path: string,
    query: Record<string, string | number | boolean> = {},
  ): Promise<unknown> {
    const token = await this.ensureToken();
    const search = new URLSearchParams(
      Object.entries(query).map(([k, v]) => [k, String(v)]),
    ).toString();
    const response = await this.request(
      `${GARMIN_BASE_URL}${path}${search ? `?${search}` : ""}`,
      { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } },
    );
    if (response.status === 401 || response.status === 403) {
      throw new GarminError("auth_failed", response.status);
    }
    if (response.status === 400) throw new GarminError("bad_request", 400);
    if (!response.ok) throw new GarminError("upstream_error", response.status);
    try {
      return await response.json();
    } catch {
      throw new GarminError("upstream_error", response.status);
    }
  }
}
