# Logowanie właściciela, MFA i reset hasła

Hasło, kod TOTP i klucze **nigdy** nie trafiają do Git ani do czatu. Hasło przechowuj w menedżerze
haseł, a klucze wyłącznie w ignorowanym `.env.local` i sekretach Vercel.

## 1. Utwórz lub napraw konto właściciela

1. [Supabase Dashboard](https://supabase.com/dashboard) → właściwy projekt → **Authentication → Users**.
2. Jeśli istniejący użytkownik ma `Waiting for verification`:
   - użyj **Confirm user**, jeśli ta akcja jest dostępna; albo
   - usuń go i wybierz **Add user → Create new user**, ustaw silne hasło i zaznacz
     **Auto Confirm User**.
3. Skopiuj aktualny **User UID** do `.env.local`:

   ```env
   OWNER_USER_ID=<uuid z Authentication → Users>
   LIFE_OS_LOCAL_PREVIEW=false
   ```

   Po usunięciu i ponownym utworzeniu użytkownika UUID się zmienia.
4. **Authentication → Sign In / Providers → Email**: provider Email włączony; publiczny signup pozostaje
   wyłączony. Konto tworzy wyłącznie administrator.
5. Po każdej zmianie `.env.local` zatrzymaj i ponownie uruchom `pnpm dev`.

Bezpieczny test konfiguracji, który nie wypisuje kluczy ani hasła:

```bash
node scripts/check-auth-setup.mjs
```

## 2. Adresy Auth w Supabase

Na czas pracy lokalnej w **Authentication → URL Configuration**:

- **Site URL:** `http://localhost:3000`
- **Redirect URLs:**
  - `http://localhost:3000/pl/update-password`
  - `http://localhost:3000/en/update-password`
  - `http://127.0.0.1:3000/pl/update-password`
  - `http://127.0.0.1:3000/en/update-password`

Po wdrożeniu na Vercel ustaw Site URL na kanoniczny adres HTTPS i dodaj:

- `https://TWOJ-PROJEKT.vercel.app/pl/update-password`
- `https://TWOJ-PROJEKT.vercel.app/en/update-password`

Nie dodawaj szerokich wildcardów dla obcych domen.

## 3. Szablony maili Supabase SSR

W **Authentication → Email Templates → Reset password** link musi prowadzić przez bezpieczny callback
aplikacji i token hash:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next={{ .RedirectTo }}">
  Ustaw nowe hasło
</a>
```

Jeśli używasz potwierdzania adresu, w szablonie **Confirm signup**:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/pl/login">
  Potwierdź adres e-mail
</a>
```

Domyślna usługa e-mail Supabase ma niskie limity i nie gwarantuje dostarczalności. Do produkcji skonfiguruj
w Dashboard własny SMTP. Nie wpisuj hasła SMTP do repozytorium.

## 4. Logowanie i MFA

1. Uruchom `pnpm dev` i otwórz http://localhost:3000/pl/login.
2. Podaj e-mail i hasło użytkownika z Supabase.
3. Przy pierwszym logowaniu zeskanuj QR w aplikacji TOTP i wpisz kod 6-cyfrowy.
4. Kolejne logowania wymagają hasła i TOTP. Inny użytkownik, nawet poprawnie uwierzytelniony, jest
   odrzucany przez `OWNER_USER_ID`.

## 5. Reset hasła

1. Na `/pl/login` wybierz **Nie pamiętam hasła**.
2. Podaj e-mail. Aplikacja zawsze pokazuje taki sam komunikat, więc nie ujawnia, czy konto istnieje.
3. Otwórz link z maila. `/auth/confirm` weryfikuje jednorazowy token, właściciela i bezpieczny redirect.
4. Ustaw nowe hasło: minimum 12 znaków, co najmniej jedna litera i cyfra.
5. Wszystkie sesje zostają wylogowane. Zaloguj się nowym hasłem i podaj TOTP.

Link wygasa po czasie ustawionym w Supabase (lokalnie 1 godzina) i jest przeznaczony do jednorazowego
użycia. Nie przekazuj go innej osobie — zawiera sekret odzyskiwania.

## 5a. Awaryjne ustawienie hasła (bez maila)

Darmowa usługa e-mail Supabase ma niski limit (kilka maili na godzinę, jeden na minutę dla adresu).
Gdy reset nie działa albo nigdy nie ustawiłeś hasła, uruchom we własnym terminalu:

```bash
node scripts/set-owner-password.mjs
```

Hasło wpisujesz ukryte, dwa razy. Skrypt nie wypisuje go i nie zapisuje; używa `SUPABASE_SECRET_KEY` z
`.env.local`, ustawia hasło użytkownika z `OWNER_USER_ID` i potwierdza jego e-mail.

## 6. Typowe błędy

- **„Limit wysyłki maili … osiągnięty”:** poczekaj ok. godziny, użyj skryptu z punktu 5a albo skonfiguruj
  własny SMTP.
- **Nieprawidłowy e-mail lub hasło:** konto niepotwierdzone, złe hasło albo inny projekt Supabase niż URL
  w `.env.local`.
- **Dostęp odmówiony:** hasło jest poprawne, ale User UID nie zgadza się z `OWNER_USER_ID`.
- **Link nieprawidłowy lub wygasł:** wyślij nowy reset; sprawdź Site URL, Redirect URLs i szablon z
  `TokenHash`.
- **Brak maila:** sprawdź spam i limity; do produkcji skonfiguruj SMTP.
- **Błąd `-102`:** serwer lokalny nie działa — uruchom `pnpm dev` i użyj
  http://localhost:3000, nie `https`.

Sesje są przechowywane w cookies Supabase SSR; chronione strony dodatkowo wymagają AAL2 i RLS.