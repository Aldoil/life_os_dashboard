"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { NoteSection, StudyNote } from "../types";
import { INPUT, PILL, PRIMARY } from "./ui";
import { useApi } from "./useApi";

/** Grammar (tenses) and free notes share one simple title + text list. */
export function NotesBoard({ notes, section, languageId, editable }: { notes: StudyNote[]; section: NoteSection; languageId: string; editable: boolean }) {
  const t = useTranslations("languages.notesBoard");
  const { call, busy, message, setMessage } = useApi();
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState({ title: "", body: "" });
  const [editing, setEditing] = useState<{ id: string; title: string; body: string } | null>(null);
  const base = `/api/v1/languages/${languageId}/notes`;

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.title.trim()) return setMessage(t("needTitle"));
    if (await call("POST", base, { section, title: draft.title, body: draft.body })) {
      setDraft({ title: "", body: "" });
      setShowForm(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {editable ? (
        <div>
          <button type="button" onClick={() => setShowForm((o) => !o)} className={PRIMARY}>{showForm ? t("cancel") : `+ ${t(`add.${section}`)}`}</button>
        </div>
      ) : null}
      {showForm && editable ? (
        <form onSubmit={add} className="grid gap-3 rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md" aria-label={t(`add.${section}`)}>
          <label className="text-xs text-foreground/60">{t("title")}<input value={draft.title} maxLength={160} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder={t(`titlePlaceholder.${section}`)} className={`${INPUT} mt-1`} /></label>
          <label className="text-xs text-foreground/60">{t("body")}<textarea rows={8} maxLength={20000} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} className={`${INPUT} mt-1 resize-y`} /></label>
          <div><button type="submit" disabled={busy} className={PRIMARY}>{t("save")}</button></div>
        </form>
      ) : null}
      {message ? <p role="alert" className="text-sm text-danger">{message}</p> : null}
      {notes.length === 0 ? (
        <p className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/60">{t(`empty.${section}`)}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {notes.map((n) => (
            <li key={n.id} className="rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md">
              {editing?.id === n.id ? (
                <div className="grid gap-3">
                  <input aria-label={t("title")} value={editing.title} maxLength={160} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className={INPUT} />
                  <textarea aria-label={t("body")} rows={8} maxLength={20000} value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} className={`${INPUT} resize-y`} />
                  <div className="flex gap-2">
                    <button type="button" disabled={busy || !editing.title.trim()} onClick={async () => { if (await call("PATCH", `${base}/${n.id}`, { title: editing.title, body: editing.body })) setEditing(null); }} className={PILL}>{t("save")}</button>
                    <button type="button" onClick={() => setEditing(null)} className={PILL}>{t("cancel")}</button>
                  </div>
                </div>
              ) : (
                <details open={notes.length <= 3}>
                  <summary className="cursor-pointer select-none text-lg font-light">{n.title}</summary>
                  {n.body ? <p className="mt-3 whitespace-pre-line text-sm text-foreground/75">{n.body}</p> : <p className="mt-3 text-sm text-foreground/45">{t("noBody")}</p>}
                  {editable ? (
                    <div className="mt-3 flex gap-1.5">
                      <button type="button" onClick={() => setEditing({ id: n.id, title: n.title, body: n.body })} className={PILL}>{t("edit")}</button>
                      <button type="button" disabled={busy} onClick={() => window.confirm(t("confirmDelete", { title: n.title })) && call("DELETE", `${base}/${n.id}`)} className={`${PILL} text-danger`}>{t("delete")}</button>
                    </div>
                  ) : null}
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
