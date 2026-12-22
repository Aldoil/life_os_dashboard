"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

type AmbientShellProps = {
  locale: string;
  cityLabel: string;
  temperatureC: number | null;
  aqi: number | null;
  weatherSummary: string;
};

export function AmbientShell({
  locale,
  cityLabel,
  temperatureC,
  aqi,
  weatherSummary,
}: AmbientShellProps) {
  const t = useTranslations("ambient");
  const [now, setNow] = useState(() => new Date());
  const [wakeLockHint, setWakeLockHint] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    async function requestWakeLock() {
      try {
        if ("wakeLock" in navigator && document.visibilityState === "visible") {
          lock = await navigator.wakeLock.request("screen");
          setWakeLockHint(null);
        } else {
          setWakeLockHint(t("wakeLockUnavailable"));
        }
      } catch {
        setWakeLockHint(t("wakeLockUnavailable"));
      }
    }
    void requestWakeLock();
    return () => {
      void lock?.release();
    };
  }, [t]);

  const timeLabel = now.toLocaleTimeString(locale === "pl" ? "pl-PL" : "en-GB", {
      hour: "2-digit",
      minute: "2-digit",
  });
  const dateLabel = now.toLocaleDateString(locale === "pl" ? "pl-PL" : "en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
  });

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-8 px-4 text-center">
      <p className="text-xs uppercase tracking-[0.2em] text-foreground/50">
        {t("privacyBanner")}
      </p>
      <div className="flex flex-col gap-2">
        <p className="text-6xl font-light tabular-nums sm:text-8xl">{timeLabel}</p>
        <p className="text-lg text-foreground/70">{dateLabel}</p>
        <p className="text-sm text-foreground/55">{cityLabel}</p>
      </div>
      <div className="text-foreground/80">
        <p className="text-4xl font-light tabular-nums sm:text-5xl">
          {temperatureC != null ? `${Math.round(temperatureC)}°C` : "—"}
        </p>
        <p className="mt-2 text-base">{weatherSummary}</p>
        {aqi != null && (
          <p className="mt-1 text-sm text-foreground/60">
            {t("aqi")}: {Math.round(aqi)}
          </p>
        )}
      </div>
      {wakeLockHint ? (
        <p className="max-w-md text-xs text-foreground/45">{wakeLockHint}</p>
      ) : null}
      <Link
        href={`/${locale}`}
        className="rounded-md border border-border px-4 py-2 text-sm hover:bg-surface-muted"
      >
        {t("exit")}
      </Link>
    </div>
  );
}