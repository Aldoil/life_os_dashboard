import { getTranslations } from "next-intl/server";
import type { MetricStatus } from "@/features/weather/types";

export async function MetricProvenance({
  source,
  asOf,
  status,
}: {
  source: string;
  asOf: string;
  status: MetricStatus;
}) {
  const t = await getTranslations("common");

  const statusLabel =
    status === "fresh"
      ? null
      : status === "partial"
        ? t("stale")
        : status === "missing"
          ? t("unknown")
          : t("stale");

  return (
    <p className="text-xs text-foreground/45">
      {t("source")}: {source}
      {" · "}
      {t("lastUpdated")}: {new Date(asOf).toLocaleString()}
      {statusLabel ? ` · ${statusLabel}` : null}
    </p>
  );
}