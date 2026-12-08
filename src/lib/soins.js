import { toLocalISODate } from './dates'

// Fréquence de rappel par type de soin, en jours. Valeurs par défaut,
// modifiables par les moniteurs (table soins_frequences).
//   0    = à chaque changement de saison (21/3, 21/6, 22/9, 21/12)
//   null = pas de rappel
export const FREQUENCES_DEFAUT = { vermifuge: 0, ferrage: 56, parage: 182, vaccin: 365, dentiste: 365, autre: null }

// Types qui concernent tous les chevaux actifs (rappel « jamais noté » même
// sans historique). Les pieds : un cheval dont le dernier soin des pieds est
// un ferrage reçoit le rappel du maréchal ; sinon celui du parage.
const POUR_TOUS = ['vermifuge', 'vaccin', 'dentiste', 'parage']

export const JOURS_AVANT = 14 // « à faire bientôt » : dans les 2 semaines

const SAISONS = ['03-21', '06-21', '09-22', '12-21']

function ajouterJours(dateIso, jours) {
  const d = new Date(dateIso + 'T12:00:00')
  d.setDate(d.getDate() + jours)
  return toLocalISODate(d)
}

// Premier changement de saison strictement après la date donnée.
export function prochaineSaison(dateIso) {
  const annee = Number(dateIso.slice(0, 4))
  for (const a of [annee, annee + 1]) {
    for (const md of SAISONS) {
      const d = `${a}-${md}`
      if (d > dateIso) return d
    }
  }
  return null
}

export function prochaineDate(dernier, jours) {
  return jours === 0 ? prochaineSaison(dernier) : ajouterJours(dernier, jours)
}

// Pour chaque cheval actif et chaque type avec une fréquence : dernier soin,
// prochaine date et état ('retard' | 'bientot' | 'ok' | 'jamais').
export function calculerEcheances(chevaux, soins, frequences = FREQUENCES_DEFAUT) {
  const aujourdhui = toLocalISODate(new Date())
  const limite = ajouterJours(aujourdhui, JOURS_AVANT)
  const dernier = {}
  for (const s of soins || []) {
    const cle = `${s.cheval_id}|${s.type}`
    if (!dernier[cle] || s.date > dernier[cle]) dernier[cle] = s.date
  }
  const resultats = []
  for (const ch of (chevaux || []).filter(c => c.actif !== false)) {
    const ferre = (dernier[`${ch.id}|ferrage`] || '') > (dernier[`${ch.id}|parage`] || '')
    for (const [type, jours] of Object.entries(frequences)) {
      if (jours === null || jours === undefined) continue
      if (type === 'parage' && ferre) continue
      if (type === 'ferrage' && !ferre) continue
      const der = dernier[`${ch.id}|${type}`]
      if (!der) {
        if (POUR_TOUS.includes(type)) resultats.push({ cheval: ch, type, dernier: null, prochain: null, etat: 'jamais' })
        continue
      }
      const prochain = prochaineDate(der, jours)
      const etat = prochain < aujourdhui ? 'retard' : prochain <= limite ? 'bientot' : 'ok'
      resultats.push({ cheval: ch, type, dernier: der, prochain, etat })
    }
  }
  return resultats
}
