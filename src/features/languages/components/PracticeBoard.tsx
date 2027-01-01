"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { applyAnswer, countNew, drawWords, masteredPercent, SESSION_SIZE } from "../srs";
import type { Word } from "../types";
import { PILL, PRIMARY } from "./ui";

type Result = { word: Word; known: boolean };
type Overlay = Map<string, Pick<Word, "box" | "seenCount" | "knownCount" | "lastSeenAt">>;

/** Random 10: weighted draw from the owner's word base; known words come back less often, missed ones more often. */
export function PracticeBoard({ words, languageId, editable, vocabHref }: { words: Word[]; languageId: string; editable: boolean; vocabHref: string }) {
  const t = useTranslations("languages.practice");
  const router = useRouter();
  const [overlay, setOverlay] = useState<Overlay>(new Map());
  const [round, setRound] = useState<Word[] | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [reverse, setReverse] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  // Props are the source of truth; answers of this visit are layered on top until the page data refreshes.
  const current = useMemo(() => words.map((w) => ({ ...w, ...(overlay.get(w.id) ?? {}) })), [words, overlay]);
  const done = round != null && index >= round.length;
  const card = round && !done ? round[index]! : null;

  function start() {
    setRound(drawWords(current, SESSION_SIZE, new Date()));
    setIndex(0);
    setRevealed(false);
    setResults([]);
    setMessage(null);
  }

  async function answer(known: boolean) {
    if (!card || !revealed) return;
    const next = applyAnswer(card, known, new Date());
    setOverlay((prev) => new Map(prev).set(card.id, next));
    setResults((prev) => [...prev, { word: card, known }]);
    setIndex((i) => i + 1);
    setRevealed(false);
    if (editable) {
      try {
        const response = await fetch(`/api/v1/languages/${languageId}/words/${card.id}/answer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ known }),
        });
        if (!response.ok) setMessage(t("saveError"));
      } catch {
        setMessage(t("saveError"));
      }
    }
  }

  useEffect(() => {
    if (done && editable) router.refresh();
  }, [done, editable, router]);

  useEffect(() => {
    if (!card) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select")) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && e.key === "ArrowRight") void answer(true);
      else if (revealed && e.key === "ArrowLeft") void answer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (words.length === 0) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/70">
        <p>{t("noWords")}</p>
        <a href={vocabHref} className={`${PRIMARY} mt-4 inline-block`}>{t("goToVocab")}</a>
      </div>
    );
  }

  const mastered = masteredPercent(current);
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-3 gap-3 rounded-3xl border border-white/10 bg-white/[0.05] p-4 text-center backdrop-blur-md">
        {[
          [t("statWords"), String(current.length)],
          [t("statNew"), String(countNew(current))],
          [t("statMastered"), mastered == null ? "—" : `${mastered}%`],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-[10px] uppercase tracking-wider text-foreground/45">{label}</dt>
            <dd className="text-2xl font-light tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {!round ? (
        <div className="flex flex-col items-start gap-3 rounded-3xl border border-white/10 bg-white/[0.05] p-6 backdrop-blur-md">
          <p className="text-sm text-foreground/70">{t("intro", { count: Math.min(SESSION_SIZE, current.length) })}</p>
          <label className="flex items-center gap-2 text-sm text-foreground/70">
            <input type="checkbox" checked={reverse} onChange={(e) => setReverse(e.target.checked)} />
            {t("reverse")}
          </label>
          <button type="button" onClick={start} className={PRIMARY}>🎲 {t("draw", { count: Math.min(SESSION_SIZE, current.length) })}</button>
          {!editable ? <p className="text-xs text-warning">{t("demoNotSaved")}</p> : null}
        </div>
      ) : card ? (
        <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 backdrop-blur-md">
          <div className="flex items-center justify-between text-xs text-foreground/55">
            <span>{t("progress", { current: index + 1, total: round.length })}</span>
            <span className="h-1.5 w-32 overflow-hidden rounded-full bg-white/10">
              <span className="block h-full rounded-full bg-white/85" style={{ width: `${(index / round.length) * 100}%` }} />
            </span>
          </div>
          <p className="mt-6 text-center text-4xl font-light tracking-tight" data-testid="card-front">{reverse ? card.translation : card.term}</p>
          {revealed ? (
            <div className="mt-4 text-center" data-testid="card-back">
              <p className="text-2xl text-foreground/80">{reverse ? card.term : card.translation}</p>
              {card.example ? <p className="mt-2 text-sm italic text-foreground/55">{card.example}</p> : null}
            </div>
          ) : null}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {!revealed ? (
              <button type="button" onClick={() => setRevealed(true)} className={PRIMARY}>{t("reveal")}</button>
            ) : (
              <>
                <button type="button" onClick={() => answer(false)} className="rounded-full border border-danger/50 px-6 py-2 text-sm text-danger hover:bg-danger/10">✗ {t("didNotKnow")}</button>
                <button type="button" onClick={() => answer(true)} className={PRIMARY}>✓ {t("knew")}</button>
              </>
            )}
          </div>
          <p className="mt-4 text-center text-[11px] text-foreground/40">{t("keys")}</p>
        </div>
      ) : (
        <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 backdrop-blur-md" data-testid="summary">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/55">{t("summary")}</h2>
          <p className="mt-2 text-4xl font-light tabular-nums">{results.filter((r) => r.known).length}/{results.length}</p>
          <ul className="mt-4 grid gap-1 text-sm sm:grid-cols-2">
            {results.map(({ word, known }) => (
              <li key={word.id} className="flex items-baseline gap-2">
                <span aria-label={known ? t("knew") : t("didNotKnow")} className={known ? "text-foreground/70" : "text-danger"}>{known ? "✓" : "✗"}</span>
                <span>{word.term}</span>
                <span className="text-foreground/50">— {word.translation}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={start} className={PRIMARY}>🎲 {t("drawNext")}</button>
            <button type="button" onClick={() => setRound(null)} className={PILL}>{t("close")}</button>
          </div>
        </div>
      )}
      {message ? <p role="alert" className="text-sm text-danger">{message}</p> : null}
    </div>
  );
}
