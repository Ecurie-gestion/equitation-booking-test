import { supabase } from './supabase'

// Normalise un nom pour comparaison : insensible aux accents, à la casse,
// aux espaces superflus. C'est la clé d'identité d'un élève (nom + prénom) —
// l'email et le téléphone peuvent varier d'une réservation à l'autre, le nom non.
export function normalizeName(str) {
  return (str || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

// Version « compacte » : uniquement lettres et chiffres (sans espaces, tirets,
// apostrophes ni emoji). « Mangin -ANTOINE » et « Mangin-Antoine » donnent
// la même chose. Même logique que edg_compact() dans la base.
export function compactName(str) {
  return normalizeName(str).replace(/[^a-z0-9]/g, '')
}

// S'agit-il du même élève ? Tolère les accents, majuscules, espaces, tirets,
// et un prénom / nom tapés à l'envers (« Akinci Jade » = « Jade Akinci »).
export function memeEleve(cavalier, prenom, nom) {
  const p = compactName(prenom)
  const n = compactName(nom)
  const cp = compactName(cavalier?.prenom)
  const cn = compactName(cavalier?.nom)
  if (!p || !cp) return false
  return (cp === p && cn === n) || (!!n && cp === n && cn === p)
}

function memeTelephone(a, b) {
  const da = (a || '').replace(/\D/g, '')
  const db = (b || '').replace(/\D/g, '')
  return da.length >= 9 && db.length >= 9 && da.slice(-9) === db.slice(-9)
}

// Cherche dans une liste de fiches (espace moniteurs) une fiche qui ressemble
// à celle qu'on s'apprête à créer : même élève (voir memeEleve), ou même
// prénom avec le même e-mail ou téléphone (nom abrégé ou mal tapé).
export function ficheRessemblante(liste, { prenom, nom, email, telephone }) {
  const p = compactName(prenom)
  const mail = (email || '').trim().toLowerCase()
  return (liste || []).find(c => memeEleve(c, prenom, nom)) ||
    (liste || []).find(c => compactName(c.prenom) === p && (
      (mail && (c.email || '').trim().toLowerCase() === mail) || memeTelephone(c.telephone, telephone)
    )) || null
}

// Trie une liste d'élèves par prénom puis nom, dans l'ordre alphabétique
// français (É avec E, majuscules/minuscules mélangées) — pour retrouver vite
// un élève dans les listes déroulantes de l'espace moniteurs.
export function triParPrenom(liste) {
  const cle = c => `${c.prenom || ''} ${c.nom || ''}`
  return [...(liste || [])].sort((a, b) =>
    cle(a).localeCompare(cle(b), 'fr', { sensitivity: 'base', ignorePunctuation: true }))
}

// Quand un élève s'inscrit (ou est inscrit par l'admin) à un créneau, un cours
// fixe ou un stage, on s'assure qu'il existe aussi dans la liste des cavaliers
// de l'admin, en le retrouvant par prénom+nom (normalisé) plutôt que par email
// ou téléphone qui peuvent différer d'une inscription à l'autre pour le même
// enfant. Ça garantit un historique unique et fiable par élève.
//
// La recherche et la création se font dans la base (fonction sécurisée
// famille_enregistrer_cavalier) : le navigateur des familles n'a plus besoin
// de lire la liste des élèves ni leurs coordonnées.
export async function upsertCavalierDepuisReservation({ child_name, child_nom, parent_name, email, phone }) {
  const prenom = (child_name || '').trim()
  if (!prenom) return null

  const { data, error } = await supabase.rpc('famille_enregistrer_cavalier', {
    p_prenom: prenom,
    p_nom: (child_nom || '').trim(),
    p_parent: parent_name || '',
    p_email: email || '',
    p_tel: phone || ''
  })
  if (error) return null
  return data || null
}

// Le même élève (prénom + nom, sans tenir compte des majuscules, accents ni
// espaces) figure-t-il déjà dans cette liste d'inscriptions ?
export function dejaInscrit(inscriptions, child_name, child_nom) {
  const p = normalizeName(child_name)
  const n = normalizeName(child_nom)
  return (inscriptions || []).some(i => normalizeName(i.child_name) === p && normalizeName(i.child_nom) === n)
}
