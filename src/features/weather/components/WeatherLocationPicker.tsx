"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  DEFAULT_WEATHER_LOCATION,
  serializeWeatherLocation,
  WEATHER_LOCATION_COOKIE,
  WEATHER_LOCATION_STORAGE_KEY,
  type WeatherLocationPreference,
} from "../location-schema";

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 300;

type SearchResult = {
  id: number;
  name: string;
  region: string | null;
  country: string | null;
  countryCode: string;
  latitude: number;
  longitude: number;
  timezone: string;
};

export function WeatherLocationPicker({
  initialLocation,
  localPreview,
}: {
  initialLocation: WeatherLocationPreference;
  localPreview: boolean;
}) {
  const t = useTranslations("settings");
  const locale = useLocale();
  const router = useRouter();
  const [selected, setSelected] = useState(initialLocation);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Debounced autocomplete: suggestions appear after 2+ characters.
  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < MIN_QUERY_LENGTH) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setMessage(null);
      try {
        const response = await fetch(
          `/api/v1/weather/locations?q=${encodeURIComponent(trimmed)}&lang=${
            locale === "en" ? "en" : "pl"
          }`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error("search failed");
        const body: { data: SearchResult[] } = await response.json();
        setResults(body.data);
        if (body.data.length === 0) setMessage(t("locationNoResults"));
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setMessage(t("locationSearchError"));
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open, locale, t]);

  function onQueryChange(value: string) {
    setQuery(value);
    if (value.trim().length < MIN_QUERY_LENGTH) {
      setResults([]);
      setMessage(null);
    }
  }

  function search(event: React.FormEvent) {
    // Suggestions load automatically; Enter selects the first one.
    event.preventDefault();
    if (results[0]) chooseResult(results[0]);
  }

  function chooseResult(result: SearchResult) {
    void save({
      source: "manual",
      label: [result.name, result.region].filter(Boolean).join(", "),
      latitude: result.latitude,
      longitude: result.longitude,
      timezone: result.timezone,
      countryCode: result.countryCode,
    });
  }

  function useMyLocation() {
    setMessage(null);
    if (!("geolocation" in navigator)) {
      setMessage(t("geolocationUnavailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        void save({
          source: "geolocation",
          label: t("myLocation"),
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          timezone:
            Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
          countryCode: null,
        });
      },
      () => setMessage(t("geolocationDenied")),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }

  async function save(location: WeatherLocationPreference) {
    setMessage(null);
    startTransition(async () => {
      try {
        if (localPreview) {
          const serialized = serializeWeatherLocation(location);
          localStorage.setItem(
            WEATHER_LOCATION_STORAGE_KEY,
            JSON.stringify(location),
          );
          document.cookie = `${WEATHER_LOCATION_COOKIE}=${serialized}; Path=/; Max-Age=31536000; SameSite=Lax`;
        } else {
          const response = await fetch("/api/v1/settings/weather-location", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(location),
          });
          if (!response.ok) throw new Error("save failed");
        }
        setSelected(location);
        setResults([]);
        setQuery("");
        setMessage(t("locationSaved"));
        setOpen(false);
        router.refresh();
      } catch {
        setMessage(t("locationSaveError"));
      }
    });
  }

  return (
    <section className="rounded-3xl border border-white/10 bg-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="text-2xl" aria-hidden>
            📍
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-foreground/40">
              {t("weatherLocation")}
            </p>
            <p className="truncate text-base font-semibold">{selected.label}</p>
          </div>
        </div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="shrink-0 rounded-xl border border-border px-4 py-2 text-sm hover:bg-surface-muted"
        >
          {open ? t("closeLocationPicker") : t("changeCity")}
        </button>
      </div>

      {open ? (
        <div className="mt-5">
          <form onSubmit={search} className="flex gap-2">
            <label className="sr-only" htmlFor="weather-location-search">
              {t("searchCity")}
            </label>
            <input
              id="weather-location-search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              autoComplete="off"
              autoFocus
              minLength={2}
              maxLength={80}
              placeholder={t("searchCityPlaceholder")}
              className="min-w-0 flex-1 rounded-xl border border-border bg-surface-muted px-4 py-2.5 text-sm outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={isPending || query.trim().length < 2}
              className="rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-background disabled:opacity-40"
            >
              {t("search")}
            </button>
          </form>

          {results.length > 0 ? (
            <ul className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border">
              {results.map((result) => (
                <li key={result.id}>
                  <button
                    type="button"
                    onClick={() => chooseResult(result)}
                    className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left text-sm hover:bg-surface-muted"
                  >
                    <span>
                      <span className="font-medium">{result.name}</span>
                      <span className="block text-xs text-foreground/45">
                        {[result.region, result.country]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <span className="text-accent">{t("select")}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={useMyLocation}
              disabled={isPending}
              className="rounded-xl border border-border px-4 py-2 text-sm hover:bg-surface-muted disabled:opacity-40"
            >
              ◎ {t("useMyLocation")}
            </button>
            <button
              type="button"
              onClick={() => void save(DEFAULT_WEATHER_LOCATION)}
              disabled={isPending}
              className="rounded-xl px-4 py-2 text-sm text-foreground/55 hover:bg-surface-muted disabled:opacity-40"
            >
              {t("restorePoznan")}
            </button>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-foreground/40">
            {t("locationPrivacy")}
          </p>
        </div>
      ) : null}

      {message ? (
        <p role="status" className="mt-3 text-sm text-foreground/70">
          {message}
        </p>
      ) : null}
    </section>
  );
}
