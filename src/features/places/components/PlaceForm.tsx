"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { countryName, countryOptions, findCountryCode } from "../countries";
import { CUISINE_KEYS, STYLE_KEYS, styleKeyFromOsm } from "../places";
import { KIND_EMOJI, PLACE_KINDS, type GeoResult, type Place, type PlaceKind, type PlaceStatus } from "../types";

const PlacePickerMap = dynamic(() => import("./PlacePickerMap"), {
  ssr: false,
  loading: () => <div className="h-72 w-full animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />,
});

export const INPUT =
  "w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm outline-none focus:border-accent";
export const PILL = "rounded-full border border-white/10 px-3 py-1.5 text-xs transition-colors hover:bg-white/10";

export type PlacePayload = {
  kind: PlaceKind;
  name: string;
  countryCode: string | null;
  city: string;
  address: string;
  lat: number | null;
  lng: number | null;
  cuisine: string;
  venueStyle: string;
  notes: string;
  rating: number | null;
  status: PlaceStatus;
  visitedOn: string | null;
};

export function PlaceForm({
  initial,
  defaultKind,
  today,
  busy,
  onSubmit,
  onCancel,
}: {
  initial?: Place;
  defaultKind: PlaceKind;
  today: string;
  busy: boolean;
  onSubmit: (payload: PlacePayload) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("planner.places");
  const locale = useLocale();
  const countries = useMemo(() => countryOptions(locale), [locale]);
  const [kind, setKind] = useState<PlaceKind>(initial?.kind ?? defaultKind);
  const [name, setName] = useState(initial?.name ?? "");
  const [countryText, setCountryText] = useState(initial?.countryCode ? countryName(initial.countryCode, locale) : "");
  const [countryCode, setCountryCode] = useState(initial?.countryCode ?? "");
  const [city, setCity] = useState(initial?.city ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [lat, setLat] = useState(initial?.lat?.toString() ?? "");
  const [lng, setLng] = useState(initial?.lng?.toString() ?? "");
  const [cuisine, setCuisine] = useState(initial?.cuisine ?? "");
  const [style, setStyle] = useState(initial?.venueStyle ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [rating, setRating] = useState<number | null>(initial?.rating ?? null);
  const [status, setStatus] = useState<PlaceStatus>(initial?.status ?? "want");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeoResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCountry = kind === "country";

  async function search() {
    setError(null);
    if (query.trim().length < 3) {
      setError(t("searchTooShort"));
      return;
    }
    setSearching(true);
    try {
      const response = await fetch("/api/v1/planner/places/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: query.trim(), lang: locale === "pl" ? "pl" : "en" }),
      });
      const body = (await response.json()) as { data?: GeoResult[] };
      if (!response.ok || !body.data) throw new Error("search failed");
      setResults(body.data);
    } catch {
      setResults(null);
      setError(t("searchError"));
    } finally {
      setSearching(false);
    }
  }

  function pick(result: GeoResult) {
    setName(result.name);
    setCity(result.city ?? "");
    setAddress(result.address ?? "");
    setLat(String(result.lat));
    setLng(String(result.lng));
    if (result.countryCode && countries.some((c) => c.code === result.countryCode)) {
      setCountryCode(result.countryCode);
      setCountryText(countryName(result.countryCode, locale));
    }
    if (result.cuisine) {
      const key = CUISINE_KEYS.find((k) => k === result.cuisine!.toLowerCase());
      setCuisine(key ? t(`cuisine.${key}`) : result.cuisine);
    }
    const styleKey = styleKeyFromOsm(result.osmType);
    if (styleKey) setStyle(t(`style.${styleKey}`));
    setResults(null);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let code: string | null = countryCode || null;
    let finalName = name.trim();
    if (isCountry) {
      code = findCountryCode(countryText, locale);
      if (!code) {
        setError(t("needCountry"));
        return;
      }
      finalName = finalName || countryName(code, locale);
    }
    if (!finalName) {
      setError(t("needName"));
      return;
    }
    const hasLat = lat.trim() !== "";
    const hasLng = lng.trim() !== "";
    const latN = Number(lat);
    const lngN = Number(lng);
    if (hasLat !== hasLng || (hasLat && (!Number.isFinite(latN) || !Number.isFinite(lngN) || Math.abs(latN) > 90 || Math.abs(lngN) > 180))) {
      setError(t("badCoords"));
      return;
    }
    setError(null);
    onSubmit({
      kind,
      name: finalName,
      countryCode: code,
      city: city.trim(),
      address: address.trim(),
      lat: hasLat ? latN : null,
      lng: hasLng ? lngN : null,
      cuisine: cuisine.trim(),
      venueStyle: style.trim(),
      notes: notes.trim(),
      rating,
      status,
      visitedOn: status === "visited" ? (initial?.visitedOn ?? today) : null,
    });
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label={initial ? t("editPlace") : t("addPlace")}>
      <label className="text-xs text-foreground/60">
        {t("fieldKind")}
        <select name="kind" value={kind} onChange={(e) => setKind(e.target.value as PlaceKind)} className={`${INPUT} mt-1`}>
          {PLACE_KINDS.map((k) => (
            <option key={k} value={k}>{KIND_EMOJI[k]} {t(`kind.${k}`)}</option>
          ))}
        </select>
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldStatus")}
        <select name="status" value={status} onChange={(e) => setStatus(e.target.value as PlaceStatus)} className={`${INPUT} mt-1`}>
          <option value="want">{t("status.want")}</option>
          <option value="visited">{t("status.visited")}</option>
        </select>
      </label>

      {isCountry ? (
        <label className="text-xs text-foreground/60 sm:col-span-2">
          {t("fieldCountry")}
          <input
            name="country"
            list="place-countries"
            value={countryText}
            onChange={(e) => setCountryText(e.target.value)}
            autoComplete="off"
            placeholder={t("countryPlaceholder")}
            className={`${INPUT} mt-1`}
          />
          <datalist id="place-countries">
            {countries.map((c) => (
              <option key={c.code} value={c.name} />
            ))}
          </datalist>
        </label>
      ) : (
        <div className="sm:col-span-2">
          <label className="text-xs text-foreground/60">
            {t("searchLabel")}
            <div className="mt-1 flex gap-2">
              <input
                name="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void search();
                  }
                }}
                placeholder={t("searchPlaceholder")}
                className={INPUT}
              />
              <button type="button" disabled={searching || busy} onClick={search} className={`${PILL} shrink-0 px-4 text-sm`}>
                {searching ? t("searching") : t("search")}
              </button>
            </div>
          </label>
          <p className="mt-1 text-xs text-foreground/45">{t("searchHint")}</p>
          {results ? (
            results.length === 0 ? (
              <p className="mt-2 text-xs text-foreground/60">{t("noResults")}</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1" aria-label={t("results")}>
                {results.map((r, i) => (
                  <li key={`${r.lat}-${r.lng}-${i}`}>
                    <button type="button" onClick={() => pick(r)} className="w-full rounded-xl border border-white/10 px-3 py-2 text-left text-sm hover:bg-white/10">
                      <span className="font-medium">{r.name}</span>
                      <span className="block text-xs text-foreground/55">{[r.city, r.countryCode ? countryName(r.countryCode, locale) : null, r.address].filter(Boolean).join(" · ")}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </div>
      )}

      <label className="text-xs text-foreground/60 sm:col-span-2">
        {t("fieldName")}
        <input name="name" maxLength={160} value={name} onChange={(e) => setName(e.target.value)} placeholder={isCountry ? t("nameAutoCountry") : ""} className={`${INPUT} mt-1`} />
      </label>

      {!isCountry ? (
        <>
          <label className="text-xs text-foreground/60">
            {t("fieldCountry")}
            <select
              name="countryCode"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className={`${INPUT} mt-1`}
            >
              <option value="">—</option>
              {countries.map((c) => (
                <option key={c.code} value={c.code}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-foreground/60">
            {t("fieldCity")}
            <input name="city" maxLength={120} value={city} onChange={(e) => setCity(e.target.value)} className={`${INPUT} mt-1`} />
          </label>
          <label className="text-xs text-foreground/60 sm:col-span-2">
            {t("fieldAddress")}
            <input name="address" maxLength={300} value={address} onChange={(e) => setAddress(e.target.value)} className={`${INPUT} mt-1`} />
          </label>
          <div className="sm:col-span-2">
            <button type="button" aria-expanded={showPicker} onClick={() => setShowPicker((v) => !v)} className={PILL}>
              📍 {showPicker ? t("hidePicker") : t("pickOnMap")}
            </button>
            {showPicker ? (
              <div className="mt-2">
                <PlacePickerMap
                  lat={lat.trim() !== "" && Number.isFinite(Number(lat)) ? Number(lat) : null}
                  lng={lng.trim() !== "" && Number.isFinite(Number(lng)) ? Number(lng) : null}
                  onPick={(la, ln) => {
                    setLat(String(la));
                    setLng(String(ln));
                  }}
                  attribution={t("attribution")}
                />
                <p className="mt-1 text-xs text-foreground/45">{t("pickHint")}</p>
              </div>
            ) : null}
          </div>
          <label className="text-xs text-foreground/60">
            {t("fieldLat")}
            <input name="lat" inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} className={`${INPUT} mt-1`} />
          </label>
          <label className="text-xs text-foreground/60">
            {t("fieldLng")}
            <input name="lng" inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} className={`${INPUT} mt-1`} />
          </label>
          {kind === "restaurant" ? (
            <>
              <label className="text-xs text-foreground/60">
                {t("fieldCuisine")}
                <input name="cuisine" maxLength={60} list="place-cuisines" value={cuisine} onChange={(e) => setCuisine(e.target.value)} className={`${INPUT} mt-1`} />
                <datalist id="place-cuisines">
                  {CUISINE_KEYS.map((k) => (
                    <option key={k} value={t(`cuisine.${k}`)} />
                  ))}
                </datalist>
              </label>
              <label className="text-xs text-foreground/60">
                {t("fieldStyle")}
                <input name="style" maxLength={60} list="place-styles" value={style} onChange={(e) => setStyle(e.target.value)} className={`${INPUT} mt-1`} />
                <datalist id="place-styles">
                  {STYLE_KEYS.map((k) => (
                    <option key={k} value={t(`style.${k}`)} />
                  ))}
                </datalist>
              </label>
            </>
          ) : null}
        </>
      ) : null}
      <div className="text-xs text-foreground/60 sm:col-span-2" role="group" aria-label={t("fieldRating")}>
        {t("fieldRating")}
        <div className="mt-1 flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-label={t("ratingStars", { count: n })}
              aria-pressed={rating === n}
              onClick={() => setRating(rating === n ? null : n)}
              className={`text-xl leading-none ${rating != null && n <= rating ? "text-warning" : "text-foreground/30 hover:text-foreground/60"}`}
            >
              ★
            </button>
          ))}
          {rating != null ? <button type="button" onClick={() => setRating(null)} className={`${PILL} ml-2`}>{t("clearRating")}</button> : null}
        </div>
      </div>
      <label className="text-xs text-foreground/60 sm:col-span-2">
        {t("fieldNotes")}
        <textarea name="notes" rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${INPUT} mt-1 resize-y`} />
      </label>
      {error ? <p role="alert" className="text-xs text-warning sm:col-span-2">{error}</p> : null}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={busy} className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white disabled:opacity-50">
          {initial ? t("saveChanges") : t("add")}
        </button>
        <button type="button" onClick={onCancel} className={`${PILL} px-5 py-2 text-sm`}>{t("cancel")}</button>
      </div>
    </form>
  );
}
