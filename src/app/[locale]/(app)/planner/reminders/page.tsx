import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/ui/glass";
import { RemindersBoard } from "@/features/reminders/components/RemindersBoard";
import { buildDemoReminders } from "@/features/reminders/demo-data";
import { readReminders } from "@/features/reminders/read-reminders";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function PlannerRemindersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: SearchParams;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const demo = (Array.isArray(query.demo) ? query.demo[0] : query.demo) === "1";
  const t = await getTranslations("planner.reminders");
  const tp = await getTranslations("planner");
  const tc = await getTranslations("common");
  const base = `/${locale}/planner/reminders`;
  const now = new Date();

  const preview = !demo && isLocalPreviewMode();
  const reminders = demo ? buildDemoReminders(now) : preview ? null : await readReminders();
  const pending = reminders ? reminders.filter((r) => r.status === "pending").length : 0;

  return (
    <div>
      {demo ? (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning">
          <span>{tp("demoBanner")}</span>
          <a href={base} className="rounded-full border border-warning/50 px-3 py-1 text-xs hover:bg-warning/10">{tp("exitDemo")}</a>
        </div>
      ) : null}
      <PageHero
        eyebrow={t("eyebrow")}
        headline={reminders ? t("headline", { count: pending }) : t("title")}
        accent={reminders ? t("headlineAccent") : undefined}
        sub={`${tc("source")}: ${demo ? tp("sourceDemo") : t("sourceLocal")}`}
      />
      {!reminders ? (
        <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/70">
          <p>{preview ? tp("previewUnavailable") : t("loadError")}</p>
          <a href={`${base}?demo=1`} className="mt-4 inline-block rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white">{tp("openDemo")}</a>
        </div>
      ) : (
        <RemindersBoard reminders={reminders} nowIso={now.toISOString()} editable={!demo} sourceLabel={demo ? tp("sourceDemo") : t("sourceLocal")} />
      )}
    </div>
  );
}
