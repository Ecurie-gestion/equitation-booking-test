-- =====================================================================
-- Phase 9 — Confidentialité des coordonnées des familles (décembre 2026)
-- =====================================================================
-- À exécuter dans Supabase > SQL Editor, EN DEUX FOIS :
--   PARTIE 1 : avant de publier le nouveau code de l'appli (sans risque :
--              on ne fait qu'ajouter deux fonctions).
--   PARTIE 2 : une fois le nouveau code publié (on retire aux visiteurs
--              anonymes l'accès aux e-mails / téléphones / noms des parents).
--
-- Les moniteurs connectés (rôle "authenticated") gardent tous leurs droits.
-- Réutilise edg_norm() et edg_contact_ok(), déjà créées pour
-- « Mon programme de concours ».

-- ---------------------------------------------------------------------
-- PARTIE 1 — fonctions sécurisées
-- ---------------------------------------------------------------------

-- Retrouve un élève par prénom + nom (sans tenir compte des majuscules /
-- accents) ou le crée. Utilisée par tous les formulaires d'inscription :
-- plus besoin de télécharger la liste des élèves dans le navigateur.
create or replace function public.famille_enregistrer_cavalier(
  p_prenom text, p_nom text,
  p_parent text default '', p_email text default '', p_tel text default ''
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_id uuid;
  v_prenom text := trim(coalesce(p_prenom, ''));
  v_nom text := coalesce(nullif(trim(coalesce(p_nom, '')), ''), 'À compléter');
begin
  if v_prenom = '' then return null; end if;

  select id into v_id from cavaliers
   where edg_norm(prenom) = edg_norm(v_prenom) and edg_norm(nom) = edg_norm(v_nom)
   order by created_at limit 1;
  if found then return v_id; end if;

  insert into cavaliers (prenom, nom, parent_nom, email, telephone, actif)
  values (v_prenom, v_nom, coalesce(p_parent, ''), coalesce(p_email, ''), coalesce(p_tel, ''), true)
  returning id into v_id;
  return v_id;
end $$;

-- « Mes inscriptions » : vérifie côté serveur que l'email ou le téléphone
-- saisi correspond à l'élève. Ne renvoie jamais de coordonnées : seulement
-- ok / non, et les identifiants à afficher.
--  - si l'élève a une fiche : on compare avec la fiche ;
--  - sinon : on garde les réservations de créneaux libres à ce nom dont
--    l'email ou le téléphone correspond.
create or replace function public.famille_verifier_acces(
  p_prenom text, p_nom text, p_contact text
) returns json
language plpgsql security definer set search_path = public
as $$
declare
  v_cav record;
  v_ids json;
begin
  select id, email, telephone into v_cav from cavaliers
   where edg_norm(prenom) = edg_norm(p_prenom) and edg_norm(nom) = edg_norm(p_nom)
   order by created_at limit 1;

  if found then
    if edg_contact_ok(p_contact, v_cav.email, v_cav.telephone) then
      return json_build_object('ok', true, 'cavalier_id', v_cav.id);
    end if;
    return json_build_object('ok', false);
  end if;

  select json_agg(id) into v_ids from bookings
   where edg_norm(child_name) = edg_norm(p_prenom)
     and edg_norm(child_nom) = edg_norm(p_nom)
     and edg_contact_ok(p_contact, email, phone);

  if v_ids is not null then
    return json_build_object('ok', true, 'booking_ids', v_ids);
  end if;
  return json_build_object('ok', false);
end $$;

revoke all on function public.famille_enregistrer_cavalier(text, text, text, text, text) from public;
revoke all on function public.famille_verifier_acces(text, text, text) from public;
grant execute on function public.famille_enregistrer_cavalier(text, text, text, text, text) to anon, authenticated;
grant execute on function public.famille_verifier_acces(text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- PARTIE 2 — à lancer APRÈS la publication du nouveau code
-- ---------------------------------------------------------------------
-- Les visiteurs anonymes ne peuvent plus lire les colonnes de contact.
-- Ils gardent le droit d'AJOUTER des inscriptions (formulaires) et de lire
-- le reste (noms, dates…) utilisé par l'agenda, « Cours du jour », etc.

revoke select on public.cavaliers from anon;
grant select (id, prenom, nom, niveau, actif, created_at) on public.cavaliers to anon;

revoke select on public.bookings from anon;
grant select (id, slot_id, child_name, child_nom, cheval_id, present, cavalier_id, created_at) on public.bookings to anon;

revoke select on public.event_inscriptions from anon;
grant select (id, event_id, child_name, child_nom, cheval_id, cavalier_id, droit_image, rappel_envoye, created_at) on public.event_inscriptions to anon;
