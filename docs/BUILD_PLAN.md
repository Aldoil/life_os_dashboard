# LIFE OS — plan budowy i bieżąca checklista

Ten plik jest krótkim, operacyjnym planem projektu. Szczegółowe kryteria bramek są w
`docs/08_ROADMAP.md`, a dowody wykonania i wyniki testów w `docs/IMPLEMENTATION_STATUS.md`.

Zasada pracy: realizujemy jedną bramkę, uruchamiamy testy, właściciel akceptuje wynik i dopiero
potem rozpoczynamy kolejną. Nie podajemy sekretów, tokenów, danych bankowych, zdrowotnych ani
kalendarzy w czacie lub Git. Sekrety trafiają wyłącznie do ignorowanego `.env.local` albo
zatwierdzonego magazynu sekretów.

## Teraz

### G1 — Foundation (w przeglądzie)

- [x] Next.js, TypeScript strict, PL/EN i podstawowy shell aplikacji.
- [x] Supabase SSR, logowanie właściciela, TOTP MFA i polityki RLS.
- [x] Bezpieczny reset hasła Supabase SSR: generic request, token-hash callback, owner check,
  jednorazowa sesja recovery i ponowne logowanie z TOTP.
- [x] Testy unit, E2E, build i workflow CI.
- [x] Lokalny podgląd UI bez logowania, dostępny wyłącznie w `next dev` przez
  `LIFE_OS_LOCAL_PREVIEW=true`, stale oznaczony i bez danych live.
- [x] Decyzja właściciela: aktywację realnego konta Supabase, enrollment TOTP i końcowy test
  logowania odłożyć do G9; kod auth/RLS pozostaje w fundamencie i jest domyślnie aktywny poza
  lokalnym podglądem.
- [x] Właściciel utworzył ręcznie prywatny projekt Supabase Free (bez przekazywania sekretów).
- [x] Aplikacja używa aktualnych kluczy Supabase `publishable` / `secret`.
- [x] Właściciel uzupełnia ignorowany `.env.local` (URL + publishable + secret + `CREDENTIALS_ENCRYPTION_KEY`;
  `OWNER_USER_ID` — gdy dodasz użytkownika w Auth; preview opcjonalnie).
- [x] Połączyć CLI z projektem i uruchomić migracje na chmurze (`supabase db push --remote`);
  `20261221220000_init_owner_and_connections.sql` zastosowana na projekcie hostowanym (2026-12-22).
- [ ] Sprawdzić workflow CI w PR.
- [ ] Akceptacja właściciela — dopiero wtedy G2 (w toku na branchu `g2-dashboard-weather`).

Tryb lokalnego podglądu nie usuwa zabezpieczeń produktu. Pełna autoryzacja pozostaje domyślna
i obowiązkowa dla każdego środowiska poza lokalnym `development`; przed G9 musi przejść ponowny
test logowania, MFA, RLS i sesji na urządzeniach właściciela.

## Kolejne bramki

### G2 — Dashboard + Weather (w toku)

- [x] Workspace: czysty weather hero + wykres 12 h; przyszłe moduły w jednym kompaktowym pasku.
- [x] Ambient: duży zegar, miasto/temp/AQI (model), banner prywatności, wake lock best-effort.
- [x] Open-Meteo forecast + GIOŚ rzeczywiste PM2.5/PM10 i Polski indeks (ADR-0004);
  CAMS wyłącznie jako oznaczony fallback.
- [x] Dynamiczna lokalizacja: wyszukiwanie miasta lub jednorazowa geolokalizacja po kliknięciu;
  Poznań pozostaje domyślnym resetem (ADR-0005).
- [x] Najbliższa stacja GIOŚ z aktualnym PM w promieniu 50 km; jawny fallback CAMS.
- [x] Kompaktowa prognoza warunków drogowych z ECMWF/Open-Meteo: temperatura powierzchni,
  marznący opad, śnieg i porywy; jawnie oznaczony model, nie pomiar drogi (ADR-0006).
- [x] `GET /api/v1/weather` z walidowanymi współrzędnymi i meta `source` / `asOf` / `status`.
- [x] Ustawienia G2: lokalizacja zapisywana per właściciel, Europe/Warsaw, poniedziałek, metryczne.
- [x] `manifest.webmanifest` + metadata PWA.
- [ ] Drag/drop widgetów i pełny smoke iPad (właściciel) — reszta G2/G9.
- [ ] Akceptacja właściciela po review.

Od właściciela: potwierdzenie miasta startowego (specyfikacja zakłada Poznań) oraz wybór
domyślnych kafli. Open-Meteo nie wymaga klucza API.

### G3 — Garmin Sport

- [ ] Zweryfikować aktualny Swagger i dokładne pola Personal API.
- [ ] Server-only adapter, bezpieczne przechowywanie klucza, token 24h, retry/backoff.
- [x] UI Sportu + warstwa obliczeń + tryb demo (`?demo=1`, dane syntetyczne) — gotowe bez danych na żywo.
- [ ] Backfill, aktywności, tydzień/rok, recovery i wyścigi z realnych danych Garmin.
- [ ] Porównać realne liczby aktywności/czasy z Garmin Connect; test deduplikacji i `null`.

Od właściciela: prywatnie utworzony Garmin Personal API key z
`https://developer.garmin.com/gc-developer-program/personal/personal-api`, zapisany w magazynie
sekretów (nigdy w czacie). Strava pozostaje wyłączona w v1.

### G4 — Training Plan

- [ ] CRUD tygodnia; upload `.json` lub wklejenie treści; pełny preview/validate i atomowy,
  bezpiecznie wersjonowany commit bez duplikatów.
- [ ] Udostępnić szablon i prompt z `docs/TRAINING_PLAN_IMPORT.md`; PDF tylko do czytania,
  bez automatycznego parsowania i bez wbudowanego AI.
- [ ] Dopasowanie planowanych treningów do Garmin z przeglądem niejednoznaczności.
- [ ] Ręczny eksport wybranego kontekstu Garmin, bez automatycznych wywołań AI.

Od właściciela: przykładowy plan zgodny ze schematem, wyłącznie bez danych wrażliwych.

### G5 — Planner

- [ ] Google Calendar read-only, incremental sync i recurrence/DST.
- [ ] iCloud CalDAV read-only albo zatwierdzony fallback ICS.
- [ ] Lokalne zadania, cele i przypomnienia; brak zapisów do zewnętrznych kalendarzy.

Od właściciela: Google OAuth client skonfigurowany do prywatnego konta oraz później hasło
aplikacyjne Apple zapisane wyłącznie w magazynie sekretów. Bez kalendarza pracodawcy.

### G6 — Finance

- [ ] Zatwierdzić Lunch Flow / Enable Banking albo CSV-first.
- [ ] Konta, transakcje, kategorie, transfery, refundy i podsumowania PLN.
- [ ] Rekonsyliacja, deduplikacja, waluty i brakujące kursy; zero operacji bankowych.

Od właściciela: decyzja o adapterze po prywatnym teście dostępności Erste/PKO/Revolut oraz
potwierdzenie ceny do limitu 50 PLN/mies. Nie przekazywać loginów bankowych.

### G7 — Markets

- [ ] Watchlist i notowania z widocznym opóźnieniem/źródłem.
- [ ] Ręczny ledger i import CSV XTB; FIFO, FX, dywidendy i opłaty.
- [ ] Brak zleceń, rekomendacji i starego xAPI XTB.

Od właściciela: darmowy klucz Twelve Data zapisany jako sekret i zanonimizowany przykład
struktury eksportu XTB, bez realnych kwot/pozycji w repo lub czacie.

### G8 — Integration

- [ ] Regułowy briefing, powiązania celów, pogody i treningów.
- [ ] Tygodniowy przegląd oraz finalny polish dashboardu.
- [ ] Brak zduplikowanych rekordów i poprawne daty/coverage między modułami.

### G9 — Release

- [ ] Dodać pierwszy enrollment TOTP (QR) dla konta właściciela.
- [ ] Wyłączyć lokalny preview i zweryfikować pełny login/MFA/RLS, w tym odrzucenie drugiego
  użytkownika, na docelowym środowisku.
- [ ] Bezpieczny deployment po osobnej zgodzie właściciela.
- [ ] Backup/restore, limity, monitoring i runbook incydentów.
- [ ] Rzeczywisty test iPad/iPhone/Mac oraz zainstalowanej PWA.
- [ ] Potwierdzić koszty, prywatność i wszystkie fallbacki P0.

## Decyzje oczekujące na właściciela

- [x] Poznań pozostaje domyślnym miastem i opcją resetu; lokalizację można zmienić.
- [x] Supabase: prywatny projekt Free utworzony; żadnych kluczy w czacie.
- [ ] Garmin G3: potwierdzić gotowość do utworzenia Personal API key dopiero po G2.
- [ ] Finance G6: później wybrać adapter lub CSV-first po weryfikacji ceny i pokrycia banków.
- [ ] Markets G7: zaakceptować ręczny fallback dla instrumentów niedostępnych w darmowych API.
