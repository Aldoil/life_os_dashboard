# Logowanie właściciela (jednorazowa konfiguracja)

Hasło i e-mail **nigdy** nie trafiają do Git ani do czatu z agentem. Tylko `.env.local` (ignorowany) i Supabase Dashboard.

## 1. Konto w Supabase

1. [Supabase Dashboard](https://supabase.com/dashboard) → Twój projekt → **Authentication → Users**.
2. **Add user** → e-mail + silne hasło (zapisz w menedżerze haseł).
3. Skopiuj **User UID** do `.env.local`:
   ```env
   OWNER_USER_ID=<uuid z dashboardu>
   ```
4. Wyłącz publiczną rejestrację: **Authentication → Sign In / Providers** (tylko zaproszeni użytkownicy).

## 2. Klucze aplikacji (już masz w `.env.local`)

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (tylko serwer, bez `NEXT_PUBLIC_`)
- `CREDENTIALS_ENCRYPTION_KEY` (`openssl rand -base64 32`)

## 3. Wyłącz podgląd bez logowania

W `.env.local`:

```env
LIFE_OS_LOCAL_PREVIEW=false
```

(Zostaw `true` tylko gdy świadomie chcesz omijać login w `pnpm dev`.)

## 4. Pierwsze logowanie w aplikacji

```bash
pnpm dev
```

1. Otwórz http://localhost:3000/pl/login  
2. Wpisz **ten sam e-mail i hasło** co w Supabase (nie wklejaj ich nigdzie indziej).  
3. Przy pierwszym logowaniu zobaczysz **kod QR TOTP** — zeskanuj w aplikacji uwierzytelniającej.  
4. Wpisz 6-cyfrowy kod → wejście do dashboardu.  
5. Kolejne logowania: hasło → kod z aplikacji (bez QR).

## 5. Bezpieczeństwo

- Jedno konto = `OWNER_USER_ID`; inny użytkownik Supabase dostanie „dostęp odmówiony”.
- Sesja w **httpOnly** cookies przez `@supabase/ssr`; RLS na danych w Postgres.
- Nie commituj `.env.local`; na Vercel ustaw zmienne w **Project Settings → Environment Variables** (Secret dla `SUPABASE_SECRET_KEY` i `CREDENTIALS_ENCRYPTION_KEY`).

## Błąd `-102` na localhost

Przeglądarka nie łączy się z serwerem — uruchom `pnpm dev` i wejdź ponownie na http://localhost:3000.