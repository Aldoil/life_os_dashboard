"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { LanguageSummary } from "../types";
import { INPUT, PILL, PRIMARY } from "./ui";
import { useApi } from "./useApi";

export function LanguagesBoard({ languages, editable, demo }: { languages: LanguageSummary[]; editable: boolean; demo: boolean }) {
  const t = useTranslations("languages");
  const locale = useLocale();
  const { call, busy, message, setMessage } = useApi();
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const qs = demo ? "?demo=1" : "";

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setMessage(t("needName"));
    if (await call("POST", "/api/v1/languages", { name: name.trim() })) setName("");
  }

  return (
    <div className="flex flex-col gap-5">
      {editable ? (
        <form onSubmit={add} className="flex flex-wrap items-end gap-3 rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md">
          <label className="min-w-56 flex-1 text-xs text-foreground/60">
            {t("addLanguage")}
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={t("languagePlaceholder")} className={`${INPUT} mt-1`} />
          </label>
          <button type="submit" disabled={busy} className={PRIMARY}>+ {t("add")}</button>
        </form>
      ) : null}
      {message ? <p role="alert" className="text-sm text-danger">{message}</p> : null}
      {languages.length === 0 ? (
        <p className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/60">{t("emptyLanguages")}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {languages.map((l) => (
            <li key={l.id} className="flex flex-col gap-3 rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md">
              {renaming?.id === l.id ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (renaming.name.trim() && (await call("PATCH", `/api/v1/languages/${l.id}`, { name: renaming.name.trim() }))) setRenaming(null);
                  }}
                  className="flex gap-2"
                >
                  <input aria-label={t("languageName")} value={renaming.name} maxLength={60} onChange={(e) => setRenaming({ id: l.id, name: e.target.value })} className={INPUT} />
                  <button type="submit" disabled={busy} className={PILL}>{t("save")}</button>
                  <button type="button" onClick={() => setRenaming(null)} className={PILL}>{t("cancel")}</button>
                </form>
              ) : (
                <Link href={`/${locale}/languages/${l.id}${qs}`} className="text-2xl font-light tracking-tight hover:underline">{l.name}</Link>
              )}
              <dl className="grid grid-cols-3 gap-2 text-center">
                {[
                  [t("statWords"), String(l.wordCount)],
                  [t("statMastered"), l.masteredPercent == null ? "—" : `${l.masteredPercent}%`],
                  [t("statNotes"), String(l.noteCount)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-[10px] uppercase tracking-wider text-foreground/45">{label}</dt>
                    <dd className="text-xl font-light tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-auto flex flex-wrap gap-1.5">
                <Link href={`/${locale}/languages/${l.id}${qs}`} className={PILL}>🎲 {t("open")}</Link>
                {editable ? (
                  <>
                    <button type="button" onClick={() => setRenaming({ id: l.id, name: l.name })} className={PILL}>{t("rename")}</button>
                    {confirmId === l.id ? (
                      <button type="button" disabled={busy} onClick={async () => { await call("DELETE", `/api/v1/languages/${l.id}`); setConfirmId(null); }} className={`${PILL} text-danger`}>{t("confirmDeleteLanguage")}</button>
                    ) : (
                      <button type="button" onClick={() => setConfirmId(l.id)} className={`${PILL} text-danger`}>{t("delete")}</button>
                    )}
                  </>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
