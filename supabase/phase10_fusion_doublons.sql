-- Phase 10 — Fusion des fiches élèves en double (7 décembre 2026)
-- Chaque doublon est rattaché à la fiche gardée (abonnements, présences,
-- créneaux libres, stages/concours), ses coordonnées complètent celles de la
-- fiche gardée, puis il est supprimé. Une copie de chaque fiche supprimée est
-- conservée dans public.cavaliers_fusionnes (lisible seulement depuis Supabase).
-- Les deux fiches communes « Inés + Cloé » (famille Espana) sont séparées :
-- chaque réservation est attribuée à Inés ET recopiée pour Cloé.

create table if not exists public.cavaliers_fusionnes as
  select c.*, null::uuid as fusionne_dans, now() as fusionne_le
  from public.cavaliers c where false;
alter table public.cavaliers_fusionnes enable row level security;
revoke all on public.cavaliers_fusionnes from anon, authenticated;

do $$
declare
  r record; dk uuid; kk uuid; kp text; kn text;
begin
  for r in select * from (values
    ('bdd1bcd0','60d46296'), -- Akinci Jade -> Jade Akinci
    ('067e79a8','4056c049'), -- Dothey Azriël -> Azriël Dothey
    ('7b5a46fe','9203e8aa'), -- Jottard hottart Eleanore -> Eleanore Jottard hottart
    ('27338b8b','b26ac57b'), -- Zanotto Fanny -> Fanny Zanotto
    ('4222a26c','2527a961'), -- Kristina Mangin -> Kristina Mangin-Antoine
    ('db8b801b','2527a961'), -- Kristina Mangin -ANTOINE -> Kristina Mangin-Antoine
    ('2f20b5f5','6a1d9791'), -- Mila B -> Mila Bouillon
    ('85b8939c','5580313b'), -- Noemie Va -> Noémie Valange
    ('95bd0533','3b58df0b'), -- Ophelie M -> Ophélie Malherbe
    ('795d9ee1','919c6b25'), -- Emma Josselet (vide) -> Emma Josselet
    ('a8f3fdad','7bd130f7'), -- Yael Yael (2e fiche) -> Yael Yael
    ('22267e16','ceb230fc')  -- Cloé Espana -> Cloé Espana Sauveur
  ) v(d,k) loop
    select id into dk from public.cavaliers where id::text like r.d||'%';
    select id, prenom, nom into kk, kp, kn from public.cavaliers where id::text like r.k||'%';
    if dk is null or kk is null then raise exception 'Fiche introuvable % / %', r.d, r.k; end if;

    insert into public.cavaliers_fusionnes select c.*, kk, now() from public.cavaliers c where c.id = dk;

    update public.cavaliers k set
      parent_nom = case
        when coalesce(k.parent_nom,'') = '' then d.parent_nom
        when coalesce(d.parent_nom,'') = '' or edg_norm(d.parent_nom) = edg_norm(k.parent_nom) then k.parent_nom
        else k.parent_nom || ' / ' || d.parent_nom end,
      email = case when coalesce(k.email,'') = '' then d.email else k.email end,
      telephone = case when coalesce(k.telephone,'') = '' then d.telephone else k.telephone end,
      niveau = coalesce(nullif(k.niveau,''), d.niveau),
      actif = k.actif or d.actif
    from public.cavaliers d where k.id = kk and d.id = dk;

    -- Présences : une seule par séance et par élève
    update public.presences q set present = coalesce(q.present, p.present)
      from public.presences p where p.cavalier_id = dk and q.cavalier_id = kk and q.seance_id = p.seance_id;
    delete from public.presences p where p.cavalier_id = dk
      and exists (select 1 from public.presences q where q.cavalier_id = kk and q.seance_id = p.seance_id);
    update public.presences set cavalier_id = kk where cavalier_id = dk;

    update public.abonnements set cavalier_id = kk where cavalier_id = dk;

    -- Stages / concours : pas deux fois le même événement
    update public.event_inscriptions q set cheval_id = coalesce(q.cheval_id, p.cheval_id)
      from public.event_inscriptions p where p.cavalier_id = dk and q.cavalier_id = kk and q.event_id = p.event_id;
    delete from public.event_inscriptions p where p.cavalier_id = dk
      and exists (select 1 from public.event_inscriptions q where q.cavalier_id = kk and q.event_id = p.event_id);
    update public.event_inscriptions set cavalier_id = kk, child_name = kp, child_nom = kn where cavalier_id = dk;

    -- Créneaux libres : pas deux fois le même créneau
    delete from public.bookings p where p.cavalier_id = dk
      and exists (select 1 from public.bookings q where q.cavalier_id = kk and q.slot_id = p.slot_id);
    update public.bookings set cavalier_id = kk, child_name = kp, child_nom = kn where cavalier_id = dk;

    delete from public.cavaliers where id = dk;
  end loop;

  -- Famille Espana : séparer les fiches communes « Inés + Cloé »
  declare ines uuid; cloe uuid; ip text; inn text; cp text; cn text; begin
    select id, prenom, nom into ines, ip, inn from public.cavaliers where id::text like 'b528e50d%';
    select id, prenom, nom into cloe, cp, cn from public.cavaliers where id::text like 'ceb230fc%';
    if ines is null or cloe is null then raise exception 'Fiches Espana introuvables'; end if;

    insert into public.bookings
      select (jsonb_populate_record(null::public.bookings,
        to_jsonb(b) || jsonb_build_object('id', gen_random_uuid(), 'cavalier_id', cloe, 'child_name', cp, 'child_nom', cn))).*
      from public.bookings b join public.cavaliers c on c.id = b.cavalier_id
      where c.id::text like 'f101d1c6%' or c.id::text like '61c0beb2%';

    update public.bookings b set cavalier_id = ines, child_name = ip, child_nom = inn
      from public.cavaliers c where c.id = b.cavalier_id and (c.id::text like 'f101d1c6%' or c.id::text like '61c0beb2%');

    insert into public.cavaliers_fusionnes select c.*, ines, now() from public.cavaliers c
      where c.id::text like 'f101d1c6%' or c.id::text like '61c0beb2%';
    delete from public.cavaliers where id::text like 'f101d1c6%' or id::text like '61c0beb2%';
  end;
end $$;

select (select count(*) from public.cavaliers) as eleves_restants,
       (select count(*) from public.cavaliers_fusionnes) as fiches_sauvegardees;
