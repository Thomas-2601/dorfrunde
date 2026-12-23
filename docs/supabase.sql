-- Einmal im Supabase-Dashboard ausführen: SQL Editor → New query → einfügen → Run.
-- WICHTIG: 'DEINE@MAIL.DE' unten durch die E-Mail ersetzen, mit der du den Admin-Nutzer anlegst.

create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null check (char_length(kind) <= 20),
  game text not null default '' check (char_length(game) <= 30),
  body text not null check (char_length(body) between 1 and 1000),
  done boolean not null default false
);

alter table public.feedback enable row level security;

-- Jeder (auch ohne Anmeldung) darf NUR neue Einträge anlegen, und nur mit done = false.
create policy "alle duerfen schreiben" on public.feedback
  for insert to anon, authenticated with check (done = false);

-- Nur der Admin darf lesen, abhaken und löschen.
create policy "admin liest" on public.feedback
  for select to authenticated using ((auth.jwt() ->> 'email') = 'DEINE@MAIL.DE');
create policy "admin aendert" on public.feedback
  for update to authenticated using ((auth.jwt() ->> 'email') = 'DEINE@MAIL.DE') with check ((auth.jwt() ->> 'email') = 'DEINE@MAIL.DE');
create policy "admin loescht" on public.feedback
  for delete to authenticated using ((auth.jwt() ->> 'email') = 'DEINE@MAIL.DE');
