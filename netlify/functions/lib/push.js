// Envoi de notifications sur les téléphones (Web Push) : moniteurs et
// familles. Partagé par notifier.js et send-rappels.js (ce dossier "lib"
// n'est pas lui-même une fonction Netlify).
const webpush = require('web-push')

const VAPID_PUBLIC_KEY = 'BJf2TazvtqVlXjdn_h5QU19I_tbTv5x5OyKLT2uHqBGfiTY2CpPQ3cTKHo5oXnNd6rxi5D5f_3qnfVeoeedqloM'
const VAPID_CONTACT = 'mailto:ecuriedegroynne1@gmail.com'

let pret = null
function preparer() {
  if (pret !== null) return pret
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!privateKey) {
    console.error('VAPID_PRIVATE_KEY manquante dans les variables Netlify : notifications non envoyées.')
    pret = false
  } else {
    webpush.setVapidDetails(VAPID_CONTACT, VAPID_PUBLIC_KEY, privateKey)
    pret = true
  }
  return pret
}

async function envoyerA(supabase, abonnements, message) {
  if (!preparer() || !abonnements || abonnements.length === 0) return 0
  const charge = JSON.stringify({
    title: message.title || 'Écurie de Groynne',
    body: message.body || '',
    url: message.url,
    tag: message.tag
  })
  // Un même téléphone peut suivre plusieurs enfants du même cours : une
  // seule notification par téléphone.
  const vus = new Set()
  let envoyes = 0
  for (const a of abonnements) {
    if (vus.has(a.endpoint)) continue
    vus.add(a.endpoint)
    try {
      await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, charge, { TTL: 60 * 60 * 24 })
      envoyes++
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) {
        // Téléphone qui n'accepte plus les notifications : on l'oublie.
        await supabase.from('push_abonnements').delete().eq('endpoint', a.endpoint)
      } else {
        console.error('Erreur envoi notification:', err.statusCode, err.body || err.message)
      }
    }
  }
  return envoyes
}

// À tous les moniteurs qui ont activé les notifications.
async function envoyerPushMoniteurs(supabase, message) {
  const { data, error } = await supabase.from('push_abonnements').select('endpoint, p256dh, auth').eq('role', 'moniteur')
  if (error) { console.error('Lecture push_abonnements:', error); return 0 }
  return envoyerA(supabase, data, { url: '/admin', ...message })
}

// Aux familles qui suivent au moins un des élèves indiqués.
async function envoyerPushFamilles(supabase, cavalierIds, message) {
  const ids = [...new Set((cavalierIds || []).filter(Boolean))]
  if (ids.length === 0) return 0
  const { data, error } = await supabase.from('push_abonnements').select('endpoint, p256dh, auth')
    .eq('role', 'famille').in('cavalier_id', ids)
  if (error) { console.error('Lecture push_abonnements:', error); return 0 }
  return envoyerA(supabase, data, { url: '/', ...message })
}

// Élèves d'un cours : créneau libre (bookings) ou cours fixe (présences).
async function elevesDuCours(supabase, cours) {
  if (!cours) return []
  if (cours.slotId) {
    const { data } = await supabase.from('bookings').select('cavalier_id').eq('slot_id', cours.slotId)
    return (data || []).map(b => b.cavalier_id)
  }
  if (cours.seanceId) {
    const { data } = await supabase.from('presences').select('cavalier_id, exclu').eq('seance_id', cours.seanceId)
    return (data || []).filter(p => !p.exclu).map(p => p.cavalier_id)
  }
  return []
}

module.exports = { envoyerPushMoniteurs, envoyerPushFamilles, elevesDuCours }
