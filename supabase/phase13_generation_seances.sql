-- Phase 13 — Les dates des cours fixes se créent toutes seules (8 décembre 2026)
-- Chaque nuit (3h05, heure belge), on crée les séances des 10 prochaines
-- semaines pour chaque cours fixe actif, sauf pendant les vacances scolaires
-- déclarées — exactement comme le bouton « Générer les prochaines dates »,
-- qui n'est donc plus nécessaire. Les séances déjà existantes (avec leurs
-- présences, chevaux, notes, annulations) ne sont jamais touchées.

create or replace function public.edg_generer_seances(p_semaines integer default 10)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  insert into seances (creneau_fixe_id, date)
  select cf.id, d::date
    from creneaux_fixes cf
    cross join generate_series(current_date, current_date + (p_semaines * 7 - 1), interval '1 day') d
   where cf.actif = true
     and extract(dow from d) = cf.jour_semaine
     and not exists (select 1 from vacances_scolaires v where d::date between v.date_debut and v.date_fin)
  on conflict (creneau_fixe_id, date) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.edg_generer_seances(integer) from public, anon;
grant execute on function public.edg_generer_seances(integer) to authenticated;

select cron.unschedule('generer-seances') where exists (select 1 from cron.job where jobname = 'generer-seances');
select cron.schedule('generer-seances', '5 2 * * *', 'select public.edg_generer_seances(10)');

-- Rattrapage immédiat
select public.edg_generer_seances(10) as seances_creees,
       (select max(date) from seances) as derniere_date;
