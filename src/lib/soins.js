import { toLocalISODate } from './dates'

// Fréquence de rappel par type de soin (en jours). Valeurs par défaut,
// modifiables par les moniteurs (table soins_frequences). null = pas de rappel.
export const FREQUENCES_DEFAUT = { vermifuge: 90, ferrage: 42, vaccin: 365, dentiste: 365, autre: null }

// Types qui concernent tous les chevaux (rappel même si jamais noté).
// Le maréchal (ferrage) ne concerne que les chevaux déjà ferrés au moins une
// fois : les chevaux pieds nus ne reçoivent pas de rappel.
const POUR_TOUS = ['vermifuge', 'vaccin', 'dentiste']

export const JOURS_AVANT = 14 // « à faire bientôt » : dans les 2 semaines

function ajouterJours(dateIso, jours) {
  const d = new Date(dateIso + 'T12:00:00')
  d.setDate(d.getDate() + jours)
  return toLocalISODate(d)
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
    for (const [type, jours] of Object.entries(frequences)) {
      if (!jours) continue
      const der = dernier[`${ch.id}|${type}`]
      if (!der) {
        if (POUR_TOUS.includes(type)) resultats.push({ cheval: ch, type, dernier: null, prochain: null, etat: 'jamais' })
        continue
      }
      const prochain = ajouterJours(der, jours)
      const etat = prochain < aujourdhui ? 'retard' : prochain <= limite ? 'bientot' : 'ok'
      resultats.push({ cheval: ch, type, dernier: der, prochain, etat })
    }
  }
  return resultats
}
