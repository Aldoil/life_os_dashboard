"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { foldText } from "@/lib/text";
import { formatDate } from "@/features/sport/format";
import {
  countByMealType,
  distinctTags,
  filterRecipes,
  formatMinutes,
  parseIngredientText,
  shoppingList,
  sortRecipes,
} from "../recipes";
import { MEAL_EMOJI, MEAL_TYPES, type MealType, type Recipe, type RecipeDraft, type RecipeFilters } from "../types";

const INPUT =
  "w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm outline-none focus:border-accent";
const PILL = "rounded-full border border-white/10 px-3 py-1.5 text-xs transition-colors hover:bg-white/10";
const TIME_LIMITS = [15, 30, 60] as const;

type Payload = {
  title: string;
  sourceUrl: string;
  imageUrl: string;
  mealType: MealType;
  tags: string[];
  ingredients: string[];
  instructions: string;
  notes: string;
  servings: number | null;
  totalMinutes: number | null;
  rating: number | null;
  favorite: boolean;
  plannedDate: string | null;
};

function toNumber(value: string): number | null {
  const n = Number(value);
  return value.trim() && Number.isInteger(n) && n > 0 ? n : null;
}

function Thumb({ url, className }: { url: string | null; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) return null;
  // Hotlinked preview of the address stored with the recipe; no copy is kept.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={className} />;
}

function RecipeForm({
  initial,
  tags,
  busy,
  onSubmit,
  onCancel,
}: {
  initial?: Recipe;
  tags: string[];
  busy: boolean;
  onSubmit: (payload: Payload) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("recipes");
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? "");
  const [mealType, setMealType] = useState<MealType>(initial?.mealType ?? "other");
  const [tagsText, setTagsText] = useState(initial?.tags.join(", ") ?? "");
  const [ingredientsText, setIngredientsText] = useState(initial?.ingredients.join("\n") ?? "");
  const [instructions, setInstructions] = useState(initial?.instructions ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [servings, setServings] = useState(initial?.servings?.toString() ?? "");
  const [minutes, setMinutes] = useState(initial?.totalMinutes?.toString() ?? "");
  const [plannedDate, setPlannedDate] = useState(initial?.plannedDate ?? "");
  const [rating, setRating] = useState<number | null>(initial?.rating ?? null);
  const [favorite, setFavorite] = useState(initial?.favorite ?? false);
  const [importing, setImporting] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedTags = tagsText.split(",").map((s) => s.trim()).filter(Boolean);
  const suggestions = tags.filter((tag) => !selectedTags.some((s) => foldText(s) === foldText(tag)));

  async function runImport() {
    setNote(null);
    setError(null);
    if (!sourceUrl.trim()) {
      setError(t("needLink"));
      return;
    }
    setImporting(true);
    try {
      const response = await fetch("/api/v1/recipes/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: sourceUrl.trim() }),
      });
      const body = (await response.json()) as { data?: RecipeDraft; error?: { messageKey?: string } };
      if (!response.ok || !body.data) {
        const code = body.error?.messageKey?.replace("recipes.import.", "") ?? "fetch_failed";
        setError(t(`import.${code}` as never));
        return;
      }
      const d = body.data;
      if (d.title) setTitle(d.title);
      if (d.imageUrl) setImageUrl(d.imageUrl);
      if (d.mealType) setMealType(d.mealType);
      if (d.tags.length) setTagsText(d.tags.join(", "));
      if (d.ingredients.length) setIngredientsText(d.ingredients.join("\n"));
      if (d.instructions) setInstructions(d.instructions);
      if (d.servings) setServings(String(d.servings));
      if (d.totalMinutes) setMinutes(String(d.totalMinutes));
      setNote(t(`import.found.${d.found}`));
    } catch {
      setError(t("import.fetch_failed"));
    } finally {
      setImporting(false);
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setError(t("needTitle"));
      return;
    }
    setError(null);
    onSubmit({
      title: title.trim(),
      sourceUrl: sourceUrl.trim(),
      imageUrl: imageUrl.trim(),
      mealType,
      tags: selectedTags,
      ingredients: parseIngredientText(ingredientsText),
      instructions: instructions.trim(),
      notes: notes.trim(),
      servings: toNumber(servings),
      totalMinutes: toNumber(minutes),
      rating,
      favorite,
      plannedDate: plannedDate || null,
    });
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label={initial ? t("editRecipe") : t("addRecipe")}>
      <div className="sm:col-span-2">
        <label className="text-xs text-foreground/60">
          {t("fieldLink")}
          <div className="mt-1 flex gap-2">
            <input
              name="sourceUrl"
              type="url"
              inputMode="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://"
              className={INPUT}
            />
            <button type="button" disabled={importing || busy} onClick={runImport} className={`${PILL} shrink-0 px-4 text-sm`}>
              {importing ? t("importing") : t("importFromLink")}
            </button>
          </div>
        </label>
        <p className="mt-1 text-xs text-foreground/45">{t("importHint")}</p>
        {note ? <p role="status" className="mt-1 text-xs text-foreground/70">{note}</p> : null}
      </div>
      <label className="text-xs text-foreground/60 sm:col-span-2">
        {t("fieldTitle")}
        <input name="title" required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} className={`${INPUT} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldMealType")}
        <select name="mealType" value={mealType} onChange={(e) => setMealType(e.target.value as MealType)} className={`${INPUT} mt-1`}>
          {MEAL_TYPES.map((m) => (
            <option key={m} value={m}>
              {MEAL_EMOJI[m]} {t(`meal.${m}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldTags")}
        <input name="tags" value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder={t("tagsPlaceholder")} className={`${INPUT} mt-1`} />
      </label>
      {suggestions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-foreground/50 sm:col-span-2">
          <span>{t("knownTags")}</span>
          {suggestions.map((tag) => (
            <button key={tag} type="button" className={PILL} onClick={() => setTagsText([...selectedTags, tag].join(", "))}>
              + {tag}
            </button>
          ))}
        </div>
      ) : null}
      <label className="text-xs text-foreground/60 sm:col-span-2">
        {t("fieldIngredients")}
        <textarea name="ingredients" rows={5} value={ingredientsText} onChange={(e) => setIngredientsText(e.target.value)} placeholder={t("ingredientsPlaceholder")} className={`${INPUT} mt-1 resize-y`} />
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldServings")}
        <input name="servings" type="number" min={1} max={100} value={servings} onChange={(e) => setServings(e.target.value)} className={`${INPUT} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldMinutes")}
        <input name="minutes" type="number" min={1} max={10080} value={minutes} onChange={(e) => setMinutes(e.target.value)} className={`${INPUT} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldPlanned")}
        <input name="plannedDate" type="date" value={plannedDate} onChange={(e) => setPlannedDate(e.target.value)} className={`${INPUT} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldImage")}
        <input name="imageUrl" type="url" inputMode="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://" className={`${INPUT} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60 sm:col-span-2">
        {t("fieldInstructions")}
        <textarea name="instructions" rows={4} maxLength={10000} value={instructions} onChange={(e) => setInstructions(e.target.value)} className={`${INPUT} mt-1 resize-y`} />
      </label>
      <label className="text-xs text-foreground/60 sm:col-span-2">
        {t("fieldNotes")}
        <textarea name="notes" rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${INPUT} mt-1 resize-y`} />
      </label>
      <div className="flex flex-wrap items-center gap-4 text-xs text-foreground/60 sm:col-span-2">
        <span className="flex items-center gap-1" role="group" aria-label={t("fieldRating")}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-label={`${n}`}
              aria-pressed={rating != null && n <= rating}
              onClick={() => setRating(rating === n ? null : n)}
              className={`text-lg leading-none ${rating != null && n <= rating ? "text-white" : "text-white/25"}`}
            >
              ★
            </button>
          ))}
        </span>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={favorite} onChange={(e) => setFavorite(e.target.checked)} />
          {t("fieldFavorite")}
        </label>
      </div>
      {error ? <p role="alert" className="text-xs text-warning sm:col-span-2">{error}</p> : null}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={busy} className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white disabled:opacity-50">
          {initial ? t("saveChanges") : t("add")}
        </button>
        <button type="button" onClick={onCancel} className={`${PILL} px-5 py-2 text-sm`}>
          {t("cancel")}
        </button>
      </div>
    </form>
  );
}

export function RecipeBoard({
  recipes,
  today,
  editable,
}: {
  recipes: Recipe[];
  today: string;
  /** False in demo mode: nothing can be saved. */
  editable: boolean;
}) {
  const t = useTranslations("recipes");
  const locale = useLocale();
  const router = useRouter();
  const [filters, setFilters] = useState<RecipeFilters>({ mealType: null, tag: null, favoritesOnly: false, plannedOnly: false, query: "", maxMinutes: null });
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [showList, setShowList] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const tags = useMemo(() => distinctTags(recipes), [recipes]);
  const counts = useMemo(() => countByMealType(recipes), [recipes]);
  const visible = useMemo(() => sortRecipes(filterRecipes(recipes, filters, today), today), [recipes, filters, today]);
  const groceries = useMemo(() => shoppingList(recipes, today, 7), [recipes, today]);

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

  const patch = (id: string, body: unknown) => call("PATCH", `/api/v1/recipes/${id}`, body);

  async function copyList() {
    const text = groceries.map((g) => `- ${g.line}${g.count > 1 ? ` (×${g.count})` : ""}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const chip = (active: boolean) =>
    `${PILL} ${active ? "border-white/70 bg-white/90 text-slate-900 hover:bg-white" : "text-foreground/70"}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t("mealFilter")} className="flex flex-wrap gap-1.5">
          <button type="button" aria-pressed={filters.mealType === null} onClick={() => setFilters({ ...filters, mealType: null })} className={chip(filters.mealType === null)}>
            {t("allMeals")} <span className="tabular-nums opacity-60">{recipes.length}</span>
          </button>
          {MEAL_TYPES.filter((m) => counts[m]).map((m) => (
            <button key={m} type="button" aria-pressed={filters.mealType === m} onClick={() => setFilters({ ...filters, mealType: filters.mealType === m ? null : m })} className={chip(filters.mealType === m)}>
              {MEAL_EMOJI[m]} {t(`meal.${m}`)} <span className="tabular-nums opacity-60">{counts[m]}</span>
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
            {showForm ? t("cancel") : `+ ${t("addRecipe")}`}
          </button>
        ) : null}
      </div>

      {showForm && editable ? (
        <section className="rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md">
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/60">{t("addRecipe")}</h2>
          <RecipeForm
            tags={tags}
            busy={busy}
            onSubmit={async (payload) => {
              if (await call("POST", "/api/v1/recipes", payload)) setShowForm(false);
            }}
            onCancel={() => setShowForm(false)}
          />
        </section>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 rounded-3xl border border-white/10 bg-white/[0.04] p-3 text-xs">
        <input
          type="search"
          aria-label={t("search")}
          placeholder={t("search")}
          value={filters.query}
          onChange={(e) => setFilters({ ...filters, query: e.target.value })}
          className="min-w-40 flex-1 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs outline-none focus:border-accent"
        />
        <select
          aria-label={t("tagFilter")}
          value={filters.tag ?? ""}
          onChange={(e) => setFilters({ ...filters, tag: e.target.value || null })}
          className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs outline-none"
        >
          <option value="">{t("allTags")}</option>
          {tags.map((tag) => (
            <option key={tag} value={tag}>{tag}</option>
          ))}
        </select>
        {TIME_LIMITS.map((limit) => (
          <button key={limit} type="button" aria-pressed={filters.maxMinutes === limit} onClick={() => setFilters({ ...filters, maxMinutes: filters.maxMinutes === limit ? null : limit })} className={chip(filters.maxMinutes === limit)}>
            ⏱ ≤ {limit} min
          </button>
        ))}
        <button type="button" aria-pressed={filters.favoritesOnly} onClick={() => setFilters({ ...filters, favoritesOnly: !filters.favoritesOnly })} className={chip(filters.favoritesOnly)}>
          ★ {t("favorites")}
        </button>
        <button type="button" aria-pressed={filters.plannedOnly} onClick={() => setFilters({ ...filters, plannedOnly: !filters.plannedOnly })} className={chip(filters.plannedOnly)}>
          📅 {t("plannedOnly")}
        </button>
        <button type="button" aria-expanded={showList} onClick={() => setShowList((v) => !v)} className={chip(showList)}>
          🛒 {t("shoppingList")}
        </button>
      </div>

      {showList ? (
        <section className="rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md" aria-label={t("shoppingList")}>
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/60">{t("shoppingList")}</h2>
          <p className="mt-1 text-xs text-foreground/50">{t("shoppingHint")}</p>
          {groceries.length === 0 ? (
            <p className="mt-3 text-sm text-foreground/60">{t("shoppingEmpty")}</p>
          ) : (
            <>
              <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                {groceries.map((g) => (
                  <li key={foldText(g.line)}>
                    {g.line}
                    {g.count > 1 ? <span className="text-foreground/50"> ×{g.count}</span> : null}
                  </li>
                ))}
              </ul>
              <button type="button" onClick={copyList} className={`${PILL} mt-3`}>
                {copied ? t("copied") : t("copyList")}
              </button>
            </>
          )}
        </section>
      ) : null}

      {message ? <p role="alert" className="text-sm text-warning">{message}</p> : null}

      {visible.length === 0 ? (
        <p className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/60">
          {recipes.length === 0 ? t("emptyAll") : t("emptyFiltered")}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {visible.map((recipe) => {
            const expanded = openId === recipe.id;
            const time = formatMinutes(recipe.totalMinutes);
            if (editingId === recipe.id && editable) {
              return (
                <li key={recipe.id} className="rounded-3xl border border-white/20 bg-white/[0.08] p-5 backdrop-blur-md md:col-span-2">
                  <RecipeForm
                    initial={recipe}
                    tags={tags}
                    busy={busy}
                    onSubmit={async (payload) => {
                      if (await patch(recipe.id, payload)) setEditingId(null);
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                </li>
              );
            }
            return (
              <li key={recipe.id} className="flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/[0.05] backdrop-blur-md">
                <Thumb url={recipe.imageUrl} className="h-40 w-full object-cover" />
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-medium">
                      <span aria-hidden>{MEAL_EMOJI[recipe.mealType]} </span>
                      {recipe.title}
                    </h3>
                    <button
                      type="button"
                      aria-pressed={recipe.favorite}
                      aria-label={`${t("fieldFavorite")}: ${recipe.title}`}
                      disabled={!editable || busy}
                      onClick={() => patch(recipe.id, { favorite: !recipe.favorite })}
                      className={`text-lg leading-none disabled:cursor-not-allowed ${recipe.favorite ? "text-white" : "text-white/25 hover:text-white/60"}`}
                    >
                      ★
                    </button>
                  </div>
                  <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-foreground/60">
                    <span>{t(`meal.${recipe.mealType}`)}</span>
                    {time ? <span>⏱ {time}</span> : null}
                    {recipe.servings ? <span>👥 {t("servings", { count: recipe.servings })}</span> : null}
                    {recipe.rating ? <span aria-label={t("ratingLabel", { n: recipe.rating })}>{"★".repeat(recipe.rating)}</span> : null}
                    {recipe.plannedDate ? <span>📅 {formatDate(recipe.plannedDate, locale, "long")}</span> : null}
                    {recipe.lastCookedOn ? <span>✓ {t("cookedOn", { date: formatDate(recipe.lastCookedOn, locale, "long") })}</span> : null}
                  </p>
                  {recipe.tags.length ? (
                    <p className="flex flex-wrap gap-1.5 text-xs text-foreground/60">
                      {recipe.tags.map((tag) => (
                        <span key={tag} className="rounded-full border border-white/10 px-2 py-0.5">{tag}</span>
                      ))}
                    </p>
                  ) : null}
                  {recipe.notes ? <p className="whitespace-pre-line text-xs text-foreground/65">{recipe.notes}</p> : null}
                  {expanded ? (
                    <div className="flex flex-col gap-3 text-sm">
                      {recipe.ingredients.length ? (
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/60">{t("fieldIngredients")}</p>
                          <ul className="mt-1 list-inside list-disc text-foreground/80">
                            {recipe.ingredients.map((line) => (
                              <li key={line}>{line}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {recipe.instructions ? (
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/60">{t("fieldInstructions")}</p>
                          <p className="mt-1 whitespace-pre-line text-foreground/80">{recipe.instructions}</p>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                    {recipe.ingredients.length || recipe.instructions ? (
                      <button type="button" aria-expanded={expanded} onClick={() => setOpenId(expanded ? null : recipe.id)} className={PILL}>
                        {expanded ? t("hideDetails") : t("showDetails")}
                      </button>
                    ) : null}
                    {recipe.sourceUrl ? (
                      <a href={recipe.sourceUrl} target="_blank" rel="noopener noreferrer" className={PILL}>
                        {t("openLink")} ↗
                      </a>
                    ) : null}
                    {editable ? (
                      confirmId === recipe.id ? (
                        <>
                          <button type="button" disabled={busy} onClick={async () => { if (await call("DELETE", `/api/v1/recipes/${recipe.id}`)) setConfirmId(null); }} className={`${PILL} border-warning/50 text-warning`}>
                            {t("confirmDelete")}
                          </button>
                          <button type="button" onClick={() => setConfirmId(null)} className={PILL}>{t("cancel")}</button>
                        </>
                      ) : (
                        <>
                          <button type="button" disabled={busy} onClick={() => patch(recipe.id, { lastCookedOn: today, plannedDate: null })} className={PILL}>
                            {t("markCooked")}
                          </button>
                          <button type="button" onClick={() => { setEditingId(recipe.id); setShowForm(false); }} className={PILL}>{t("edit")}</button>
                          <button type="button" onClick={() => setConfirmId(recipe.id)} className={PILL}>{t("delete")}</button>
                        </>
                      )
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
