/** The app-wide glass card. See docs/06_DESIGN_SYSTEM.md ("Glass template"). */
export function GlassCard({
  title,
  badge,
  children,
  className = "",
  footer,
}: {
  title: string;
  badge?: string | null;
  children: React.ReactNode;
  className?: string;
  footer?: React.ReactNode;
}) {
  return (
    <section
      className={`flex flex-col rounded-3xl border border-white/10 bg-white/[0.05] p-5 shadow-lg shadow-black/10 backdrop-blur-md ${className}`}
    >
      <header className="flex items-start justify-between gap-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/55">
          {title}
        </h2>
        {badge ? (
          <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] text-foreground/70">
            {badge}
          </span>
        ) : null}
      </header>
      <div className="mt-3 flex-1">{children}</div>
      {footer ? (
        <footer className="mt-3 text-[11px] text-foreground/45">{footer}</footer>
      ) : null}
    </section>
  );
}

export function BigNumber({
  value,
  unit,
  sub,
}: {
  value: string;
  unit?: string;
  sub?: string | null;
}) {
  return (
    <div>
      <p className="text-5xl font-light tracking-tight tabular-nums">
        {value}
        {unit ? (
          <span className="ml-1 text-lg text-foreground/55">{unit}</span>
        ) : null}
      </p>
      {sub ? <p className="mt-1 text-xs text-foreground/55">{sub}</p> : null}
    </div>
  );
}

/** Large editorial headline: eyebrow, bold sentence, muted accent, source line. */
export function PageHero({
  eyebrow,
  headline,
  accent,
  sub,
}: {
  eyebrow?: string;
  headline: string;
  accent?: string;
  sub?: string;
}) {
  return (
    <div className="mb-6">
      {eyebrow ? <p className="text-xs text-foreground/55">{eyebrow}</p> : null}
      <h1 className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">
        {headline}
        {accent ? <span className="text-foreground/55"> {accent}</span> : null}
      </h1>
      {sub ? <p className="mt-2 text-xs text-foreground/50">{sub}</p> : null}
    </div>
  );
}
