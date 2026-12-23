import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const lookup = vi.fn();
vi.mock("node:dns/promises", () => ({ lookup: (...args: unknown[]) => lookup(...args) }));

import { fetchPublicPage, ImportError } from "@/lib/recipe-import/safe-fetch";

const html = (body: string, type = "text/html; charset=utf-8") =>
  new Response(body, { status: 200, headers: { "content-type": type } });

afterEach(() => {
  vi.unstubAllGlobals();
  lookup.mockReset();
});

async function code(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error instanceof ImportError ? error.code : "other";
  }
  return "none";
}

describe("fetchPublicPage", () => {
  it("fetches a public page", async () => {
    lookup.mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(html("<p>hi</p>")));
    await expect(fetchPublicPage("https://example.com/r")).resolves.toMatchObject({ html: "<p>hi</p>" });
  });

  it("blocks hosts resolving to private addresses without fetching", async () => {
    lookup.mockResolvedValue([{ address: "10.0.0.5", family: 4 }]);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await code(fetchPublicPage("https://internal.example.com/"))).toBe("blocked");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("blocks literal private IPs and re-validates redirects", async () => {
    expect(await code(fetchPublicPage("http://169.254.169.254/latest/meta-data"))).toBe("blocked");
    lookup.mockResolvedValueOnce([{ address: "93.184.216.34", family: 4 }]);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: "http://127.0.0.1/admin" } }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await code(fetchPublicPage("https://example.com/r"))).toBe("blocked");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("limits redirects and rejects non-HTML", async () => {
    lookup.mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => new Response(null, { status: 301, headers: { location: "https://example.com/next" } })));
    expect(await code(fetchPublicPage("https://example.com/r"))).toBe("too_many_redirects");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(html("{}", "application/json")));
    expect(await code(fetchPublicPage("https://example.com/r"))).toBe("not_html");
  });

  it("maps upstream errors to fetch_failed", async () => {
    lookup.mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("x", { status: 500 })));
    expect(await code(fetchPublicPage("https://example.com/r"))).toBe("fetch_failed");
  });
});
