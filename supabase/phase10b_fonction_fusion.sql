-- Phase 10b — Outil de fusion de deux fiches élèves (à lancer depuis Supabase)
--   select edg_fusionner_cavaliers('<id du doublon>', '<id de la fiche gardée>');
-- Rattache tout l'historique du doublon à la fiche gardée, complète ses
-- coordonnées ; si l'e-mail / téléphone du doublon est différent (ex. l'autre
-- parent), il est ajouté dans « Nom du parent » pour ne rien perdre.
-- Une copie du doublon reste dans cavaliers_fusionnes.
create or replace function public.edg_fusionner_cavaliers(p_doublon uuid, p_garder uuid)
returns text language plpgsql security definer set search_path = public as $$
declare d cavaliers; k cavaliers; extra text := '';
begin
  select * into d from cavaliers where id = p_doublon;
  select * into k from cavaliers where id = p_garder;
  if d.id is null or k.id is null or d.id = k.id then raise exception 'Fiches invalides'; end if;

  insert into cavaliers_fusionnes select c.*, k.id, now() from cavaliers c where c.id = d.id;

  if coalesce(d.email,'') <> '' and coalesce(k.email,'') <> '' and lower(trim(d.email)) <> lower(trim(k.email)) then
    extra := extra || trim(d.email);
  end if;
  if coalesce(d.telephone,'') <> '' and coalesce(k.telephone,'') <> ''
     and right(regexp_replace(d.telephone,'\D','','g'),9) <> right(regexp_replace(k.telephone,'\D','','g'),9) then
    extra := extra || case when extra <> '' then ', ' else '' end || trim(d.telephone);
  end if;

  update cavaliers set
    parent_nom = nullif(concat_ws(' / ',
      nullif(k.parent_nom,''),
      case when coalesce(d.parent_nom,'') <> '' and edg_norm(d.parent_nom) <> edg_norm(coalesce(k.parent_nom,''))
           then d.parent_nom end
      || case when extra <> '' then ' (' || extra || ')' else '' end,
      case when coalesce(d.parent_nom,'') = '' and extra <> '' then 'autre contact (' || extra || ')' end
    ), ''),
    email = case when coalesce(k.email,'') = '' then d.email else k.email end,
    telephone = case when coalesce(k.telephone,'') = '' then d.telephone else k.telephone end,
    niveau = coalesce(nullif(k.niveau,''), d.niveau),
    actif = k.actif or d.actif
  where id = k.id;

  update presences q set present = coalesce(q.present, p.present)
    from presences p where p.cavalier_id = d.id and q.cavalier_id = k.id and q.seance_id = p.seance_id;
  delete from presences p where p.cavalier_id = d.id
    and exists (select 1 from presences q where q.cavalier_id = k.id and q.seance_id = p.seance_id);
  update presences set cavalier_id = k.id where cavalier_id = d.id;

  update abonnements set cavalier_id = k.id where cavalier_id = d.id;

  update event_inscriptions q set cheval_id = coalesce(q.cheval_id, p.cheval_id)
    from event_inscriptions p where p.cavalier_id = d.id and q.cavalier_id = k.id and q.event_id = p.event_id;
  delete from event_inscriptions p where p.cavalier_id = d.id
    and exists (select 1 from event_inscriptions q where q.cavalier_id = k.id and q.event_id = p.event_id);
  update event_inscriptions set cavalier_id = k.id, child_name = k.prenom, child_nom = k.nom where cavalier_id = d.id;

  delete from bookings p where p.cavalier_id = d.id
    and exists (select 1 from bookings q where q.cavalier_id = k.id and q.slot_id = p.slot_id);
  update bookings set cavalier_id = k.id, child_name = k.prenom, child_nom = k.nom where cavalier_id = d.id;

  delete from cavaliers where id = d.id;
  return d.prenom || ' ' || d.nom || ' fusionné dans ' || k.prenom || ' ' || k.nom;
end $$;
revoke all on function public.edg_fusionner_cavaliers(uuid, uuid) from public, anon, authenticated;

-- Fiches à examiner avant fusion (sans coordonnées)
select left(c.id::text,8) id, c.prenom, c.nom, c.created_at::date cree,
  (select count(*) from abonnements a where a.cavalier_id=c.id) ab,
  (select count(*) from bookings b where b.cavalier_id=c.id) cr,
  (select count(*) from event_inscriptions e where e.cavalier_id=c.id) ev,
  (select count(*) from presences p where p.cavalier_id=c.id) pr
from cavaliers c
where (edg_compact(prenom) like 'math%' and edg_compact(nom) like 'jos%')
   or (edg_compact(prenom) = 'romane' and edg_compact(nom) = 'sjongers')
   or edg_compact(prenom) = 'yael'
order by c.prenom, c.created_at;
