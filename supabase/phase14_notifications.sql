-- Phase 14 — Notifications sur le téléphone (moniteurs et familles) — 8 décembre 2026
-- Un téléphone qui active les notifications enregistre ici son « adresse »
-- de notification (fournie par Apple / Google) :
--   - role 'moniteur' : depuis l'espace moniteurs (moniteur connecté) ;
--   - role 'famille'  : depuis « Mes inscriptions », lié à UN élève, après
--     vérification du prénom + nom + e-mail ou téléphone de la fiche.
-- Les familles n'ont jamais accès à la table : seulement aux 3 fonctions
-- sécurisées ci-dessous. Les fonctions Netlify y lisent avec la clé de service.

create table if not exists public.push_abonnements (
  id uuid primary key default gen_random_uuid(),
  role text not null default 'moniteur' check (role in ('moniteur', 'famille')),
  cavalier_id uuid references public.cavaliers(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_email text,
  appareil text,
  created_at timestamptz not null default now()
);
create unique index if not exists push_abonnements_unique
  on public.push_abonnements (endpoint, role, cavalier_id) nulls not distinct;

alter table public.push_abonnements enable row level security;
revoke all on public.push_abonnements from anon;
drop policy if exists "moniteurs gerent les notifications" on public.push_abonnements;
create policy "moniteurs gerent les notifications" on public.push_abonnements
  for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.push_abonnements to authenticated;

-- Famille : active les notifications de CE téléphone pour un élève.
create or replace function public.famille_activer_notifications(
  p_prenom text, p_nom text, p_contact text, p_endpoint text, p_p256dh text, p_auth text
) returns json language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_cav record;
begin
  if coalesce(p_endpoint,'') = '' or coalesce(p_p256dh,'') = '' or coalesce(p_auth,'') = '' then
    return json_build_object('ok', false);
  end if;
  v_id := edg_trouver_cavalier(p_prenom, p_nom, p_contact, p_contact);
  if v_id is null then return json_build_object('ok', false); end if;
  select id, prenom, email, telephone into v_cav from cavaliers where id = v_id;
  if not edg_contact_ok(p_contact, v_cav.email, v_cav.telephone) then return json_build_object('ok', false); end if;

  insert into push_abonnements (role, cavalier_id, endpoint, p256dh, auth)
  values ('famille', v_id, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint, role, cavalier_id) do update set p256dh = excluded.p256dh, auth = excluded.auth;
  return json_build_object('ok', true, 'prenom', v_cav.prenom);
end $$;

-- Famille : prénoms des élèves suivis par ce téléphone (rien d'autre).
create or replace function public.famille_notifications_suivies(p_endpoint text)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(c.prenom order by c.prenom), '[]'::json)
    from push_abonnements p join cavaliers c on c.id = p.cavalier_id
   where p.role = 'famille' and p.endpoint = p_endpoint
$$;

-- Famille : arrête toutes les notifications de ce téléphone.
create or replace function public.famille_desactiver_notifications(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from push_abonnements where role = 'famille' and endpoint = p_endpoint
$$;

revoke all on function public.famille_activer_notifications(text, text, text, text, text, text) from public;
revoke all on function public.famille_notifications_suivies(text) from public;
revoke all on function public.famille_desactiver_notifications(text) from public;
grant execute on function public.famille_activer_notifications(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.famille_notifications_suivies(text) to anon, authenticated;
grant execute on function public.famille_desactiver_notifications(text) to anon, authenticated;

-- La fusion de deux fiches élèves déplace aussi les notifications.
create or replace function public.edg_fusion_push_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update push_abonnements p set cavalier_id = new.fusionne_dans
   where p.cavalier_id = new.id
     and not exists (select 1 from push_abonnements q where q.endpoint = p.endpoint and q.role = p.role and q.cavalier_id = new.fusionne_dans);
  return new;
end $$;
drop trigger if exists fusion_push on public.cavaliers_fusionnes;
create trigger fusion_push after insert on public.cavaliers_fusionnes
  for each row execute function public.edg_fusion_push_trigger();
