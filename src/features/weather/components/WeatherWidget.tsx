import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { MetricProvenance } from "@/components/data/MetricProvenance";
import type { WeatherSnapshotResult } from "../get-weather-snapshot";
import { WeatherCodeLabel } from "./WeatherCodeLabel";

export async function WeatherWidget({
  locale,
  result,
}: {
  locale: string;
  result: WeatherSnapshotResult;
}) {
  const t = await getTranslations("weather");

  if (!result.ok) {
    return (
      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="text-sm font-semibold">{t("title")}</h2>
        <p className="mt-2 text-sm text-foreground/60">{t("unavailable")}</p>
      </section>
    );
  }

  const { data, meta } = result;
  const temp = data.current.temperatureC;

  return (
    <section className="rounded-xl border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-sm font-semibold">{t("title")}</h2>
        <Link
          href={`/${locale}/weather`}
          className="text-xs text-accent hover:underline"
        >
          {t("openDetail")}
        </Link>
      </div>
      <p className="mt-1 text-xs text-foreground/55">{t(`cities.${data.locationId}`)}</p>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-3xl font-semibold tabular-nums">
          {temp != null ? `${Math.round(temp)}°C` : "—"}
        </span>
        <span className="text-sm text-foreground/70">
          <WeatherCodeLabel code={data.current.weatherCode} />
        </span>
      </div>
      {data.airQuality.index != null && (
        <p className="mt-2 text-sm text-foreground/70">
          {t("aqiLabel")}: {Math.round(data.airQuality.index)}
          {data.airQuality.scale === "european_aqi"
            ? ` (${t("aqiEuropean")})`
            : data.airQuality.scale === "us_aqi"
              ? ` (${t("aqiUs")})`
              : null}
        </p>
      )}
      <div className="mt-3">
        <MetricProvenance source={meta.source} asOf={meta.asOf} status={meta.status} />
      </div>
    </section>
  );
}