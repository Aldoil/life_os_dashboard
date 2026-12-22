import { getTranslations } from "next-intl/server";
import type { WeatherSnapshotResult } from "../get-weather-snapshot";
import { airQualityTone, weatherConditionKey, weatherEmoji } from "../presentation";

export async function WeatherWidget({
  result,
}: {
  locale: string;
  result: WeatherSnapshotResult;
}) {
  const t = await getTranslations("weather");

  if (!result.ok) {
    return (
      <section className="rounded-3xl border border-white/5 bg-surface p-5">
        <span className="text-4xl">🌥️</span>
        <h2 className="mt-4 text-base font-semibold">{t("title")}</h2>
        <p className="mt-2 text-sm text-foreground/60">{t("unavailable")}</p>
      </section>
    );
  }

  const { data } = result;
  const temp = data.current.temperatureC;
  const today = data.daily[0];
  const airTone = airQualityTone(data.airQuality.index);

  return (
    <section className="relative overflow-hidden rounded-3xl border border-white/5 bg-gradient-to-br from-indigo-500/20 via-surface to-cyan-500/10 p-5 sm:p-6">
      <div className="absolute -right-12 -top-16 h-48 w-48 rounded-full bg-accent/10 blur-3xl" />
      <div className="relative">
        <p className="text-xs font-medium uppercase tracking-wider text-foreground/45">
          {t(`cities.${data.locationId}`)}
        </p>
        <div className="mt-4 flex items-center gap-4">
          <span className="text-5xl" aria-hidden>
            {weatherEmoji(data.current.weatherCode)}
          </span>
          <div>
            <p className="text-5xl font-light tracking-tight tabular-nums">
              {temp != null ? `${Math.round(temp)}°` : "—"}
            </p>
            <p className="text-sm text-foreground/65">
              {t(weatherConditionKey(data.current.weatherCode))}
            </p>
          </div>
        </div>
        <div className="mt-5 flex items-center justify-between rounded-2xl bg-black/15 px-4 py-3 text-sm backdrop-blur-sm">
          <span className="text-foreground/60">
            {t("feelsLike")} {formatTemp(data.current.feelsLikeC)}
          </span>
          <span className="tabular-nums text-foreground/60">
            ↓ {formatTemp(today?.tempMinC ?? null)} · ↑{" "}
            {formatTemp(today?.tempMaxC ?? null)}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-foreground/55">
          <span className={`h-2 w-2 rounded-full ${airTone.dot}`} />
          <span>
            {t("airShort")}:{" "}
            {data.airQuality.category ?? t("airUnknown")}
            {data.airQuality.dataKind === "measurement" ? " · GIOŚ" : ""}
          </span>
        </div>
      </div>
    </section>
  );
}

function formatTemp(value: number | null): string {
  return value == null ? "—" : `${Math.round(value)}°`;
}