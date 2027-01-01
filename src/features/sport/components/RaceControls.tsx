"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { formatTarget } from "../format";
import { parseTargetTime } from "../schemas";
import type { Race } from "../types";

const RACE_SPORTS = [
  "multisport",
  "running",
  "trail_running",
  "cycling",
  "swimming",
  "hiking",
  "walking",
  "other",
] as const;

const LEG_SPORTS = ["swimming", "cycling", "running"] as const;
type LegField = { distance: string; target: string };
const emptyLegs = (): Record<(typeof LEG_SPORTS)[number], LegField> => ({
  swimming: { distance: "", target: "" },
  cycling: { distance: "", target: "" },
  running: { distance: "", target: "" },
});

/** Standard triathlon distances in km (swim / bike / run). */
const TRI_PRESETS: Array<{ key: string; km: [string, string, string] }> = [
  { key: "sprint", km: ["0.75", "20", "5"] },
  { key: "olympic", km: ["1.5", "40", "10"] },
  { key: "half", km: ["1.9", "90", "21.1"] },
  { key: "full", km: ["3.8", "180", "42.2"] },
];

const toNumber = (value: string) => Number(value.replace(",", "."));

const kmText = (m: number | null) => (m == null ? "" : String(Math.round(m) / 1000));
const timeText = (sec: number | null) => (sec == null ? "" : formatTarget(sec));

function legsFrom(race?: Race) {
  const legs = emptyLegs();
  for (const leg of race?.legs ?? []) {
    legs[leg.sport] = { distance: kmText(leg.distanceM), target: timeText(leg.targetTimeSec) };
  }
  return legs;
}

/** Create a race, or edit one when `initial` is given (`onDone` runs after a successful save). */
export function RaceForm({ initial, onDone }: { initial?: Race; onDone?: () => void } = {}) {
  const t = useTranslations("sport");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [sport, setSport] = useState<string>(initial?.sport ?? "multisport");
  const [legs, setLegs] = useState(() => legsFrom(initial));
  const isMulti = sport === "multisport";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const target = String(form.get("target") ?? "").trim();
    const targetTimeSec = target ? parseTargetTime(target) : null;
    if (target && targetTimeSec == null) {
      setMessage(t("raceTargetInvalid"));
      return;
    }
    let distance = toNumber(String(form.get("distance") ?? ""));
    const legPayload: Array<{ sport: string; distanceKm: number | null; targetTimeSec: number | null }> = [];
    if (isMulti) {
      for (const legSport of LEG_SPORTS) {
        const field = legs[legSport];
        const legTarget = field.target.trim() ? parseTargetTime(field.target) : null;
        if (field.target.trim() && legTarget == null) {
          setMessage(t("raceTargetInvalid"));
          return;
        }
        const km = field.distance.trim() ? toNumber(field.distance) : NaN;
        if (Number.isFinite(km) && km > 0) {
          legPayload.push({ sport: legSport, distanceKm: km, targetTimeSec: legTarget });
        } else if (legTarget != null) {
          legPayload.push({ sport: legSport, distanceKm: null, targetTimeSec: legTarget });
        }
      }
      const sum = legPayload.reduce((acc, leg) => acc + (leg.distanceKm ?? 0), 0);
      if (!(distance > 0) && sum > 0) distance = sum;
    }
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(initial ? `/api/v1/sport/races?id=${initial.id}` : "/api/v1/sport/races", {
        method: initial ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.get("title"),
          sport: form.get("sport") || "running",
          raceDate: form.get("date"),
          location: form.get("location") || null,
          distanceKm: distance > 0 ? distance : null,
          targetTimeSec,
          legs: legPayload.length ? legPayload : null,
        }),
      });
      if (!response.ok) throw new Error("save failed");
      router.refresh();
      if (initial) {
        onDone?.();
        return;
      }
      (event.target as HTMLFormElement).reset();
      setLegs(emptyLegs());
      setMessage(t("raceSaved"));
    } catch {
      setMessage(t("raceSaveError"));
    } finally {
      setBusy(false);
    }
  }

  const input =
    "w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm outline-none focus:border-accent";

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="text-xs text-foreground/60 sm:col-span-2">
        {t("raceTitle")}
        <input name="title" required maxLength={120} defaultValue={initial?.title ?? ""} className={`${input} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60 sm:col-span-2">
        {t("raceSport")}
        <select
          name="sport"
          value={sport}
          onChange={(e) => setSport(e.target.value)}
          className={`${input} mt-1`}
        >
          {RACE_SPORTS.map((sport) => (
            <option key={sport} value={sport} className="text-slate-900">
              {t(`sports.${sport}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs text-foreground/60">
        {t("raceDate")}
        <input name="date" type="date" required defaultValue={initial?.raceDate ?? ""} className={`${input} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60">
        {t("raceLocation")}
        <input name="location" maxLength={120} defaultValue={initial?.location ?? ""} className={`${input} mt-1`} />
      </label>
      {isMulti ? (
        <fieldset className="rounded-2xl border border-white/10 p-3 sm:col-span-2">
          <legend className="px-1 text-xs text-foreground/60">{t("raceLegs")}</legend>
          <div className="mb-3 flex flex-wrap gap-2">
            {TRI_PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() =>
                  setLegs((prev) => ({
                    swimming: { ...prev.swimming, distance: preset.km[0] },
                    cycling: { ...prev.cycling, distance: preset.km[1] },
                    running: { ...prev.running, distance: preset.km[2] },
                  }))
                }
                className="rounded-full border border-white/15 px-3 py-1 text-[11px] text-foreground/75 hover:bg-white/10"
              >
                {t(`racePreset.${preset.key}`)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-[84px_1fr_1fr] items-center gap-2 text-xs text-foreground/60">
            <span />
            <span>{t("raceDistance")}</span>
            <span>{t("raceLegTarget")}</span>
            {LEG_SPORTS.map((legSport) => (
              <div key={legSport} className="contents">
                <span>{t(`sports.${legSport}`)}</span>
                <input
                  aria-label={`${t(`sports.${legSport}`)} — ${t("raceDistance")}`}
                  inputMode="decimal"
                  value={legs[legSport].distance}
                  onChange={(e) =>
                    setLegs((prev) => ({ ...prev, [legSport]: { ...prev[legSport], distance: e.target.value } }))
                  }
                  className={input}
                />
                <input
                  aria-label={`${t(`sports.${legSport}`)} — ${t("raceLegTarget")}`}
                  placeholder="0:35"
                  value={legs[legSport].target}
                  onChange={(e) =>
                    setLegs((prev) => ({ ...prev, [legSport]: { ...prev[legSport], target: e.target.value } }))
                  }
                  className={input}
                />
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-foreground/45">{t("raceLegsHint")}</p>
        </fieldset>
      ) : null}
      <label className="text-xs text-foreground/60">
        {t("raceDistance")}
        <input name="distance" inputMode="decimal" placeholder="21.1" defaultValue={kmText(initial?.distanceM ?? null)} className={`${input} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60">
        {t("raceTarget")}
        <input name="target" placeholder="1:40" defaultValue={timeText(initial?.targetTimeSec ?? null)} className={`${input} mt-1`} />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white disabled:opacity-50"
        >
          {initial ? t("raceSave") : t("raceAdd")}
        </button>
        {initial ? (
          <button type="button" onClick={onDone} className="rounded-full border border-white/15 px-5 py-2 text-sm hover:bg-white/10">
            {t("raceCancel")}
          </button>
        ) : null}
        {message ? (
          <p role="status" className="text-xs text-foreground/65">
            {message}
          </p>
        ) : null}
      </div>
    </form>
  );
}

export function DeleteRaceButton({ id }: { id: string }) {
  const t = useTranslations("sport");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      aria-label={t("raceDelete")}
      onClick={async () => {
        setBusy(true);
        const response = await fetch(`/api/v1/sport/races?id=${id}`, { method: "DELETE" });
        setBusy(false);
        if (response.ok) router.refresh();
      }}
      className="rounded-full px-2 py-1 text-xs text-foreground/45 hover:bg-white/10 hover:text-foreground disabled:opacity-40"
    >
      ✕
    </button>
  );
}

/** Pencil button that opens the race in an edit dialog. */
export function EditRaceButton({ race }: { race: Race }) {
  const t = useTranslations("sport");
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={t("raceEdit")}
        onClick={() => setOpen(true)}
        className="rounded-full px-2 py-1 text-xs text-foreground/45 hover:bg-white/10 hover:text-foreground"
      >
        ✎
      </button>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("raceEditTitle")}
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="my-8 w-full max-w-xl whitespace-normal rounded-3xl border border-white/10 bg-surface p-6 text-left shadow-2xl">
            <h2 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/55">{t("raceEditTitle")}</h2>
            <RaceForm initial={race} onDone={() => setOpen(false)} />
          </div>
        </div>
      ) : null}
    </>
  );
}
