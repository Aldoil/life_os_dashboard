"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { formatDate } from "@/features/sport/format";
import { countryName, countryOptions, findCountryCode } from "../countries";
import { countByKind, countryStates, distinctCountries, distinctValues, filterPlaces, sortPlaces, withCoordinates } from "../places";
import { KIND_EMOJI, PLACE_KINDS, type Place, type PlaceFilters, type PlaceKind } from "../types";
import { INPUT, PILL, PlaceForm, type PlacePayload } from "./PlaceForm";
import { WorldMap } from "./WorldMap";

const PlacesMap = dynamic(() => import("./PlacesMap"), {
  ssr: false,
  loading: () => <div className="h-[26rem] w-full animate-pulse rounded-3xl border border-white/10 bg-white/[0.04]" />,
});

const SELECT = "rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs outline-none";

const subscribeNoop = () => () => {};

export function PlacesBoard({ places, today, editable }: { places: Place[]; today: string; editable: boolean }) {
  const t = useTranslations("planner.places");
  const locale = useLocale();
  const router = useRouter();
  const [filters, setFilters] = useState<PlaceFilters>({ kind: "country", status: "all", country: null, city: null, cuisine: null, style: null, query: "" });
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [quick, setQuick] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const kind = filters.kind;
  const counts = useMemo(() => countByKind(places), [places]);
  const ofKind = useMemo(() => places.filter((p) => p.kind === kind), [places, kind]);
  const visible = useMemo(() => sortPlaces(filterPlaces(places, filters)), [places, filters]);
  // Intl country names/ordering can differ between the Node server and the browser; render them client-side only.
  const hydrated = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const cName = (code: string) => (hydrated ? countryName(code, locale) : code);
  const countries = useMemo(() => (hydrated ? countryOptions(locale) : []), [locale, hydrated]);
  const states = useMemo(() => countryStates(visible), [visible]);
  const pins = useMemo(() => withCoordinates(visible), [visible]);

  const countryCodes = distinctCountries(ofKind);
  const cities = distinctValues(ofKind, "city");
  const cuisines = distinctValues(ofKind, "cuisine");
  const styles = distinctValues(ofKind, "venueStyle");

  async function call(method: "POST" | "PATCH" | "DELETE", url: string, body?: unknown) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (response.status === 409) {
        setMessage(t("duplicate"));
        return false;
      }
      if (response.status === 401 || response.status === 403) {
        setMessage(t("sessionError"));
        return false;
      }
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

  async function quickAddCountry() {
    const code = findCountryCode(quick, locale);
    if (!code) {
      setMessage(t("needCountry"));
      return;
    }
    if (await call("POST", "/api/v1/planner/places", { kind: "country", name: countryName(code, locale), countryCode: code, status: "want" })) setQuick("");
  }

  const patch = (id: string, body: unknown) => call("PATCH", `/api/v1/planner/places/${id}`, body);
  const setFilter = (next: Partial<PlaceFilters>) => setFilters({ ...filters, ...next });
  const selectKind = (next: PlaceKind) => {
    setFilters({ kind: next, status: filters.status, country: null, city: null, cuisine: null, style: null, query: "" });
    setFocusId(null);
  };
  const sub = (place: Place) =>
    [place.kind !== "country" ? place.city : null, place.kind !== "country" && place.countryCode ? cName(place.countryCode) : null, place.cuisine, place.venueStyle]
      .filter(Boolean)
      .join(" · ");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t("kindFilter")} className="inline-flex flex-wrap rounded-full border border-white/10 bg-white/[0.04] p-1 text-sm">
          {PLACE_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => selectKind(k)}
              className={`rounded-full px-4 py-1.5 transition-colors ${kind === k ? "bg-white/90 text-slate-900" : "text-foreground/70 hover:bg-white/10"}`}
            >
              {KIND_EMOJI[k]} {t(`kindPlural.${k}`)} <span className="tabular-nums opacity-60">{counts[k]}</span>
            </button>
          ))}
        </div>
        {editable ? (
          <button
            type="button"
            onClick={() => {
              setShowForm((open) => !open);
              setEditingId(null);
            }}
            className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white"
          >
            {showForm ? t("cancel") : `+ ${t("addPlace")}`}
          </button>
        ) : null}
      </div>

      {showForm && editable ? (
        <section className="rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md">
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/60">{t("addPlace")}</h2>
          <PlaceForm
            key={kind}
            defaultKind={kind}
            today={today}
            busy={busy}
            onSubmit={async (payload: PlacePayload) => {
              if (await call("POST", "/api/v1/planner/places", payload)) setShowForm(false);
            }}
            onCancel={() => setShowForm(false)}
          />
        </section>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 rounded-3xl border border-white/10 bg-white/[0.04] p-3 text-xs">
        <input
          type="search"
          aria-label={t("searchList")}
          placeholder={t("searchList")}
          value={filters.query}
          onChange={(e) => setFilter({ query: e.target.value })}
          className="min-w-40 flex-1 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs outline-none focus:border-accent"
        />
        <select aria-label={t("fieldStatus")} value={filters.status} onChange={(e) => setFilter({ status: e.target.value as PlaceFilters["status"] })} className={SELECT}>
          <option value="all">{t("statusAll")}</option>
          <option value="want">{t("status.want")}</option>
          <option value="visited">{t("status.visited")}</option>
        </select>
        {kind !== "country" && countryCodes.length > 0 ? (
          <select aria-label={t("fieldCountry")} value={filters.country ?? ""} onChange={(e) => setFilter({ country: e.target.value || null })} className={SELECT}>
            <option value="">{t("allCountries")}</option>
            {countryCodes.map((c) => (
              <option key={c} value={c} suppressHydrationWarning>{cName(c)}</option>
            ))}
          </select>
        ) : null}
        {kind !== "country" && cities.length > 0 ? (
          <select aria-label={t("fieldCity")} value={filters.city ?? ""} onChange={(e) => setFilter({ city: e.target.value || null })} className={SELECT}>
            <option value="">{t("allCities")}</option>
            {cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        ) : null}
        {kind === "restaurant" && cuisines.length > 0 ? (
          <select aria-label={t("fieldCuisine")} value={filters.cuisine ?? ""} onChange={(e) => setFilter({ cuisine: e.target.value || null })} className={SELECT}>
            <option value="">{t("allCuisines")}</option>
            {cuisines.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        ) : null}
        {kind === "restaurant" && styles.length > 0 ? (
          <select aria-label={t("fieldStyle")} value={filters.style ?? ""} onChange={(e) => setFilter({ style: e.target.value || null })} className={SELECT}>
            <option value="">{t("allStyles")}</option>
            {styles.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        ) : null}
        {filters.query || filters.status !== "all" || filters.country || filters.city || filters.cuisine || filters.style ? (
          <button type="button" onClick={() => setFilters({ ...filters, status: "all", country: null, city: null, cuisine: null, style: null, query: "" })} className={PILL}>
            {t("clearFilters")}
          </button>
        ) : null}
      </div>

      {message ? <p role="alert" className="text-sm text-warning">{message}</p> : null}

      <section className="rounded-3xl border border-white/10 bg-white/[0.05] p-4 backdrop-blur-md" aria-label={t("mapTitle")}>
        {kind === "country" ? (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-foreground/60">
              <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-3 rounded-sm bg-emerald-500/80" /> {t("status.visited")}</span>
              <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-3 rounded-sm bg-blue-500/40" /> {t("status.want")}</span>
              {editable ? (
                <span className="ml-auto flex items-center gap-2">
                  <input
                    aria-label={t("quickCountry")}
                    list="quick-countries"
                    value={quick}
                    onChange={(e) => setQuick(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void quickAddCountry();
                      }
                    }}
                    autoComplete="off"
                    placeholder={t("quickCountry")}
                    className={`${INPUT} w-56 !py-1.5 text-xs`}
                  />
                  <datalist id="quick-countries">
                    {countries.map((c) => (
                      <option key={c.code} value={c.name} />
                    ))}
                  </datalist>
                  <button type="button" disabled={busy} onClick={quickAddCountry} className={PILL}>{t("add")}</button>
                </span>
              ) : null}
            </div>
            {hydrated ? <WorldMap
              states={states}
              locale={locale}
              labels={{ want: t("status.want"), visited: t("status.visited"), aria: t("mapTitle") }}
              onPick={(code) => setQuick(countryName(code, locale))}
            /> : <div className="h-64" />}
            <p className="mt-2 text-[11px] text-foreground/45">{t("worldMapNote")}</p>
          </>
        ) : (
          <>
            <PlacesMap places={visible} focusId={focusId} onSelect={setFocusId} attribution={t("attribution")} />
            <p className="mt-2 text-[11px] text-foreground/45">
              {pins.length < visible.length ? `${t("pinsMissing", { missing: visible.length - pins.length })} · ` : ""}
              {t("mapNote")}
            </p>
          </>
        )}
      </section>

      {visible.length === 0 ? (
        <p className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/60">
          {ofKind.length === 0 ? t("emptyKind") : t("emptyFiltered")}
        </p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label={t("listTitle")}>
          {visible.map((place) => {
            const done = place.status === "visited";
            if (editingId === place.id && editable) {
              return (
                <li key={place.id} className="rounded-3xl border border-white/20 bg-white/[0.08] p-5 backdrop-blur-md">
                  <PlaceForm
                    initial={place}
                    defaultKind={place.kind}
                    today={today}
                    busy={busy}
                    onSubmit={async (payload) => {
                      if (await patch(place.id, payload)) setEditingId(null);
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                </li>
              );
            }
            return (
              <li key={place.id} className={`flex gap-3 rounded-3xl border bg-white/[0.05] p-4 backdrop-blur-md ${focusId === place.id ? "border-white/40" : "border-white/10"}`}>
                <span aria-hidden className="text-xl leading-none">{KIND_EMOJI[place.kind]}</span>
                <div className="min-w-0 flex-1">
                  <p suppressHydrationWarning className="text-sm font-medium">{place.kind === "country" && place.countryCode ? cName(place.countryCode) : place.name}</p>
                  {sub(place) ? <p suppressHydrationWarning className="text-xs text-foreground/60">{sub(place)}</p> : null}
                  {place.address ? <p className="text-xs text-foreground/45">{place.address}</p> : null}
                  {place.rating != null ? (
                    <p className="mt-1 text-sm text-warning" aria-label={t("ratingStars", { count: place.rating })}>
                      {"★".repeat(place.rating)}<span className="text-foreground/25">{"★".repeat(5 - place.rating)}</span>
                    </p>
                  ) : null}
                  {place.notes ? <p className="mt-1 whitespace-pre-line text-sm text-foreground/65">{place.notes}</p> : null}
                  <p suppressHydrationWarning className="mt-1 text-xs text-foreground/60">
                    {done ? `✓ ${t("status.visited")}${place.visitedOn ? ` · ${formatDate(place.visitedOn, locale, "long")}` : ""}` : t("status.want")}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-start justify-end gap-1.5">
                  {place.lat != null && kind !== "country" ? (
                    <button type="button" onClick={() => setFocusId(place.id)} className={PILL}>{t("showOnMap")}</button>
                  ) : null}
                  {editable ? (
                    confirmId === place.id ? (
                      <>
                        <button type="button" disabled={busy} onClick={async () => { if (await call("DELETE", `/api/v1/planner/places/${place.id}`)) setConfirmId(null); }} className={`${PILL} border-warning/50 text-warning`}>{t("confirmDelete")}</button>
                        <button type="button" onClick={() => setConfirmId(null)} className={PILL}>{t("cancel")}</button>
                      </>
                    ) : (
                      <>
                        <button type="button" disabled={busy} onClick={() => patch(place.id, done ? { status: "want" } : { status: "visited", visitedOn: today })} className={PILL}>
                          {done ? t("markWant") : t("markVisited")}
                        </button>
                        <button type="button" onClick={() => { setEditingId(place.id); setShowForm(false); }} className={PILL}>{t("edit")}</button>
                        <button type="button" onClick={() => setConfirmId(place.id)} className={PILL}>{t("delete")}</button>
                      </>
                    )
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
