-- Phase 15 — Rappels des soins des chevaux (8 décembre 2026)
-- Fréquence de rappel par type de soin, modifiable par les moniteurs
-- (onglet Chevaux › Soins › ⚙️ Fréquences).
--   jours > 0 : tous les X jours ; 0 : à chaque changement de saison ;
--   null : pas de rappel.
-- Aucune donnée existante n'est modifiée.
create table if not exists public.soins_frequences (
  type text primary key,
  jours integer check (jours is null or jours >= 0)
);
insert into public.soins_frequences (type, jours) values
  ('vermifuge', 0),     -- à chaque changement de saison
  ('ferrage', 56),      -- chevaux ferrés : toutes les 8 semaines
  ('parage', 182),      -- pieds nus : 2 fois par an
  ('vaccin', 365),      -- 1 fois par an
  ('dentiste', 365)     -- 1 fois par an
on conflict (type) do nothing;

alter table public.soins_frequences enable row level security;
revoke all on public.soins_frequences from anon;
drop policy if exists "moniteurs gerent les frequences" on public.soins_frequences;
create policy "moniteurs gerent les frequences" on public.soins_frequences
  for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.soins_frequences to authenticated;

select * from public.soins_frequences order by type;
