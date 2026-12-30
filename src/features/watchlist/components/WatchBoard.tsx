"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { alreadyListed, averageRating, countByStatus, filterItems, posterUrl, sortItems } from "../watchlist";
import { KIND_EMOJI, WATCH_KINDS, type TitleSuggestion, type WatchFilters, type WatchItem, type WatchKind } from "../types";

const INPUT = "w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm outline-none focus:border-accent";
const PILL = "rounded-full border border-white/10 px-3 py-1.5 text-xs transition-colors hover:bg-white/10";
const SEARCH_DELAY_MS = 350;

type SearchState = "idle" | "loading" | "ready" | "notConfigured" | "timeout" | "failed";

function Poster({ path, title, className }: { path: string | null; title: string; className: string }) {
  const src = posterUrl(path);
  // The cover is loaded straight from TMDB's CDN (not stored by us); no referrer is sent.
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={title} loading="lazy" referrerPolicy="no-referrer" className={`${className} object-cover`} /> : (
    <div aria-hidden="true" className={`${className} flex items-center justify-center bg-white/[0.06] text-2xl`}>🎞️</div>
  );
}

export function WatchBoard({ items, today, editable }: { items: WatchItem[]; today: string; editable: boolean }) {
  const t = useTranslations("watchlist");
  const locale = useLocale();
  const router = useRouter();
  const [filters, setFilters] = useState<WatchFilters>({ kind: "all", status: "all", query: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState<{ state: SearchState; results: TitleSuggestion[] }>({ state: "idle", results: [] });
  const [manual, setManual] = useState<{ kind: WatchKind; title: string; year: string } | null>(null);
  const requestId = useRef(0);

  const visible = useMemo(() => sortItems(filterItems(items, filters)), [items, filters]);
  const counts = useMemo(() => countByStatus(items), [items]);
  const average = useMemo(() => averageRating(items), [items]);

  // Debounced lookup; a stale response never overwrites a newer one.
  useEffect(() => {
    if (!editable) return;
    const q = term.trim();
    const id = ++requestId.current;
    if (q.length < 2) {
      const reset = setTimeout(() => id === requestId.current && setSearch({ state: "idle", results: [] }), 0);
      return () => clearTimeout(reset);
    }
    const timer = setTimeout(async () => {
      setSearch((s) => ({ ...s, state: "loading" }));
      try {
        const response = await fetch("/api/v1/planner/watchlist/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ q, lang: locale === "pl" ? "pl" : "en" }),
        });
        if (id !== requestId.current) return;
        if (response.status === 503) return setSearch({ state: "notConfigured", results: [] });
        if (!response.ok) return setSearch({ state: response.status === 502 ? "failed" : "failed", results: [] });
        const body = (await response.json()) as { data?: TitleSuggestion[] };
        setSearch({ state: "ready", results: Array.isArray(body.data) ? body.data : [] });
      } catch {
        if (id === requestId.current) setSearch({ state: "failed", results: [] });
      }
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [term, locale, editable]);

  async function call(method: "POST" | "PATCH" | "DELETE", url: string, body?: unknown) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (response.status === 409) return void setMessage(t("duplicate")), false;
      if (response.status === 401 || response.status === 403) return void setMessage(t("sessionError")), false;
      if (!response.ok) throw new Error("request failed");
      router.refresh();
      return true;
    } catch {
      setMessage(t("saveError"));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addSuggestion(s: TitleSuggestion) {
    if (await call("POST", "/api/v1/planner/watchlist", { kind: s.kind, title: s.title, releaseYear: s.releaseYear, tmdbId: s.tmdbId, posterPath: s.posterPath, status: "want" })) {
      setTerm("");
    }
  }

  async function addManual() {
    if (!manual) return;
    const title = manual.title.trim();
    const year = manual.year.trim() ? Number(manual.year) : null;
    if (!title || (year != null && (!Number.isInteger(year) || year < 1870 || year > 2100))) return void setMessage(t("manualInvalid"));
    if (await call("POST", "/api/v1/planner/watchlist", { kind: manual.kind, title, releaseYear: year, status: "want" })) setManual(null);
  }

  const patch = (id: string, body: unknown) => call("PATCH", `/api/v1/planner/watchlist/${id}`, body);
  const stateKey: Record<Exclude<SearchState, "idle" | "loading" | "ready">, string> = {
    notConfigured: t("search.notConfigured"),
    timeout: t("search.timeout"),
    failed: t("search.failed"),
  };

  return (
    <div className="flex flex-col gap-4">
      {editable ? (
        <section className="rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/55">{t("search.title")}</h2>
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder={t("search.placeholder")}
            aria-label={t("search.title")}
            maxLength={120}
            autoComplete="off"
            className={`${INPUT} mt-3`}
          />
          <div aria-live="polite" className="mt-2">
            {search.state === "loading" ? <p className="text-xs text-foreground/55">{t("search.searching")}</p> : null}
            {search.state === "ready" && search.results.length === 0 ? <p className="text-xs text-foreground/55">{t("search.none")}</p> : null}
            {search.state === "notConfigured" || search.state === "timeout" || search.state === "failed" ? (
              <p role="status" className="text-xs text-warning">{stateKey[search.state]}</p>
            ) : null}
          </div>
          {search.state === "ready" && search.results.length > 0 ? (
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {search.results.map((s) => {
                const listed = alreadyListed(items, s.kind, s.tmdbId);
                return (
                  <li key={`${s.kind}-${s.tmdbId}`} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-2">
                    <Poster path={s.posterPath} title={s.title} className="h-16 w-11 shrink-0 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{s.title}</p>
                      <p className="text-xs text-foreground/60">
                        {KIND_EMOJI[s.kind]} {t(`kind.${s.kind}`)} · {s.releaseYear ?? t("yearUnknown")}
                      </p>
                    </div>
                    <button type="button" disabled={busy || listed} onClick={() => addSuggestion(s)} className={PILL}>
                      {listed ? t("search.listed") : `+ ${t("search.add")}`}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-foreground/55">
            <button type="button" onClick={() => setManual(manual ? null : { kind: "movie", title: term.trim(), year: "" })} className={PILL}>
              {manual ? t("cancel") : t("manualAdd")}
            </button>
            <span>{t("search.attribution")}</span>
          </div>
          {manual ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-[auto_1fr_7rem_auto]">
              <select aria-label={t("fieldKind")} value={manual.kind} onChange={(e) => setManual({ ...manual, kind: e.target.value as WatchKind })} className={INPUT}>
                {WATCH_KINDS.map((k) => <option key={k} value={k}>{t(`kind.${k}`)}</option>)}
              </select>
              <input aria-label={t("fieldTitle")} placeholder={t("fieldTitle")} maxLength={200} value={manual.title} onChange={(e) => setManual({ ...manual, title: e.target.value })} className={INPUT} />
              <input aria-label={t("fieldYear")} placeholder={t("fieldYear")} inputMode="numeric" maxLength={4} value={manual.year} onChange={(e) => setManual({ ...manual, year: e.target.value.replace(/\D/g, "") })} className={INPUT} />
              <button type="button" disabled={busy} onClick={addManual} className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white">{t("save")}</button>
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label={t("statusFilter")} className="inline-flex rounded-full border border-white/10 bg-white/[0.04] p-1 text-sm">
          {(["all", "want", "watching", "watched"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={filters.status === s} onClick={() => setFilters({ ...filters, status: s })}
              className={`rounded-full px-4 py-1.5 transition-colors ${filters.status === s ? "bg-white/90 text-slate-900" : "text-foreground/70 hover:bg-white/10"}`}>
              {t(`status.${s}`)} <span className="tabular-nums opacity-60">{s === "all" ? items.length : counts[s]}</span>
            </button>
          ))}
        </div>
        <div role="group" aria-label={t("kindFilter")} className="inline-flex rounded-full border border-white/10 bg-white/[0.04] p-1 text-sm">
          {(["all", ...WATCH_KINDS] as const).map((k) => (
            <button key={k} type="button" aria-pressed={filters.kind === k} onClick={() => setFilters({ ...filters, kind: k })}
              className={`rounded-full px-4 py-1.5 transition-colors ${filters.kind === k ? "bg-white/90 text-slate-900" : "text-foreground/70 hover:bg-white/10"}`}>
              {k === "all" ? t("status.all") : `${KIND_EMOJI[k]} ${t(`kindPlural.${k}`)}`}
            </button>
          ))}
        </div>
        <input type="search" aria-label={t("filterSearch")} placeholder={t("filterSearch")} value={filters.query} onChange={(e) => setFilters({ ...filters, query: e.target.value })} className={`${INPUT} max-w-56`} />
        <p className="text-xs text-foreground/55">{average != null ? t("average", { value: average }) : t("averageNone")}</p>
      </div>

      {message ? <p role="alert" className="text-sm text-danger">{message}</p> : null}

      {visible.length === 0 ? (
        <p className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/60">{items.length === 0 ? t("empty") : t("noMatches")}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {visible.map((item) => (
            <WatchCard key={item.id} item={item} today={today} editable={editable} busy={busy} patch={patch}
              remove={() => window.confirm(t("confirmDelete", { title: item.title })) && call("DELETE", `/api/v1/planner/watchlist/${item.id}`)} />
          ))}
        </ul>
      )}
      <p className="text-[11px] text-foreground/45">{t("footer")}</p>
    </div>
  );
}

function WatchCard({ item, today, editable, busy, patch, remove }: {
  item: WatchItem; today: string; editable: boolean; busy: boolean;
  patch: (id: string, body: unknown) => Promise<boolean>; remove: () => void;
}) {
  const t = useTranslations("watchlist");
  const watched = item.status === "watched";
  const [notes, setNotes] = useState(item.notes ?? "");
  return (
    <li className="flex gap-3 rounded-3xl border border-white/10 bg-white/[0.05] p-3 backdrop-blur-md">
      <Poster path={item.posterPath} title={item.title} className="h-36 w-24 shrink-0 rounded-2xl" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div>
          <p className="text-sm font-medium">{item.title}</p>
          <p className="text-xs text-foreground/60">
            {item.status === "watching" ? <span className="mr-1.5 rounded-full border border-white/20 px-2 py-0.5 text-[10px] uppercase tracking-wide">▶ {t("status.watching")}</span> : null}
            {KIND_EMOJI[item.kind]} {t(`kind.${item.kind}`)} · {item.releaseYear ?? t("yearUnknown")}
            {watched && item.watchedOn ? ` · ${t("watchedOn", { date: item.watchedOn })}` : ""}
          </p>
        </div>
        {watched ? (
          <div role="group" aria-label={t("ratingLabel")} className="flex flex-wrap items-center gap-1">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" disabled={!editable || busy} aria-pressed={item.rating === n}
                aria-label={t("rateAs", { n })}
                onClick={() => patch(item.id, { rating: item.rating === n ? null : n })}
                className={`h-7 w-7 rounded-full border text-xs tabular-nums ${item.rating === n ? "border-transparent bg-white/90 text-slate-900" : "border-white/15 text-foreground/70 hover:bg-white/10"}`}>
                {n}
              </button>
            ))}
            {item.rating == null ? <span className="ml-1 text-xs text-foreground/45">{t("noRating")}</span> : <span className="ml-1 text-xs text-foreground/60">{item.rating}/10</span>}
          </div>
        ) : null}
        {editable ? (
          <textarea aria-label={t("notes")} placeholder={t("notes")} rows={2} maxLength={2000} value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => notes.trim() !== (item.notes ?? "") && patch(item.id, { notes: notes.trim() || null })}
            className={`${INPUT} resize-none`} />
        ) : item.notes ? <p className="whitespace-pre-line text-sm text-foreground/65">{item.notes}</p> : null}
        {editable ? (
          <div className="mt-auto flex flex-wrap gap-1.5">
            {item.status === "want" ? (
              <button type="button" disabled={busy} onClick={() => patch(item.id, { status: "watching" })} className={PILL}>▶ {t("startWatching")}</button>
            ) : null}
            {!watched ? (
              <button type="button" disabled={busy} onClick={() => patch(item.id, { status: "watched", watchedOn: today })} className={PILL}>✓ {t("markWatched")}</button>
            ) : null}
            {item.status !== "want" ? (
              <button type="button" disabled={busy} onClick={() => patch(item.id, { status: "want" })} className={PILL}>{t("backToWant")}</button>
            ) : null}
            <button type="button" disabled={busy} onClick={remove} className={`${PILL} text-danger`}>{t("delete")}</button>
          </div>
        ) : null}
      </div>
    </li>
  );
}
