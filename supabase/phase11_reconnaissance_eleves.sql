-- Phase 11 — Mieux reconnaître un élève déjà connu (7 décembre 2026)
-- Évite de recréer des doublons quand un parent tape le nom autrement :
-- inversé (« Akinci Jade »), avec/sans trait d'union ou espace
-- (« Mangin -ANTOINE »), avec un emoji, ou abrégé (« Mila B ») — dans ce
-- dernier cas seulement si l'e-mail ou le téléphone correspond à la fiche.

-- Nom « compacté » : sans accents, minuscules, uniquement lettres et chiffres.
create or replace function public.edg_compact(t text)
returns text language sql immutable as $$
  select regexp_replace(edg_norm(t), '[^a-z0-9]', '', 'g')
$$;

-- Retrouve la fiche d'un élève (la plus ancienne en cas d'égalité), ou null.
create or replace function public.edg_trouver_cavalier(
  p_prenom text, p_nom text, p_email text default '', p_tel text default ''
) returns uuid
language plpgsql stable security definer set search_path = public
as $$
declare
  v_id uuid;
  p text := edg_compact(p_prenom);
  n text := edg_compact(p_nom);
  v_nb int;
begin
  if p = '' then return null; end if;

  -- 1. même prénom et même nom (accents, majuscules, espaces, tirets ignorés)
  select id into v_id from cavaliers
   where edg_compact(prenom) = p and edg_compact(nom) = n
   order by created_at limit 1;
  if found then return v_id; end if;

  -- 2. prénom et nom inversés
  if n <> '' then
    select id into v_id from cavaliers
     where edg_compact(prenom) = n and edg_compact(nom) = p
     order by created_at limit 1;
    if found then return v_id; end if;
  end if;

  -- 3. même prénom + même e-mail ou téléphone (nom abrégé ou mal tapé),
  --    seulement si une seule fiche correspond
  if coalesce(trim(p_email), '') <> '' or coalesce(trim(p_tel), '') <> '' then
    select count(*), min(id::text)::uuid into v_nb, v_id from cavaliers
     where edg_compact(prenom) = p
       and (edg_contact_ok(p_email, email, telephone) or edg_contact_ok(p_tel, email, telephone));
    if v_nb = 1 then return v_id; end if;
  end if;

  return null;
end $$;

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

  v_id := edg_trouver_cavalier(v_prenom, v_nom, p_email, p_tel);
  if v_id is not null then return v_id; end if;

  insert into cavaliers (prenom, nom, parent_nom, email, telephone, actif)
  values (v_prenom, v_nom, coalesce(p_parent, ''), coalesce(p_email, ''), coalesce(p_tel, ''), true)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.famille_verifier_acces(
  p_prenom text, p_nom text, p_contact text
) returns json
language plpgsql security definer set search_path = public
as $$
declare
  v_id uuid;
  v_cav record;
  v_ids json;
begin
  v_id := edg_trouver_cavalier(p_prenom, p_nom, p_contact, p_contact);
  if v_id is not null then
    select id, email, telephone into v_cav from cavaliers where id = v_id;
    if edg_contact_ok(p_contact, v_cav.email, v_cav.telephone) then
      return json_build_object('ok', true, 'cavalier_id', v_cav.id);
    end if;
    return json_build_object('ok', false);
  end if;

  select json_agg(id) into v_ids from bookings
   where edg_compact(child_name) = edg_compact(p_prenom)
     and edg_compact(child_nom) = edg_compact(p_nom)
     and edg_contact_ok(p_contact, email, phone);

  if v_ids is not null then
    return json_build_object('ok', true, 'booking_ids', v_ids);
  end if;
  return json_build_object('ok', false);
end $$;

revoke all on function public.edg_compact(text) from public;
revoke all on function public.edg_trouver_cavalier(text, text, text, text) from public;
grant execute on function public.edg_compact(text) to authenticated;
-- edg_trouver_cavalier n'est appelée que par les deux fonctions ci-dessus
-- (elle ne renvoie jamais de coordonnées, mais inutile de l'exposer).
revoke all on function public.famille_enregistrer_cavalier(text, text, text, text, text) from public;
revoke all on function public.famille_verifier_acces(text, text, text) from public;
grant execute on function public.famille_enregistrer_cavalier(text, text, text, text, text) to anon, authenticated;
grant execute on function public.famille_verifier_acces(text, text, text) to anon, authenticated;

-- Petit test (ne modifie rien) : doit trouver la même fiche dans les 3 cas.
select edg_trouver_cavalier('Jade', 'Akinci') = edg_trouver_cavalier('Akinci', 'Jade') as inverse_ok,
       edg_trouver_cavalier('Kristina', 'Mangin-Antoine') = edg_trouver_cavalier('kristina', 'MANGIN -antoine') as tiret_ok,
       edg_trouver_cavalier('Emma', 'Josselet') is not null as emoji_ok;
