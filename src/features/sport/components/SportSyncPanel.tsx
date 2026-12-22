"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { addDays } from "../calculations";
import { splitRange } from "@/lib/integrations/garmin/windows";

type Props = {
  today: string;
  status: string | null;
  lastSuccessAt: string | null;
  lastErrorCode: string | null;
  coverageStart: string | null;
  hasData: boolean;
  locale: string;
};

const WINDOW_DAYS = 90;
const HISTORY_DAYS = 730;
const RECENT_DAYS = 14;

export function SportSyncPanel({
  today,
  status,
  lastSuccessAt,
  lastErrorCode,
  coverageStart,
  hasData,
  locale,
}: Props) {
  const t = useTranslations("sport");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run(from: string, to: string) {
    setBusy(true);
    setMessage(null);
    const windows = splitRange(from, to, WINDOW_DAYS).reverse(); // newest first
    let partial = false;
    let imported = 0;
    try {
      for (const [index, window] of windows.entries()) {
        setMessage(t("syncProgress", { current: index + 1, total: windows.length }));
        const response = await fetch("/api/v1/sport/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(window),
        });
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          const reason = body?.error?.reason as string | undefined;
          setMessage(
            reason === "rate_limited"
              ? t("syncRateLimited")
              : reason === "auth_failed"
                ? t("syncAuthFailed")
                : t("syncFailed"),
          );
          return;
        }
        const body = await response.json();
        partial ||= Boolean(body.data?.partial);
        imported += Object.values<number>(body.data?.counts ?? {}).reduce(
          (a, b) => a + b,
          0,
        );
      }
      setMessage(partial ? t("syncPartial", { count: imported }) : t("syncDone", { count: imported }));
      router.refresh();
    } catch {
      setMessage(t("syncFailed"));
    } finally {
      setBusy(false);
    }
  }

  const last = lastSuccessAt
    ? new Intl.DateTimeFormat(locale, {
        timeZone: "Europe/Warsaw",
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(lastSuccessAt))
    : null;

  return (
    <section
      aria-label={t("syncTitle")}
      className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-surface px-4 py-3 text-sm"
    >
      <div className="min-w-0">
        <p className="font-medium">
          {t("syncTitle")}{" "}
          <span className="text-foreground/50">
            · {last ? t("lastSync", { time: last }) : t("neverSynced")}
          </span>
        </p>
        <p role="status" className="text-xs text-foreground/55">
          {message ??
            (lastErrorCode
              ? t("lastError", { code: lastErrorCode })
              : status === "stale"
                ? t("syncStalePartial")
                : coverageStart
                  ? t("coverageFrom", { date: coverageStart })
                  : t("syncHint"))}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(addDays(today, -(RECENT_DAYS - 1)), today)}
          className="rounded-full bg-white/90 px-4 py-2 text-xs font-medium text-slate-900 hover:bg-white disabled:opacity-50"
        >
          {t("syncRecent", { days: RECENT_DAYS })}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(addDays(today, -(HISTORY_DAYS - 1)), today)}
          className="rounded-full border border-white/20 px-4 py-2 text-xs hover:bg-white/10 disabled:opacity-50"
        >
          {hasData ? t("syncHistoryAgain") : t("syncHistory")}
        </button>
      </div>
    </section>
  );
}
