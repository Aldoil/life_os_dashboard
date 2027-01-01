import { getTranslations } from "next-intl/server";
import {
  DemoBanner,
  NotConnected,
  parseView,
  SportCanvas,
  SportTabs,
} from "@/features/sport/components/SportShell";
import {
  ActivitiesView,
  AnalyticsView,
  OverviewView,
  RacesView,
  RecoveryView,
} from "@/features/sport/components/SportViews";
import { SportSyncPanel } from "@/features/sport/components/SportSyncPanel";
import { getSportData } from "@/features/sport/get-sport-data";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SportPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: SearchParams;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const demo = first(query.demo) === "1";
  const view = parseView(first(query.view));
  const base = `/${locale}/sport`;

  const href = (extra: Record<string, string>) => {
    const search = new URLSearchParams(extra);
    if (demo) search.set("demo", "1");
    const qs = search.toString();
    return qs ? `${base}?${qs}` : base;
  };

  const result = await getSportData({ demo });

  if (result.state === "not_connected") {
    return (
      <SportCanvas>
        <NotConnected demoHref={`${base}?demo=1`} />
      </SportCanvas>
    );
  }

  if (result.state === "error") {
    return (
      <SportCanvas>
        <p role="alert" className="rounded-2xl border border-white/10 bg-surface p-6 text-sm">
          {(await getTranslations("sport"))("loadError")}
        </p>
      </SportCanvas>
    );
  }

  const live = result.state === "live" ? result : null;
  const props = {
    editable: live !== null,
    data: result.data,
    today: result.today,
    locale,
    href,
    selectedActivityId: first(query.activity),
    selectedKind: first(query.kind),
    selectedPeriod: first(query.period),
    activityMode: first(query.mode),
    calendarMonth: first(query.month),
    calendarDay: first(query.day),
  };

  return (
    <SportCanvas>
      {live ? null : <DemoBanner exitHref={base} />}
      {live ? (
        <SportSyncPanel
          today={live.today}
          locale={locale}
          status={live.sync.status}
          lastSuccessAt={live.sync.lastSuccessAt}
          lastErrorCode={live.sync.lastErrorCode}
          coverageStart={live.sync.coverageStart}
          hasData={live.data.activities.length > 0}
        />
      ) : null}
      <SportTabs active={view} href={href} />
      {view === "overview" ? <OverviewView {...props} /> : null}
      {view === "activities" ? <ActivitiesView {...props} /> : null}
      {view === "recovery" ? <RecoveryView {...props} /> : null}
      {view === "analytics" ? <AnalyticsView {...props} /> : null}
      {view === "races" ? <RacesView {...props} /> : null}
    </SportCanvas>
  );
}
