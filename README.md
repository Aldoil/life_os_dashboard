# LIFE OS — specyfikacja v1.0

Stan: 2026-12-21. Projekt prywatny, single-user, niekomercyjny. To pakiet dokumentacji, nie gotowa aplikacja. Integracje nie zostały uruchomione na rzeczywistych kontach.

## Start w Cursorze
1. Utwórz prywatne repozytorium `life-os`, rozpakuj całą zawartość (także ukryty katalog `.cursor`).
2. Otwórz folder w Cursorze; przeczytaj `AGENTS.md`, `docs/01_PRODUCT.md`, `docs/02_ARCHITECTURE.md`, `docs/08_ROADMAP.md`.
3. Wklej prompt z `START_CURSOR.md`. Nie podawaj prawdziwych tokenów, historii bankowej ani danych zdrowotnych do czatu Cursora.
4. Zrealizuj kolejno bramki G0–G9. Po każdej sprawdź testy, uruchom aplikację i zatwierdź wynik. Dopiero wtedy kolejny etap.

## Dokumenty
- [Produkt i zakres](docs/01_PRODUCT.md)
- [Architektura i stack](docs/02_ARCHITECTURE.md)
- [Model danych](docs/03_DATA_MODEL.md)
- [Kontrakty API aplikacji](docs/04_API_CONTRACTS.md)
- [Integracje, discovery, źródła i koszty](docs/05_INTEGRATIONS.md)
- [Design system i UX](docs/06_DESIGN_SYSTEM.md)
- [Bezpieczeństwo, testy i operacje](docs/07_SECURITY_TESTING.md)
- [Roadmap i kryteria akceptacji](docs/08_ROADMAP.md)
- [Overview i Ambient](docs/modules/overview.md)
- [Sport](docs/modules/sport.md)
- [Planner](docs/modules/planner.md)
- [Finanse](docs/modules/finance.md)
- [Markets](docs/modules/markets.md)
- [Pogoda](docs/modules/weather.md)
- [Ustawienia](docs/modules/settings.md)
- [Format planu AI](docs/training-plan.schema.json) i [przykład](docs/training-plan.example.json)

W razie konfliktu: wymagania bezpieczeństwa i warunki dostawców > zatwierdzony zakres > plan techniczny > przykłady UI. Wszelkie zmiany zakresu zapisywać jako ADR w `docs/adr/` i nie wdrażać bez akceptacji właściciela.
