"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { formatDate } from "@/features/sport/format";
import {
  buildGoalTree,
  displayUnit,
  formatGoalNumber,
  isAchieved,
  isCheckbox,
  isCurrent,
  wouldCreateCycle,
  type GoalNode,
} from "../goals";
import {
  GOAL_METRIC_KEYS,
  GOAL_METRICS,
  GOAL_PERIODS,
  metricMessageKey,
  type Goal,
  type GoalMetricKey,
  type GoalPeriod,
  type GoalProgress,
} from "../types";

const INPUT = "w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm outline-none focus:border-accent";
const PILL = "rounded-full border border-white/10 px-3 py-1.5 text-xs transition-colors hover:bg-white/10";

type StatusFilter = "active" | "done" | "archived" | "all";

export function GoalProgressBar({ ratio }: { ratio: number | null }) {
  const pct = ratio == null ? 0 : Math.min(100, Math.max(0, ratio * 100));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10" role="presentation">
      <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Text such as "31,2 / 80 km (39%)" or "no data" with the reason. Shared by the board and Today. */
export function useProgressText() {
  const t = useTranslations("planner.goals");
  const locale = useLocale();
  return (goal: Goal, progress: GoalProgress): string => {
    if (isCheckbox(goal)) return goal.status === "done" ? t("achieved") : t("notAchieved");
    const { factor, unit } = displayUnit(goal);
    const target = formatGoalNumber(goal.target!, factor, locale);
    if (progress.actual == null) return `— / ${target}${unit ? ` ${unit}` : ""} · ${t(`reason.${progress.reason ?? "notSet"}`)}`;
    const pct = Math.round((progress.ratio ?? 0) * 100);
    return `${formatGoalNumber(progress.actual, factor, locale)} / ${target}${unit ? ` ${unit}` : ""} (${pct}%)`;
  };
}

export function usePeriodLabel() {
  const locale = useLocale();
  return (goal: Pick<Goal, "period" | "periodStart" | "periodEnd">): string => {
    if (goal.period === "day") return formatDate(goal.periodStart, locale, "long");
    if (goal.period === "week") return `${formatDate(goal.periodStart, locale, "short")} – ${formatDate(goal.periodEnd, locale, "short")}`;
    if (goal.period === "month") {
      return new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${goal.periodStart}T00:00:00Z`));
    }
    if (goal.period === "quarter") {
      return `Q${Math.floor((Number(goal.periodStart.slice(5, 7)) - 1) / 3) + 1} ${goal.periodStart.slice(0, 4)}`;
    }
    return goal.periodStart.slice(0, 4);
  };
}

type Payload = {
  title: string;
  period: GoalPeriod;
  date: string;
  parentId: string | null;
  target: number | null;
  unit: string | null;
  metricKey: GoalMetricKey | null;
  manualProgress?: number | null;
};

function GoalForm({
  initial,
  goals,
  today,
  busy,
  onSubmit,
  onCancel,
}: {
  initial?: Goal;
  goals: Goal[];
  today: string;
  busy: boolean;
  onSubmit: (payload: Payload) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("planner.goals");
  const [kind, setKind] = useState<"checkbox" | "numeric">(initial && !isCheckbox(initial) ? "numeric" : "checkbox");
  const [metric, setMetric] = useState<GoalMetricKey | "">(initial?.metricKey ?? "");
  const [error, setError] = useState<string | null>(null);
  const factor = metric ? GOAL_METRICS[metric].factor : 1;
  const parents = goals.filter((g) => g.id !== initial?.id && !(initial && wouldCreateCycle(goals, initial.id, g.id)));

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    if (!text("title")) return setError(t("needTitle"));
    let target: number | null = null;
    if (kind === "numeric") {
      const value = Number(text("target").replace(",", "."));
      if (!Number.isFinite(value) || value <= 0) return setError(t("needTarget"));
      target = Math.round(value * factor * 1000) / 1000;
    }
    setError(null);
    onSubmit({
      title: text("title"),
      period: text("period") as GoalPeriod,
      date: text("date") || today,
      parentId: text("parentId") || null,
      target,
      unit: kind === "numeric" && !metric ? text("unit") || null : null,
      metricKey: kind === "numeric" && metric ? metric : null,
    });
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label={initial ? t("editGoal") : t("addGoal")}>
      <label className="text-xs text-foreground/60 sm:col-span-2">
        {t("fieldTitle")}
        <input name="title" maxLength={160} defaultValue={initial?.title ?? ""} className={`${INPUT} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldPeriod")}
        <select name="period" defaultValue={initial?.period ?? "month"} className={`${INPUT} mt-1`}>
          {GOAL_PERIODS.map((p) => (
            <option key={p} value={p} className="text-slate-900">{t(`period.${p}`)}</option>
          ))}
        </select>
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldDate")}
        <input name="date" type="date" defaultValue={initial?.periodStart ?? today} className={`${INPUT} mt-1`} />
        <span className="mt-1 block text-[11px] text-foreground/45">{t("dateHint")}</span>
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldParent")}
        <select name="parentId" defaultValue={initial?.parentId ?? ""} className={`${INPUT} mt-1`}>
          <option value="" className="text-slate-900">{t("noParent")}</option>
          {parents.map((g) => (
            <option key={g.id} value={g.id} className="text-slate-900">{g.title}</option>
          ))}
        </select>
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldKind")}
        <select value={kind} onChange={(e) => setKind(e.target.value as "checkbox" | "numeric")} className={`${INPUT} mt-1`}>
          <option value="checkbox" className="text-slate-900">{t("kindCheckbox")}</option>
          <option value="numeric" className="text-slate-900">{t("kindNumeric")}</option>
        </select>
      </label>
      {kind === "numeric" ? (
        <>
          <label className="text-xs text-foreground/60">
            {t("fieldMetric")}
            <select value={metric} onChange={(e) => setMetric(e.target.value as GoalMetricKey | "")} className={`${INPUT} mt-1`}>
              <option value="" className="text-slate-900">{t("metricManual")}</option>
              {GOAL_METRIC_KEYS.map((k) => (
                <option key={k} value={k} className="text-slate-900">{t(`metric.${metricMessageKey(k)}`)}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-foreground/60">
            {t("fieldTarget")}{metric && GOAL_METRICS[metric].unit ? ` (${GOAL_METRICS[metric].unit})` : ""}
            <input
              name="target"
              inputMode="decimal"
              defaultValue={initial?.target != null ? String(initial.target / (initial.metricKey ? GOAL_METRICS[initial.metricKey].factor : 1)) : ""}
              className={`${INPUT} mt-1`}
            />
          </label>
          {!metric ? (
            <label className="text-xs text-foreground/60">
              {t("fieldUnit")}
              <input name="unit" maxLength={20} defaultValue={initial?.unit ?? ""} placeholder={t("unitPlaceholder")} className={`${INPUT} mt-1`} />
            </label>
          ) : null}
        </>
      ) : null}
      {error ? <p role="alert" className="text-xs text-warning sm:col-span-2">{error}</p> : null}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={busy} className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white disabled:opacity-50">
          {initial ? t("saveChanges") : t("add")}
        </button>
        <button type="button" onClick={onCancel} className={`${PILL} px-5 py-2 text-sm`}>{t("cancel")}</button>
      </div>
    </form>
  );
}

export function GoalsBoard({
  goals,
  progress,
  today,
  editable,
  sourceLabel,
}: {
  goals: Goal[];
  progress: Record<string, GoalProgress>;
  today: string;
  editable: boolean;
  sourceLabel: string;
}) {
  const t = useTranslations("planner.goals");
  const router = useRouter();
  const progressText = useProgressText();
  const periodLabel = usePeriodLabel();
  const [status, setStatus] = useState<StatusFilter>("active");
  const [period, setPeriod] = useState<GoalPeriod | "">("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const visible = useMemo(
    () => goals.filter((g) => (status === "all" || g.status === status) && (!period || g.period === period)),
    [goals, status, period],
  );
  const tree = useMemo(() => buildGoalTree(visible), [visible]);
  const counts = useMemo(
    () => ({
      active: goals.filter((g) => g.status === "active").length,
      done: goals.filter((g) => g.status === "done").length,
      archived: goals.filter((g) => g.status === "archived").length,
      all: goals.length,
    }),
    [goals],
  );

  async function call(method: "POST" | "PATCH" | "DELETE", url: string, body?: unknown) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!response.ok) throw new Error("request failed");
      router.refresh();
      return true;
    } catch {
      setMessage(t("saveError"));
      return false;
    } finally {
      setBusy(false);
    }
  }
  const patch = (goal: Goal, body: Record<string, unknown>) => call("PATCH", `/api/v1/planner/goals/${goal.id}`, body);

  function row(node: GoalNode): React.ReactNode {
    const { goal } = node;
    const p = progress[goal.id] ?? { actual: null, ratio: null, reason: null };
    const achieved = isAchieved(goal, p);
    const checkbox = isCheckbox(goal);
    const manualNumeric = !checkbox && !goal.metricKey;
    const { factor } = displayUnit(goal);
    const doneChildren = node.children.filter((c) => isAchieved(c.goal, progress[c.goal.id] ?? { actual: null, ratio: null, reason: null })).length;

    if (editingId === goal.id && editable) {
      return (
        <li key={goal.id} style={{ marginLeft: node.depth * 24 }} className="rounded-3xl border border-white/20 bg-white/[0.08] p-5 backdrop-blur-md">
          <GoalForm
            initial={goal}
            goals={goals}
            today={today}
            busy={busy}
            onSubmit={async (payload) => {
              if (await patch(goal, payload)) setEditingId(null);
            }}
            onCancel={() => setEditingId(null)}
          />
        </li>
      );
    }
    return (
      <li key={goal.id} className="flex flex-col gap-2">
        <div
          style={{ marginLeft: node.depth * 24 }}
          className={`flex gap-3 rounded-3xl border border-white/10 bg-white/[0.05] p-4 backdrop-blur-md ${goal.status === "archived" ? "opacity-60" : ""}`}
        >
          {checkbox ? (
            <button
              type="button"
              role="checkbox"
              aria-checked={goal.status === "done"}
              aria-label={`${goal.status === "done" ? t("markUndone") : t("markDone")}: ${goal.title}`}
              disabled={!editable || busy}
              onClick={() => patch(goal, { status: goal.status === "done" ? "active" : "done" })}
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs disabled:cursor-not-allowed ${
                goal.status === "done" ? "border-white/80 bg-white/90 text-slate-900" : "border-white/35 hover:bg-white/15"
              }`}
            >
              {goal.status === "done" ? "✓" : ""}
            </button>
          ) : null}
          <div className="min-w-0 flex-1">
            <p className={`text-sm font-medium ${achieved && checkbox ? "line-through opacity-70" : ""}`}>
              🎯 {goal.title}
              {isCurrent(goal, today) && goal.status === "active" ? (
                <span className="ml-2 rounded-full border border-accent/50 px-2 py-0.5 align-middle text-[10px] uppercase tracking-wider text-accent">{t("current")}</span>
              ) : null}
              {goal.status === "archived" ? (
                <span className="ml-2 rounded-full border border-white/20 px-2 py-0.5 align-middle text-[10px] uppercase tracking-wider text-foreground/50">{t("archivedBadge")}</span>
              ) : null}
            </p>
            <p className="mt-1 text-xs text-foreground/60">
              {t(`period.${goal.period}`)} · {periodLabel(goal)}
              {" · "}
              {goal.metricKey ? t(`sourceMetric.${GOAL_METRICS[goal.metricKey].source}`) : t("sourceManual")}
            </p>
            {!checkbox ? (
              <div className="mt-2 flex flex-col gap-1">
                <GoalProgressBar ratio={p.ratio} />
                <p className="text-xs tabular-nums text-foreground/70" data-testid={`goal-progress-${goal.id}`}>
                  {progressText(goal, p)}
                  {p.ratio != null && p.ratio > 1 ? ` · ${t("exceeded")}` : ""}
                </p>
              </div>
            ) : null}
            {node.children.length > 0 ? (
              <p className="mt-1 text-xs text-foreground/55">{t("subgoals", { done: doneChildren, total: node.children.length })}</p>
            ) : null}
            {manualNumeric && editable ? (
              <form
                className="mt-2 flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const raw = String(new FormData(e.currentTarget).get("progress") ?? "").trim().replace(",", ".");
                  const value = Number(raw);
                  if (raw === "" || !Number.isFinite(value) || value < 0) return setMessage(t("needProgress"));
                  void patch(goal, { manualProgress: Math.round(value * factor * 1000) / 1000 });
                }}
              >
                <input
                  name="progress"
                  inputMode="decimal"
                  aria-label={t("updateProgress")}
                  defaultValue={goal.manualProgress != null ? String(goal.manualProgress / factor) : ""}
                  placeholder={t("progressPlaceholder")}
                  className="w-28 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs outline-none focus:border-accent"
                />
                <button type="submit" disabled={busy} className={PILL}>{t("saveProgress")}</button>
              </form>
            ) : null}
          </div>
          {editable ? (
            <div className="flex shrink-0 flex-wrap items-start justify-end gap-1.5">
              {confirmId === goal.id ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (await call("DELETE", `/api/v1/planner/goals/${goal.id}`)) setConfirmId(null);
                    }}
                    className={`${PILL} border-warning/50 text-warning`}
                  >
                    {t("confirmDelete")}
                  </button>
                  <button type="button" onClick={() => setConfirmId(null)} className={PILL}>{t("cancel")}</button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => { setEditingId(goal.id); setShowForm(false); }} className={PILL}>{t("edit")}</button>
                  <button type="button" disabled={busy} onClick={() => patch(goal, { status: goal.status === "archived" ? "active" : "archived" })} className={PILL}>
                    {goal.status === "archived" ? t("restore") : t("archive")}
                  </button>
                  <button type="button" onClick={() => setConfirmId(goal.id)} className={PILL}>{t("delete")}</button>
                </>
              )}
            </div>
          ) : null}
        </div>
        {node.children.length > 0 ? <ul className="flex flex-col gap-2">{node.children.map(row)}</ul> : null}
      </li>
    );
  }

  const tabs: Array<[StatusFilter, string]> = [
    ["active", t("statusActive")],
    ["done", t("statusDone")],
    ["archived", t("statusArchived")],
    ["all", t("statusAll")],
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label={t("statusFilter")} className="inline-flex rounded-full border border-white/10 bg-white/[0.04] p-1 text-sm">
            {tabs.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={status === key}
                onClick={() => setStatus(key)}
                className={`rounded-full px-4 py-1.5 ${status === key ? "bg-white/90 text-slate-900" : "text-foreground/70 hover:bg-white/10"}`}
              >
                {label} <span className="tabular-nums opacity-60">{counts[key]}</span>
              </button>
            ))}
          </div>
          <select
            aria-label={t("fieldPeriod")}
            value={period}
            onChange={(e) => setPeriod(e.target.value as GoalPeriod | "")}
            className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs outline-none"
          >
            <option value="" className="text-slate-900">{t("allPeriods")}</option>
            {GOAL_PERIODS.map((p) => (
              <option key={p} value={p} className="text-slate-900">{t(`period.${p}`)}</option>
            ))}
          </select>
        </div>
        {editable ? (
          <button
            type="button"
            onClick={() => { setShowForm((open) => !open); setEditingId(null); }}
            className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white"
          >
            {showForm ? t("cancel") : `+ ${t("addGoal")}`}
          </button>
        ) : null}
      </div>

      {showForm && editable ? (
        <section className="rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md">
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/55">{t("addGoal")}</h2>
          <GoalForm
            goals={goals}
            today={today}
            busy={busy}
            onSubmit={async (payload) => {
              if (await call("POST", "/api/v1/planner/goals", payload)) setShowForm(false);
            }}
            onCancel={() => setShowForm(false)}
          />
        </section>
      ) : null}

      {message ? <p role="alert" className="text-sm text-warning">{message}</p> : null}

      {tree.length === 0 ? (
        <p className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/60">
          {goals.length === 0 ? t("emptyAll") : t("emptyFiltered")}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">{tree.map(row)}</ul>
      )}

      <p className="text-[11px] text-foreground/45">
        {t("source")}: {sourceLabel} · {t("footer")}
      </p>
    </div>
  );
}
