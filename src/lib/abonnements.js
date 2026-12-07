// Un cavalier est-il attendu à une séance de cours fixe, selon son type
// d'abonnement ? (utilisé côté familles et côté moniteurs)
//  - "unite" : uniquement à la date choisie
//  - "dix_lecons" : à partir de la date de début
//  - "vacances_a_vacances" : entre la date de début et la date de fin (si connue)
export function estAttendu(abonnement, dateSeance) {
  if (abonnement.type === 'unite') return abonnement.date_debut === dateSeance
  if (abonnement.type === 'dix_lecons') return abonnement.date_debut <= dateSeance
  if (abonnement.type === 'vacances_a_vacances') {
    return abonnement.date_debut <= dateSeance && (!abonnement.date_fin || abonnement.date_fin >= dateSeance)
  }
  return false
}
