"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { foldText } from "@/lib/text";
import { formatDate } from "@/features/sport/format";
import {
  activePreset,
  countByStatus,
  datePresetRange,
  distinctCategories,
  distinctPeople,
  distinctPlaces,
  filterTodos,
  isOverdue,
  normalizePeople,
  sortTodos,
  todoLabel,
} from "../todos";
import {
  DATE_PRESETS,
  TODO_PRIORITIES,
  TODO_RECURRENCES,
  type TodoFilters,
  type TodoItem,
  type TodoPriority,
  type TodoRecurrence,
  type TodoSort,
  type TodoStatusFilter,
} from "../types";

const INPUT =
  "w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm outline-none focus:border-accent";
const PILL = "rounded-full border border-white/10 px-3 py-1.5 text-xs transition-colors hover:bg-white/10";

type Payload = {
  title: string;
  description: string;
  people: string[];
  category: string;
  place: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: TodoPriority;
  goalId: string | null;
  recurrence: TodoRecurrence;
  durationMin: number | null;
};

function TodoForm({
  initial,
  goals,
  categories,
  people,
  busy,
  onSubmit,
  onCancel,
}: {
  initial?: TodoItem;
  goals: GoalOption[];
  categories: string[];
  people: string[];
  busy: boolean;
  onSubmit: (payload: Payload) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("planner");
  const [peopleText, setPeopleText] = useState(initial?.people.join(", ") ?? "");
  const [error, setError] = useState<string | null>(null);
  const selected = normalizePeople(peopleText.split(","));
  const suggestions = people.filter((p) => !selected.some((s) => foldText(s) === foldText(p)));

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    if (!text("title") && !text("description") && !text("place")) {
      setError(t("needContent"));
      return;
    }
    const duration = Number(text("durationMin"));
    if (text("durationMin") && (!Number.isInteger(duration) || duration < 5 || duration > 1440)) {
      setError(t("needDuration"));
      return;
    }
    setError(null);
    const hasDate = Boolean(text("dueDate"));
    onSubmit({
      recurrence: hasDate && (TODO_RECURRENCES as readonly string[]).includes(text("recurrence")) ? (text("recurrence") as TodoRecurrence) : "none",
      durationMin: hasDate && text("dueTime") && text("durationMin") ? duration : null,
      title: text("title"),
      description: text("description"),
      people: selected,
      category: text("category"),
      place: text("place"),
      dueDate: text("dueDate") || null,
      dueTime: text("dueDate") ? text("dueTime") || null : null,
      goalId: text("goalId") || null,
      priority: (TODO_PRIORITIES as readonly string[]).includes(text("priority")) ? (text("priority") as TodoPriority) : "normal",
    });
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label={initial ? t("editItem") : t("addItem")}>
      <label className="text-xs text-foreground/60 sm:col-span-2">
        {t("fieldTitle")}
        <input name="title" maxLength={160} defaultValue={initial?.title ?? ""} className={`${INPUT} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60 sm:col-span-2">
        {t("fieldDescription")}
        <textarea
          name="description"
          rows={3}
          maxLength={2000}
          defaultValue={initial?.description ?? ""}
          className={`${INPUT} mt-1 resize-y`}
        />
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldWith")}
        <input
          name="people"
          value={peopleText}
          onChange={(e) => setPeopleText(e.target.value)}
          placeholder={t("withPlaceholder")}
          className={`${INPUT} mt-1`}
        />
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldCategory")}
        <input name="category" maxLength={40} list="todo-categories" defaultValue={initial?.category ?? ""} className={`${INPUT} mt-1`} />
        <datalist id="todo-categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      {suggestions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-foreground/50 sm:col-span-2">
          <span>{t("knownPeople")}</span>
          {suggestions.map((name) => (
            <button
              key={name}
              type="button"
              className={PILL}
              onClick={() => setPeopleText([...selected, name].join(", "))}
            >
              + {name}
            </button>
          ))}
        </div>
      ) : null}
      <label className="text-xs text-foreground/60">
        {t("fieldPlace")}
        <input name="place" maxLength={160} defaultValue={initial?.place ?? ""} className={`${INPUT} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldDate")}
        <input name="dueDate" type="date" defaultValue={initial?.dueDate ?? ""} className={`${INPUT} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldTime")}
        <input name="dueTime" type="time" defaultValue={initial?.dueTime ?? ""} className={`${INPUT} mt-1`} />
        <span className="mt-1 block text-[11px] text-foreground/45">{t("timeHint")}</span>
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldDuration")}
        <input name="durationMin" type="number" min={5} max={1440} step={5} defaultValue={initial?.durationMin ?? ""} placeholder="60" className={`${INPUT} mt-1`} />
        <span className="mt-1 block text-[11px] text-foreground/45">{t("durationHint")}</span>
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldRecurrence")}
        <select name="recurrence" defaultValue={initial?.recurrence ?? "none"} className={`${INPUT} mt-1`}>
          {TODO_RECURRENCES.map((rule) => (
            <option key={rule} value={rule} className="text-slate-900">{t(`recurrence.${rule}`)}</option>
          ))}
        </select>
        <span className="mt-1 block text-[11px] text-foreground/45">{t("recurrenceHint")}</span>
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldPriority")}
        <select name="priority" defaultValue={initial?.priority ?? "normal"} className={`${INPUT} mt-1`}>
          {TODO_PRIORITIES.map((p) => (
            <option key={p} value={p} className="text-slate-900">{t(`priority.${p}`)}</option>
          ))}
        </select>
      </label>
      {goals.length > 0 || initial?.goalId ? (
        <label className="text-xs text-foreground/60">
          {t("fieldGoal")}
          <select name="goalId" defaultValue={initial?.goalId ?? ""} className={`${INPUT} mt-1`}>
            <option value="" className="text-slate-900">{t("noGoal")}</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id} className="text-slate-900">{g.title}</option>
            ))}
          </select>
        </label>
      ) : null}
      <p className="text-xs text-foreground/45 sm:col-span-2">{t("formHint")}</p>
      {error ? (
        <p role="alert" className="text-xs text-warning sm:col-span-2">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2 sm:col-span-2">
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white disabled:opacity-50"
        >
          {initial ? t("saveChanges") : t("add")}
        </button>
        <button type="button" onClick={onCancel} className={`${PILL} px-5 py-2 text-sm`}>
          {t("cancel")}
        </button>
      </div>
    </form>
  );
}

export type GoalOption = { id: string; title: string };

export function TodoBoard({
  items,
  goals = [],
  today,
  editable,
}: {
  items: TodoItem[];
  /** Active goals a to-do can be linked to. */
  goals?: GoalOption[];
  today: string;
  /** False in demo mode: nothing can be saved. */
  editable: boolean;
}) {
  const t = useTranslations("planner");
  const locale = useLocale();
  const router = useRouter();
  const [filters, setFilters] = useState<TodoFilters>({ status: "open", category: null, person: null, place: null, from: null, to: null });
  const [sort, setSort] = useState<TodoSort>("due");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const goalTitle = useMemo(() => new Map(goals.map((g) => [g.id, g.title])), [goals]);
  const categories = useMemo(() => distinctCategories(items), [items]);
  const people = useMemo(() => distinctPeople(items), [items]);
  const places = useMemo(() => distinctPlaces(items), [items]);
  const counts = useMemo(() => countByStatus(items), [items]);
  const visible = useMemo(() => sortTodos(filterTodos(items, filters), sort), [items, filters, sort]);
  const dateFiltered = filters.from != null || filters.to != null;
  const filtered = filters.category != null || filters.person != null || filters.place != null || filters.priority != null || dateFiltered;
  const preset = activePreset(filters, [...DATE_PRESETS], today);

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

  async function create(payload: Payload) {
    if (await call("POST", "/api/v1/planner/todos", payload)) setShowForm(false);
  }
  async function update(id: string, payload: Payload) {
    if (await call("PATCH", `/api/v1/planner/todos/${id}`, payload)) setEditingId(null);
  }
  const toggle = (item: TodoItem) =>
    call("PATCH", `/api/v1/planner/todos/${item.id}`, { status: item.status === "done" ? "todo" : "done" });
  const toggleProgress = (item: TodoItem) =>
    call("PATCH", `/api/v1/planner/todos/${item.id}`, { status: item.status === "in_progress" ? "todo" : "in_progress" });
  async function remove(id: string) {
    if (await call("DELETE", `/api/v1/planner/todos/${id}`)) setConfirmId(null);
  }

  const statusTabs: Array<[TodoStatusFilter, string, number]> = [
    ["open", t("statusOpen"), counts.open],
    ["in_progress", t("statusInProgress"), counts.inProgress],
    ["done", t("statusDone"), counts.done],
    ["all", t("statusAll"), counts.all],
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t("statusFilter")} className="inline-flex rounded-full border border-white/10 bg-white/[0.04] p-1 text-sm">
          {statusTabs.map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filters.status === key}
              onClick={() => setFilters({ ...filters, status: key })}
              className={`rounded-full px-4 py-1.5 transition-colors ${
                filters.status === key ? "bg-white/90 text-slate-900" : "text-foreground/70 hover:bg-white/10"
              }`}
            >
              {label} <span className="tabular-nums opacity-60">{count}</span>
            </button>
          ))}
        </div>
        {editable ? (
          <button
            type="button"
            onClick={() => {
              setShowForm((open) => !open);
              setEditingId(null);
            }}
            className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white"
          >
            {showForm ? t("cancel") : `+ ${t("addItem")}`}
          </button>
        ) : null}
      </div>

      {showForm && editable ? (
        <section className="rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md">
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/55">{t("addItem")}</h2>
          <TodoForm goals={goals} categories={categories} people={people} busy={busy} onSubmit={create} onCancel={() => setShowForm(false)} />
        </section>
      ) : null}

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-xs uppercase tracking-wider text-foreground/45">{t("filters")}</span>
          {categories.length > 0 ? (
            <select
              aria-label={t("fieldCategory")}
              value={filters.category ?? ""}
              onChange={(e) => setFilters({ ...filters, category: e.target.value || null })}
              className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs outline-none"
            >
              <option value="" className="text-slate-900">{t("allCategories")}</option>
              {categories.map((c) => (
                <option key={c} value={c} className="text-slate-900">{c}</option>
              ))}
            </select>
          ) : null}
          {people.length > 0 ? (
            <select
              aria-label={t("fieldWith")}
              value={filters.person ?? ""}
              onChange={(e) => setFilters({ ...filters, person: e.target.value || null })}
              className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs outline-none"
            >
              <option value="" className="text-slate-900">{t("allPeople")}</option>
              {people.map((p) => (
                <option key={p} value={p} className="text-slate-900">{p}</option>
              ))}
            </select>
          ) : null}
          {places.length > 0 ? (
            <select
              aria-label={t("fieldPlace")}
              value={filters.place ?? ""}
              onChange={(e) => setFilters({ ...filters, place: e.target.value || null })}
              className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs outline-none"
            >
              <option value="" className="text-slate-900">{t("allPlaces")}</option>
              {places.map((p) => (
                <option key={p} value={p} className="text-slate-900">{p}</option>
              ))}
            </select>
          ) : null}
          <select
            aria-label={t("fieldPriority")}
            value={filters.priority ?? ""}
            onChange={(e) => setFilters({ ...filters, priority: (e.target.value || null) as TodoPriority | null })}
            className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs outline-none"
          >
            <option value="" className="text-slate-900">{t("allPriorities")}</option>
            {TODO_PRIORITIES.map((p) => (
              <option key={p} value={p} className="text-slate-900">{t(`priority.${p}`)}</option>
            ))}
          </select>
          <select
            aria-label={t("sortBy")}
            value={sort}
            onChange={(e) => setSort(e.target.value as TodoSort)}
            className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs outline-none"
          >
            <option value="due" className="text-slate-900">{t("sortDue")}</option>
            <option value="priority" className="text-slate-900">{t("sortPriority")}</option>
          </select>
          {filtered ? (
            <button
              type="button"
              className={PILL}
              onClick={() => setFilters({ ...filters, category: null, person: null, place: null, priority: null, from: null, to: null })}
            >
              {t("clearFilters")}
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs" role="group" aria-label={t("dateFilter")}>
          <span className="uppercase tracking-wider text-foreground/45">{t("fieldDate")}</span>
          {DATE_PRESETS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={preset === key}
              onClick={() =>
                setFilters(
                  preset === key
                    ? { ...filters, from: null, to: null }
                    : { ...filters, ...datePresetRange(key, today) },
                )
              }
              className={`${PILL} ${preset === key ? "border-white/40 bg-white/90 text-slate-900 hover:bg-white" : ""}`}
            >
              {t(`preset.${key}`)}
            </button>
          ))}
          <label className="ml-1 flex items-center gap-1.5 text-foreground/60">
            {t("dateFrom")}
            <input
              type="date"
              value={filters.from ?? ""}
              max={filters.to ?? undefined}
              onChange={(e) => setFilters({ ...filters, from: e.target.value || null })}
              className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs outline-none"
            />
          </label>
          <label className="flex items-center gap-1.5 text-foreground/60">
            {t("dateTo")}
            <input
              type="date"
              value={filters.to ?? ""}
              min={filters.from ?? undefined}
              onChange={(e) => setFilters({ ...filters, to: e.target.value || null })}
              className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs outline-none"
            />
          </label>
          {dateFiltered ? <span className="text-foreground/45">{t("dateFilterNote")}</span> : null}
        </div>
      </div>

      {message ? (
        <p role="alert" className="text-sm text-warning">
          {message}
        </p>
      ) : null}

      {visible.length === 0 ? (
        <p className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/60">
          {items.length === 0 ? t("emptyAll") : t("emptyFiltered")}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((item) => {
            const done = item.status === "done";
            const overdue = isOverdue(item, today);
            if (editingId === item.id && editable) {
              return (
                <li key={item.id} className="rounded-3xl border border-white/20 bg-white/[0.08] p-5 backdrop-blur-md">
                  <TodoForm
                    initial={item}
                    goals={goals}
                    categories={categories}
                    people={people}
                    busy={busy}
                    onSubmit={(payload) => update(item.id, payload)}
                    onCancel={() => setEditingId(null)}
                  />
                </li>
              );
            }
            return (
              <li
                key={item.id}
                className={`flex gap-3 rounded-3xl border border-white/10 bg-white/[0.05] p-4 backdrop-blur-md ${done ? "opacity-60" : ""}`}
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={done}
                  aria-label={`${done ? t("markUndone") : t("markDone")}: ${todoLabel(item)}`}
                  disabled={!editable || busy}
                  onClick={() => toggle(item)}
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs transition-colors disabled:cursor-not-allowed ${
                    done ? "border-white/80 bg-white/90 text-slate-900" : "border-white/35 hover:bg-white/15"
                  }`}
                >
                  {done ? "✓" : ""}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-medium ${done ? "line-through" : ""}`}>
                    {todoLabel(item)}
                    {item.status === "in_progress" ? (
                      <span className="ml-2 rounded-full border border-accent/50 px-2 py-0.5 align-middle text-[10px] uppercase tracking-wider text-accent">
                        {t("statusInProgress")}
                      </span>
                    ) : null}
                    {item.priority !== "normal" && !done ? (
                      <span
                        className={`ml-2 rounded-full border px-2 py-0.5 align-middle text-[10px] uppercase tracking-wider ${
                          item.priority === "high" ? "border-warning/60 text-warning" : "border-white/20 text-foreground/50"
                        }`}
                      >
                        {t(`priority.${item.priority}`)}
                      </span>
                    ) : null}
                  </p>
                  {item.description && item.title ? (
                    <p className="mt-1 whitespace-pre-line text-sm text-foreground/65">{item.description}</p>
                  ) : null}
                  <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-foreground/60">
                    {item.dueDate ? (
                      <span className={overdue ? "text-warning" : undefined}>
                        📅 {formatDate(item.dueDate, locale, "long")}{item.dueTime ? `, ${item.dueTime}` : ""}
                        {overdue ? ` · ${t("overdue")}` : ""}
                      </span>
                    ) : null}
                    {item.place && item.title ? <span>📍 {item.place}</span> : null}
                    {item.people.length ? <span>👥 {item.people.join(", ")}</span> : null}
                    {item.category ? <span>🏷 {item.category}</span> : null}
                    {item.recurrence !== "none" ? <span>🔁 {t(`recurrence.${item.recurrence}`)}</span> : null}
                    {item.goalId && goalTitle.get(item.goalId) ? <span>🎯 {goalTitle.get(item.goalId)}</span> : null}
                    {done && item.completedAt ? (
                      <span>
                        ✓ {t("doneOn", { date: formatDate(item.completedAt.slice(0, 10), locale, "long") })}
                      </span>
                    ) : null}
                  </p>
                </div>
                {editable ? (
                  <div className="flex shrink-0 items-start gap-1.5">
                    {confirmId === item.id ? (
                      <>
                        <button type="button" disabled={busy} onClick={() => remove(item.id)} className={`${PILL} border-warning/50 text-warning`}>
                          {t("confirmDelete")}
                        </button>
                        <button type="button" onClick={() => setConfirmId(null)} className={PILL}>
                          {t("cancel")}
                        </button>
                      </>
                    ) : (
                      <>
                        {!done ? (
                          <button type="button" disabled={busy} onClick={() => toggleProgress(item)} className={PILL}>
                            {item.status === "in_progress" ? t("stopProgress") : t("startProgress")}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setShowForm(false);
                          }}
                          className={PILL}
                        >
                          {t("edit")}
                        </button>
                        <button type="button" onClick={() => setConfirmId(item.id)} className={PILL}>
                          {t("delete")}
                        </button>
                      </>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
