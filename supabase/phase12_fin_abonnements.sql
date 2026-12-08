-- Phase 12 — Les abonnements terminés se terminent tout seuls (7 décembre 2026)
-- Chaque nuit (3h, heure belge), on passe en « inactif » :
--   - les abonnements « vacances à vacances » dont la date de fin est passée ;
--   - les leçons à l'unité dont la date est passée.
-- Les packs de 10 leçons épuisés restent signalés aux moniteurs dans « Mes
-- cours » (bouton « Terminer ») : c'est le moment de proposer un nouveau pack.
-- Rien n'est supprimé : l'historique (présences, abonnements) reste intact.

create or replace function public.edg_terminer_abonnements_finis()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update abonnements set actif = false
   where actif = true
     and ((type = 'vacances_a_vacances' and date_fin is not null and date_fin < current_date)
       or (type = 'unite' and date_debut < current_date));
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.edg_terminer_abonnements_finis() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.unschedule('terminer-abonnements-finis') where exists (select 1 from cron.job where jobname = 'terminer-abonnements-finis');
select cron.schedule('terminer-abonnements-finis', '0 2 * * *', 'select public.edg_terminer_abonnements_finis()');

-- Rattrapage immédiat
select public.edg_terminer_abonnements_finis() as abonnements_termines;
