"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

export function WeeklyNote({ weekStart, initial, editable }: { weekStart: string; initial: string; editable: boolean }) {
  const t = useTranslations("planner.review");
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function save() {
    setState("saving");
    try {
      const response = await fetch("/api/v1/planner/review-notes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weekStart, body: value }),
      });
      if (!response.ok) throw new Error("request failed");
      setState("saved");
      router.refresh();
    } catch {
      setState("error");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <textarea
        aria-label={t("notes")}
        rows={5}
        maxLength={4000}
        value={value}
        disabled={!editable}
        onChange={(e) => { setValue(e.target.value); setState("idle"); }}
        placeholder={t("notesPlaceholder")}
        className="w-full resize-y rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm outline-none focus:border-accent disabled:opacity-60"
      />
      {editable ? (
        <div className="flex items-center gap-3">
          <button type="button" onClick={save} disabled={state === "saving" || value.trim() === initial.trim()} className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white disabled:opacity-50">
            {t("saveNote")}
          </button>
          {state === "saved" ? <span role="status" className="text-xs text-foreground/60">{t("noteSaved")}</span> : null}
          {state === "error" ? <span role="alert" className="text-xs text-warning">{t("noteError")}</span> : null}
        </div>
      ) : (
        <p className="text-[11px] text-foreground/45">{t("noteDemo")}</p>
      )}
    </div>
  );
}
