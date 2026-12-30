import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/ui/glass";
import { buildDemoWatchlist } from "@/features/watchlist/demo-data";
import { readWatchlist } from "@/features/watchlist/read-watchlist";
import { WatchBoard } from "@/features/watchlist/components/WatchBoard";
import { averageRating } from "@/features/watchlist/watchlist";
import { localToday } from "@/features/sport/get-sport-data";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function WatchlistPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const { locale } = await params;
  const query = await searchParams;
  const demo = (Array.isArray(query.demo) ? query.demo[0] : query.demo) === "1";
  const t = await getTranslations("watchlist");
  const tc = await getTranslations("common");
  const base = `/${locale}/watchlist`;

  // Local preview has no owner session, so RLS-protected data is unavailable.
  const live = !demo && !isLocalPreviewMode() ? await readWatchlist() : null;
  const unavailable = !demo && live === null;
  const items = demo ? buildDemoWatchlist() : (live ?? []);
  const average = averageRating(items);

  return (
    <div className="mx-auto max-w-4xl">
      {demo ? (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning">
          <span>{t("demoBanner")}</span>
          <a href={base} className="rounded-full border border-warning/50 px-3 py-1 text-xs hover:bg-warning/10">{t("exitDemo")}</a>
        </div>
      ) : null}
      <PageHero
        eyebrow={t("eyebrow")}
        headline={unavailable ? t("title") : t("headline", { count: items.length })}
        accent={unavailable ? undefined : t("headlineAccent")}
        sub={`${tc("source")}: ${demo ? t("sourceDemo") : t("sourceLocal")}${average != null && !unavailable ? ` · ${t("average", { value: average })}` : ""}`}
      />
      {unavailable ? (
        <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/70">
          <p>{isLocalPreviewMode() ? t("previewUnavailable") : t("loadError")}</p>
          <a href={`${base}?demo=1`} className="mt-4 inline-block rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white">{t("openDemo")}</a>
        </div>
      ) : (
        <WatchBoard items={items} today={localToday()} editable={!demo} />
      )}
    </div>
  );
}
