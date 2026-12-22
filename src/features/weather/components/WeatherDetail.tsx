import { getTranslations } from "next-intl/server";
import type { WeatherSnapshotResult } from "../get-weather-snapshot";
import {
  airQualityTone,
  weatherConditionKey,
  weatherEmoji,
} from "../presentation";
import { HourlyWeatherChart } from "./HourlyWeatherChart";

export async function WeatherDetail({
  result,
  locale,
}: {
  result: WeatherSnapshotResult;
  locale: string;
}) {
  const t = await getTranslations("weather");

  if (!result.ok) {
    return (
      <div className="mx-auto max-w-5xl rounded-3xl border border-border bg-surface p-8">
        <span className="text-5xl">🌥️</span>
        <h1 className="mt-5 text-2xl font-semibold">{t("title")}</h1>
        <p className="mt-2 text-foreground/55">{t("unavailable")}</p>
      </div>
    );
  }

  const { data, meta } = result;
  const current = data.current;
  const today = data.daily[0];
  const airTone = airQualityTone(data.airQuality.index);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-indigo-500/20 via-surface to-cyan-500/10 p-6 sm:p-8">
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-foreground/55">
              {data.locationLabel}
            </p>
            <div className="mt-4 flex items-center gap-5">
              <span className="text-6xl sm:text-7xl" aria-hidden>
                {weatherEmoji(current.weatherCode)}
              </span>
              <div>
                <p className="text-6xl font-light tracking-tight tabular-nums sm:text-7xl">
                  {current.temperatureC != null
                    ? `${Math.round(current.temperatureC)}°`
                    : "—"}
                </p>
                <p className="mt-1 text-base text-foreground/70">
                  {t(weatherConditionKey(current.weatherCode))}
                </p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-5 rounded-2xl bg-black/15 p-4 text-center backdrop-blur-sm">
            <WeatherStat
              emoji="🌡️"
              label={t("feelsLike")}
              value={formatOptionalTemp(current.feelsLikeC)}
            />
            <WeatherStat
              emoji="💧"
              label={t("humidity")}
              value={
                current.humidityPct != null
                  ? `${Math.round(current.humidityPct)}%`
                  : "—"
              }
            />
            <WeatherStat
              emoji="💨"
              label={t("wind")}
              value={
                current.windSpeedKmh != null
                  ? `${Math.round(current.windSpeedKmh)} km/h`
                  : "—"
              }
            />
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-surface p-5 sm:p-6">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">{t("hourly")}</h2>
            <p className="text-xs text-foreground/45">{t("chartLegend")}</p>
          </div>
          {today?.tempMinC != null && today.tempMaxC != null ? (
            <p className="text-sm text-foreground/55">
              ↓ {Math.round(today.tempMinC)}° · ↑ {Math.round(today.tempMaxC)}°
            </p>
          ) : null}
        </div>
        <div className="overflow-x-auto pb-1">
          <HourlyWeatherChart points={data.hourly} locale={locale} />
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <section className="rounded-3xl border border-white/10 bg-surface p-5 sm:p-6">
          <h2 className="text-lg font-semibold">{t("daily")}</h2>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {data.daily.map((day, index) => (
              <article
                key={day.date}
                className={`rounded-2xl p-3 text-center ${
                  index === 0 ? "bg-accent/10" : "bg-surface-muted/55"
                }`}
              >
                <p className="text-xs font-medium text-foreground/55">
                  {formatDay(day.date, locale)}
                </p>
                <p className="my-2 text-3xl" aria-hidden>
                  {weatherEmoji(day.weatherCode)}
                </p>
                <p className="text-sm font-semibold tabular-nums">
                  {day.tempMaxC != null ? `${Math.round(day.tempMaxC)}°` : "—"}
                </p>
                <p className="text-xs text-foreground/45 tabular-nums">
                  {day.tempMinC != null ? `${Math.round(day.tempMinC)}°` : "—"}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section
          className={`rounded-3xl border border-white/10 bg-gradient-to-br ${airTone.surface} to-surface p-5 sm:p-6`}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-foreground/45">
                {t("airQuality")}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${airTone.dot}`} />
                <h2 className="text-2xl font-semibold">
                  {data.airQuality.category ?? t("airUnknown")}
                </h2>
              </div>
            </div>
            <span className="text-4xl" aria-hidden>
              🌿
            </span>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <AirMetric label="PM2.5" value={data.airQuality.pm25} />
            <AirMetric label="PM10" value={data.airQuality.pm10} />
          </div>
          <p className="mt-4 text-xs leading-relaxed text-foreground/50">
            {data.airQuality.dataKind === "measurement"
              ? t("aqMeasured", {
                  station:
                    data.airQuality.stationDistanceKm == null
                      ? (data.airQuality.stationName ?? "GIOŚ")
                      : `${data.airQuality.stationName ?? "GIOŚ"} · ${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(data.airQuality.stationDistanceKm)} km`,
                  observed:
                    formatObservationTime(
                      data.airQuality.observedAt,
                      locale,
                    ) ?? t("observationTimeUnknown"),
                })
              : t("aqiModelNote")}
          </p>
        </section>
      </div>

      <section
        className={`rounded-3xl border p-5 sm:p-6 ${roadTone(data.roadConditions.riskLevel)}`}
      >
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="max-w-lg">
            <p className="text-xs font-medium uppercase tracking-wider text-foreground/45">
              {t("roadTitle")}
            </p>
            <div className="mt-2 flex items-center gap-3">
              <span className="text-3xl" aria-hidden>
                🛣️
              </span>
              <div>
                <h2 className="text-xl font-semibold">
                  {t(`roadCondition.${data.roadConditions.condition}`)}
                </h2>
                <p className="mt-1 text-xs text-foreground/45">
                  {data.roadConditions.forecastAt
                    ? t("roadForecastAt", {
                        time:
                          formatObservationTime(
                            data.roadConditions.forecastAt,
                            locale,
                          ) ?? t("observationTimeUnknown"),
                      })
                    : t("roadUnavailable")}
                </p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <RoadMetric
              label={t("roadSurface")}
              value={formatMetric(
                data.roadConditions.surfaceTemperatureC,
                "°C",
              )}
            />
            <RoadMetric
              label={t("roadPrecipitation")}
              value={formatMetric(data.roadConditions.precipitationMm, "mm")}
            />
            <RoadMetric
              label={t("roadSnowfall")}
              value={formatMetric(data.roadConditions.snowfallCm, "cm")}
            />
            <RoadMetric
              label={t("roadGusts")}
              value={formatMetric(data.roadConditions.windGustKmh, "km/h")}
            />
          </div>
        </div>
        <p className="mt-4 text-[11px] leading-relaxed text-foreground/40">
          {t("roadModelNote", { source: data.roadConditions.source })}
        </p>
      </section>

      <footer className="flex flex-wrap justify-between gap-2 px-1 text-[11px] text-foreground/35">
        <span>{t("sourceShort", { weather: meta.source })}</span>
        <span>{formatUpdated(meta.asOf, locale)}</span>
      </footer>
    </div>
  );
}

function WeatherStat({
  emoji,
  label,
  value,
}: {
  emoji: string;
  label: string;
  value: string;
}) {
  return (
    <div>
      <span aria-hidden>{emoji}</span>
      <p className="mt-1 text-sm font-semibold tabular-nums">{value}</p>
      <p className="text-[10px] text-foreground/45">{label}</p>
    </div>
  );
}

function AirMetric({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-2xl bg-black/15 p-3">
      <p className="text-xs text-foreground/45">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">
        {value != null ? Math.round(value * 10) / 10 : "—"}
        <span className="ml-1 text-[10px] font-normal text-foreground/40">
          µg/m³
        </span>
      </p>
    </div>
  );
}

function RoadMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-24 rounded-2xl bg-black/10 px-3 py-2.5">
      <p className="text-[10px] text-foreground/45">{label}</p>
      <p className="mt-1 text-sm font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function roadTone(level: "low" | "caution" | "high" | "unknown"): string {
  if (level === "high") return "border-rose-400/20 bg-rose-500/10";
  if (level === "caution") return "border-amber-400/20 bg-amber-500/10";
  if (level === "low") return "border-emerald-400/15 bg-emerald-500/5";
  return "border-white/10 bg-surface";
}

function formatMetric(value: number | null, unit: string): string {
  return value == null ? "—" : `${Math.round(value * 10) / 10} ${unit}`;
}

function formatOptionalTemp(value: number | null): string {
  return value != null ? `${Math.round(value)}°C` : "—";
}

function formatDay(date: string, locale: string): string {
  const parsed = new Date(`${date}T12:00:00`);
  return parsed.toLocaleDateString(locale, { weekday: "short" });
}

function formatUpdated(iso: string, locale: string): string {
  return new Date(iso).toLocaleString(locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatObservationTime(
  value: string | null,
  locale: string,
): string | null {
  if (!value) return null;
  const parsed = new Date(value.replace(" ", "T"));
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });
}