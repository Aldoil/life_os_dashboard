# Import tygodniowego planu treningowego

Status: zakres zatwierdzony dla G4; funkcja nie jest jeszcze zaimplementowana.

## Format

Kanonicznym formatem importu jest JSON zgodny z `docs/training-plan.schema.json`. Użytkownik będzie mógł:

1. wgrać lokalny plik `.json` albo wkleić jego treść;
2. zobaczyć podgląd całego tygodnia i wszystkie błędy walidacji;
3. poprawić dane bez zapisu;
4. zatwierdzić nową wersję tygodnia atomowo.

Powtórne użycie tego samego pliku nie utworzy duplikatów. Istniejący aktywny tydzień nie zostanie
nadpisany bez jawnego zatwierdzenia nowej wersji. Oryginalny plik nie będzie przechowywany po imporcie.

PDF może być wygenerowany jako czytelna kopia planu, ale nie jest formatem importu. Układ tabel, tekst
swobodny i wynik OCR są zbyt niejednoznaczne, aby bezpiecznie tworzyć treningi bez ręcznego przeglądu.

## Prompt dla zewnętrznego AI

LIFE OS nie wysyła danych do AI. Poniższy tekst użytkownik kopiuje ręcznie do wybranego narzędzia i przed
importem sprawdza wynik:

```text
Przygotuj tygodniowy plan treningowy jako wyłącznie poprawny JSON, bez Markdownu i bez dodatkowego tekstu.
Użyj schemaVersion 1 i formatu zgodnego z LIFE OS Training Plan v1:
- weekStart: poniedziałek w formacie YYYY-MM-DD,
- workouts: maksymalnie 35 pozycji,
- każdy trening: unikalny ref, date, sport, title, durationMinutes,
- opcjonalnie startTime HH:mm, distanceKm, intensity, notes i outdoor,
- dozwolone sport: running, trail_running, cycling, indoor_cycling, swimming, strength, walking, hiking,
  multisport, other, rest,
- dla rest durationMinutes musi wynosić 0; dla pozostałych treningów co najmniej 1,
- użyj null dla nieznanych wartości, nie zgaduj dystansu, czasu ani intensywności,
- uwzględnij dni odpoczynku,
- nie dodawaj diagnoz medycznych ani danych, których nie podałem.

Zwróć tylko JSON. Przed odpowiedzią sprawdź, czy wszystkie daty należą do tygodnia zaczynającego się
{WEEK_START}.
```

Aktualny syntetyczny przykład znajduje się w `docs/training-plan.example.json`. Nie należy przekazywać do
zewnętrznego AI sekretów, identyfikatorów kont, tras GPS ani danych zdrowotnych bez świadomej decyzji i
sprawdzenia polityki prywatności wybranego narzędzia.
