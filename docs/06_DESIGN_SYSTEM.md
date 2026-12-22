# Design and interaction system

## Glass template (owner-approved, mandatory)
The owner chose the look of the Sport module as the template for the **whole app**. All new and existing
screens must follow it; module-specific styles are not allowed.
- **Backdrop:** one app-wide gradient (`body` in `globals.css`): deep navy with soft sky/indigo glows.
- **Shell:** floating rounded glass sidebar with an icon per module; active item is a light pill.
- **Cards:** `GlassCard` / any `bg-surface` element: translucent white fill, `border-white/10`, `rounded-3xl`,
  backdrop blur; 11px uppercase tracked label, optional pill badge, source/freshness footer.
- **Headlines:** `PageHero` — small eyebrow, 4xl–5xl semibold sentence built from real data, muted accent
  phrase; never a fabricated claim.
- **Numbers & charts:** light-weight large numerals (tabular), white SVG charts, orange for heart rate, gaps
  (not interpolation) for missing data, no chart libraries unless justified.
- **Tokens:** `--surface`, `--surface-muted`, `--border` are translucent; use them instead of hard-coded
  colors. `prefers-reduced-transparency` falls back to opaque surfaces.
- **Code:** reuse `src/components/ui/glass.tsx`; Sport charts live in `src/features/sport/components/charts.tsx`.
The default tokens listed below remain the semantic palette (accent, positive, negative, warning).

Premium Dark, restrained data-first visual style. Default tokens: bg #0C0E12, surface #15181F, card #1C2029, border #2B303B, text #E9EDF5, muted #9CA6B7, accent #829EEF, positive #57B89A, negative #F18B91, warning #D5B77C. Sport blue, Planner violet #B49BE5, Finance teal, Markets amber, Weather cyan #7CBED9. Check contrast WCAG AA in actual components; color never only signal. Geist/Inter, tabular numerals, 8px spacing grid, 12–16px card radii, 1px borders, no needless gradients. Type: headings 24–32px, widget label 12–14px, metric 24–32px, secondary 12–14px. Touch targets >=44px, visible focus, accessible chart summary/table, reduced motion.

## Responsive layout
- Landscape iPad target 1024–1366 CSS px: 200–224px sidebar collapsible, 12-column dashboard with gap 16, cards span 3/4/6/12. Overview top 4 KPIs; row 2 training 7 cols + agenda 5; row 3 recovery/race, finance, markets; weather near header. No horizontal scrolling outside intentional tables. Test 1024x768, 1194x834, 1366x1024.
- Portrait iPad: compact sidebar or drawer, 2-column cards, single full-width charts. iPhone 390x844: bottom navigation or drawer, 1-column with compact top header, no tiny chart targets. Mac desktop expands grid.
- Workspace: top date/range filter + locale + sync + Ambient toggle; nav active marker; breadcrumb for details; quick add task/workout/race. Stable card dimensions during loading; skeleton, empty, error, partial, stale, unsupported and demo states. Each KPI displays source, observation timestamp or tooltip, previous period only if comparable. Click to relevant route and preserve range.
- Ambient: full viewport clock/date, weather, upcoming event (title masked by default), next workout, week progress, race countdown, selected metrics. Large type readable from distance. Privacy default hides exact balances, transaction titles, sensitive health and calendar details. Explicit per-tile opt-in. Avoid sleep lock promises; visible exit, optional darken schedule, no auto scrolling. Reacquire wake lock when visible if supported. No financial or health values in notification previews.

## Reusable components
AppShell, Sidebar, ModuleHeader, DateRangePicker, KpiCard, TrendSparkline, TimeSeriesChart, BreakdownChart, SourceStamp, EmptyState, StatusBadge, SyncStatus, WidgetGrid, PrivacyMask, CurrencyAmount, ImportPreview, ConfirmDialog, DataTable, CalendarAgenda, GoalProgress, WorkoutCard. Provide screen-reader text and keyboard/touch support. Widget order/visibility/size via settings and reorder controls first; drag-and-drop P1 with keyboard alternative.

## Localization
All labels, aria labels, empty/errors, headings in `messages/pl.json`, `messages/en.json`; no hardcoded text in component. User-provided titles not translated. Intl.NumberFormat and DateTimeFormat; language and timezone separate. Store raw values not localized strings. Polish pluralization and long text tested. Locale route persists preference; dates and charts use same range semantics. Finance display PLN unless original currency explicit; show data delay and units.
