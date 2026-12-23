# Feedback-Zentrale einrichten (Supabase, kostenlos)

1. Konto auf https://supabase.com anlegen → **New project** (Region z. B. Frankfurt, Passwort notieren).
2. **Authentication → Users → Add user**: deine E-Mail + ein Passwort, „Auto confirm user“ anhaken. Das ist dein Admin-Login.
3. **Authentication → Sign In / Providers → Email**: „Allow new users to sign up“ **ausschalten**, damit sich niemand sonst registriert.
4. **SQL Editor → New query**: Inhalt von `docs/supabase.sql` einfügen, `DEINE@MAIL.DE` durch deine Admin-E-Mail ersetzen, **Run**.
5. **Project Settings → API**: kopiere die **Project URL** und den **anon public**-Key (NICHT den service_role-Key!) und gib sie Claude – die kommen in `js/config.js`.
6. Admin-Bereich: `https://thomas-2601.github.io/dorfrunde/#admin` → anmelden.

Schutz: Alle dürfen Feedback schreiben (max. 1000 Zeichen), nur dein Konto darf lesen/ändern/löschen. Der anon-Key ist öffentlich vorgesehen.
