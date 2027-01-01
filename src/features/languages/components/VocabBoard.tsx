"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { foldText } from "@/lib/text";
import { MAX_IMPORT_CHARS, parseVocabText, type ParseResult } from "../import-parse";
import { MASTERED_BOX } from "../srs";
import type { Word } from "../types";
import { INPUT, PILL, PRIMARY } from "./ui";
import { useApi } from "./useApi";

const PAGE = 100;
const ACCEPT = ".txt,.csv,.tsv,.md,.json,text/plain,text/csv,text/tab-separated-values,application/json";

export function VocabBoard({ words, languageId, editable }: { words: Word[]; languageId: string; editable: boolean }) {
  const t = useTranslations("languages.vocab");
  const { call, busy, message, setMessage } = useApi();
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [draft, setDraft] = useState({ term: "", translation: "", example: "" });
  const [editing, setEditing] = useState<{ id: string; term: string; translation: string; example: string } | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<ParseResult | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const base = `/api/v1/languages/${languageId}/words`;

  const visible = useMemo(() => {
    const q = foldText(query.trim());
    return q ? words.filter((w) => foldText(w.term).includes(q) || foldText(w.translation).includes(q)) : words;
  }, [words, query]);

  async function addWord(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.term.trim() || !draft.translation.trim()) return setMessage(t("needBoth"));
    if (await call("POST", base, { term: draft.term, translation: draft.translation, example: draft.example || null })) setDraft({ term: "", translation: "", example: "" });
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_IMPORT_CHARS) return setMessage(t("fileTooLarge"));
    setText(await file.text());
    setPreview(null);
    setReport(null);
  }

  async function commitImport() {
    if (!preview || preview.rows.length === 0) return;
    const response = await call("POST", `${base}/import`, { items: preview.rows });
    if (!response) return;
    const body = (await response.json().catch(() => null)) as { data?: { imported: number; duplicates: number } } | null;
    setReport(t("imported", { imported: body?.data?.imported ?? 0, duplicates: body?.data?.duplicates ?? 0 }));
    setPreview(null);
    setText("");
  }

  const boxLabel = (w: Word) => (w.seenCount === 0 ? t("levelNew") : w.box >= MASTERED_BOX ? t("levelKnown", { box: w.box }) : t("levelLearning", { box: w.box }));

  return (
    <div className="flex flex-col gap-5">
      {editable ? (
        <section className="rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/55">{t("addTitle")}</h2>
          <form onSubmit={addWord} className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
            <input aria-label={t("term")} placeholder={t("term")} maxLength={200} value={draft.term} onChange={(e) => setDraft({ ...draft, term: e.target.value })} className={INPUT} />
            <input aria-label={t("translation")} placeholder={t("translation")} maxLength={300} value={draft.translation} onChange={(e) => setDraft({ ...draft, translation: e.target.value })} className={INPUT} />
            <input aria-label={t("example")} placeholder={t("example")} maxLength={500} value={draft.example} onChange={(e) => setDraft({ ...draft, example: e.target.value })} className={INPUT} />
            <button type="submit" disabled={busy} className={PRIMARY}>+ {t("add")}</button>
          </form>
          <div className="mt-3">
            <button type="button" onClick={() => setShowImport((o) => !o)} className={PILL}>{showImport ? t("hideImport") : t("importToggle")}</button>
          </div>
          {showImport ? (
            <div className="mt-3 flex flex-col gap-3 border-t border-white/10 pt-3">
              <p className="text-xs text-foreground/60">{t("importHelp")}</p>
              <textarea aria-label={t("importText")} rows={6} value={text} onChange={(e) => { setText(e.target.value); setPreview(null); setReport(null); }} placeholder={t("importPlaceholder")} className={`${INPUT} font-mono text-xs`} />
              <div className="flex flex-wrap items-center gap-3">
                <label className={`${PILL} cursor-pointer`}>
                  {t("chooseFile")}
                  <input type="file" accept={ACCEPT} className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
                </label>
                <button type="button" disabled={!text.trim() || text.length > MAX_IMPORT_CHARS} onClick={() => setPreview(parseVocabText(text))} className={PILL}>{t("preview")}</button>
              </div>
              {preview ? (
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-sm">
                  <p>{t("previewSummary", { rows: preview.rows.length, skipped: preview.skipped.length, delimiter: t(`delimiter.${preview.delimiter}`) })}</p>
                  {preview.rows.length > 0 ? (
                    <ul className="mt-2 max-h-56 overflow-y-auto text-xs text-foreground/75">
                      {preview.rows.slice(0, 200).map((r, i) => (
                        <li key={i}>{r.term} <span className="text-foreground/45">→</span> {r.translation}{r.example ? <span className="text-foreground/45"> · {r.example}</span> : null}</li>
                      ))}
                      {preview.rows.length > 200 ? <li className="text-foreground/45">{t("andMore", { count: preview.rows.length - 200 })}</li> : null}
                    </ul>
                  ) : null}
                  {preview.skipped.length > 0 ? (
                    <details className="mt-2 text-xs text-warning">
                      <summary className="cursor-pointer">{t("skippedLines", { count: preview.skipped.length })}</summary>
                      <ul className="mt-1 max-h-40 overflow-y-auto">
                        {preview.skipped.slice(0, 100).map((s) => <li key={`${s.line}-${s.reason}`}>{t("lineNo", { line: s.line })}: {t(`skip.${s.reason}`)} — {s.text}</li>)}
                      </ul>
                    </details>
                  ) : null}
                  <button type="button" disabled={busy || preview.rows.length === 0} onClick={commitImport} className={`${PRIMARY} mt-3`}>{t("importN", { count: preview.rows.length })}</button>
                </div>
              ) : null}
            </div>
          ) : null}
          {report ? <p role="status" className="mt-3 text-sm text-foreground/80">{report}</p> : null}
        </section>
      ) : null}
      {message ? <p role="alert" className="text-sm text-danger">{message}</p> : null}

      <div className="flex flex-wrap items-center gap-3">
        <input type="search" aria-label={t("search")} placeholder={t("search")} value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} className={`${INPUT} max-w-64`} />
        <p className="text-xs text-foreground/55">{t("count", { shown: visible.length, total: words.length })}</p>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/60">{words.length === 0 ? t("empty") : t("noMatches")}</p>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-white/10 bg-white/[0.05] p-2 backdrop-blur-md">
          <table className="w-full min-w-[36rem] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-foreground/45">
                <th className="px-3 py-2 font-normal">{t("term")}</th>
                <th className="px-3 py-2 font-normal">{t("translation")}</th>
                <th className="px-3 py-2 font-normal">{t("level")}</th>
                <th className="px-3 py-2 font-normal">{t("answers")}</th>
                {editable ? <th className="px-3 py-2" /> : null}
              </tr>
            </thead>
            <tbody>
              {visible.slice(0, limit).map((w) =>
                editing?.id === w.id ? (
                  <tr key={w.id} className="border-t border-white/5">
                    <td className="px-2 py-1"><input aria-label={t("term")} value={editing.term} maxLength={200} onChange={(e) => setEditing({ ...editing, term: e.target.value })} className={INPUT} /></td>
                    <td className="px-2 py-1"><input aria-label={t("translation")} value={editing.translation} maxLength={300} onChange={(e) => setEditing({ ...editing, translation: e.target.value })} className={INPUT} /></td>
                    <td className="px-2 py-1" colSpan={2}><input aria-label={t("example")} placeholder={t("example")} value={editing.example} maxLength={500} onChange={(e) => setEditing({ ...editing, example: e.target.value })} className={INPUT} /></td>
                    <td className="whitespace-nowrap px-2 py-1 text-right">
                      <button type="button" disabled={busy} onClick={async () => { if (await call("PATCH", `${base}/${w.id}`, { term: editing.term, translation: editing.translation, example: editing.example || null })) setEditing(null); }} className={PILL}>{t("save")}</button>{" "}
                      <button type="button" onClick={() => setEditing(null)} className={PILL}>{t("cancel")}</button>
                    </td>
                  </tr>
                ) : (
                  <tr key={w.id} className="border-t border-white/5 align-top">
                    <td className="px-3 py-2">{w.term}{w.example ? <span className="block text-xs italic text-foreground/45">{w.example}</span> : null}</td>
                    <td className="px-3 py-2 text-foreground/80">{w.translation}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-foreground/65">{boxLabel(w)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs tabular-nums text-foreground/55">{w.seenCount === 0 ? "—" : `${w.knownCount}/${w.seenCount}`}</td>
                    {editable ? (
                      <td className="whitespace-nowrap px-3 py-2 text-right">
                        <button type="button" onClick={() => setEditing({ id: w.id, term: w.term, translation: w.translation, example: w.example ?? "" })} className={PILL} aria-label={`${t("edit")}: ${w.term}`}>✎</button>{" "}
                        <button type="button" disabled={busy} onClick={() => window.confirm(t("confirmDelete", { term: w.term })) && call("DELETE", `${base}/${w.id}`)} className={`${PILL} text-danger`} aria-label={`${t("delete")}: ${w.term}`}>✕</button>
                      </td>
                    ) : null}
                  </tr>
                ),
              )}
            </tbody>
          </table>
          {visible.length > limit ? (
            <div className="p-3"><button type="button" onClick={() => setLimit((l) => l + PAGE)} className={PILL}>{t("showMore", { count: Math.min(PAGE, visible.length - limit) })}</button></div>
          ) : null}
        </div>
      )}
    </div>
  );
}
