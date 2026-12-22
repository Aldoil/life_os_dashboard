import { getTranslations } from "next-intl/server";
import { MetricProvenance } from "@/components/data/MetricProvenance";
import type { WeatherSnapshotResult } from "../get-weather-snapshot";
import { WeatherCodeLabel } from "./WeatherCodeLabel";

export async function WeatherDetail({ result }: { result: WeatherSnapshotResult }) {
  const t = await getTranslations("weather");

  if (!result.ok) {
    return <p className="text-sm text-foreground/60">{t("unavailable")}</p>;
  }

  const { data, meta } = result;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <p className="text-sm text-foreground/60">{t(`cities.${data.locationId}`)}</p>
        <MetricProvenance source={meta.source} asOf={meta.asOf} status={meta.status} />
      </header>

      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="text-sm font-semibold">{t("current")}</h2>
        <p className="mt-2 text-3xl font-semibold tabular-nums">
          {data.current.temperatureC != null
            ? `${Math.round(data.current.temperatureC)}°C`
            : "—"}
        </p>
        <p className="text-sm text-foreground/70">
          <WeatherCodeLabel code={data.current.weatherCode} />
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-foreground/50">{t("feelsLike")}</dt>
            <dd>{formatOptionalTemp(data.current.feelsLikeC)}</dd>
          </div>
          <div>
            <dt className="text-foreground/50">{t("humidity")}</dt>
            <dd>
              {data.current.humidityPct != null
                ? `${Math.round(data.current.humidityPct)}%`
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-foreground/50">{t("wind")}</dt>
            <dd>
              {data.current.windSpeedKmh != null
                ? `${Math.round(data.current.windSpeedKmh)} km/h`
                : "—"}
            </dd>
          </div>
        </dl>
      </section>

      {data.airQuality.index != null && (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold">{t("airQuality")}</h2>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {Math.round(data.airQuality.index)}
          </p>
          <p className="text-xs text-foreground/55">{t("aqiModelNote")}</p>
          {meta.airQualitySource ? (
            <p className="mt-1 text-xs text-foreground/45">
              {meta.airQualitySource}
            </p>
          ) : null}
        </section>
      )}

      <section>
        <h2 className="text-sm font-semibold">{t("hourly")}</h2>
        <ul className="mt-2 divide-y divide-border rounded-xl border border-border bg-surface">
          {data.hourly.slice(0, 24).map((h) => (
            <li
              key={h.time}
              className="flex items-center justify-between gap-4 px-3 py-2 text-sm"
            >
              <span className="tabular-nums text-foreground/70">
                {formatHour(h.time, data.timezone)}
              </span>
              <span className="tabular-nums">
                {h.temperatureC != null ? `${Math.round(h.temperatureC)}°C` : "—"}
              </span>
              <span className="text-foreground/60">
                {h.precipitationProbabilityPct != null
                  ? `${Math.round(h.precipitationProbabilityPct)}%`
                  : "—"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-sm font-semibold">{t("daily")}</h2>
        <ul className="mt-2 divide-y divide-border rounded-xl border border-border bg-surface">
          {data.daily.map((d) => (
            <li
              key={d.date}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
            >
              <span>{d.date}</span>
              <span className="tabular-nums">
                {d.tempMinC != null && d.tempMaxC != null
                  ? `${Math.round(d.tempMinC)}° / ${Math.round(d.tempMaxC)}°C`
                  : "—"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <footer className="text-xs text-foreground/45">
        <p>{t("attributionForecast")}</p>
        <p>{t("attributionAirQuality")}</p>
      </footer>
    </div>
  );
}

function formatOptionalTemp(value: number | null): string {
  return value != null ? `${Math.round(value)}°C` : "—";
}

function formatHour(isoLocal: string, timeZone: string): string {
  const d = new Date(isoLocal);
  if (Number.isNaN(d.getTime())) return isoLocal;
  return d.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
}