import { supabase } from './supabase'

// Notifications sur le téléphone (Web Push), pour les moniteurs (portée
// /admin) et pour les familles (portée /).
// La clé publique ci-dessous n'est pas secrète : elle identifie l'écurie
// auprès d'Apple / Google. La clé privée correspondante est uniquement dans
// les variables Netlify (VAPID_PRIVATE_KEY).
export const VAPID_PUBLIC_KEY = 'BJf2TazvtqVlXjdn_h5QU19I_tbTv5x5OyKLT2uHqBGfiTY2CpPQ3cTKHo5oXnNd6rxi5D5f_3qnfVeoeedqloM'
const SW = '/sw-notifications.js'

function cleEnOctets(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/')
  const brut = atob(b64)
  return Uint8Array.from([...brut].map(c => c.charCodeAt(0)))
}

export function estIphone() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function estAppliInstallee() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
}

function pushPossible() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

async function abonnementActuel(portee) {
  if (!pushPossible()) return null
  const reg = await navigator.serviceWorker.getRegistration(portee)
  if (!reg || reg.scope !== new URL(portee, location.origin).href) return null
  return reg.pushManager.getSubscription()
}

// 'indisponible' | 'installer-iphone' | 'bloque' | 'actif' | 'inactif'
export async function etatNotifications(portee) {
  if (!pushPossible()) return estIphone() && !estAppliInstallee() ? 'installer-iphone' : 'indisponible'
  if (Notification.permission === 'denied') return 'bloque'
  const abo = await abonnementActuel(portee)
  return abo && Notification.permission === 'granted' ? 'actif' : 'inactif'
}

// Demande l'autorisation et renvoie l'abonnement du téléphone (ou une raison).
async function sAbonner(portee) {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return { raison: 'refuse' }
  const reg = await navigator.serviceWorker.register(SW, { scope: portee })
  await navigator.serviceWorker.ready
  let abo = await reg.pushManager.getSubscription()
  if (!abo) abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cleEnOctets(VAPID_PUBLIC_KEY) })
  return { abo: abo.toJSON() }
}

// ---------- Moniteurs ----------

export async function activerNotificationsMoniteur() {
  const r = await sAbonner('/admin')
  if (!r.abo) return { ok: false, raison: r.raison }
  const { data: { session } } = await supabase.auth.getSession()
  const { error } = await supabase.from('push_abonnements').upsert({
    role: 'moniteur',
    cavalier_id: null,
    endpoint: r.abo.endpoint,
    p256dh: r.abo.keys.p256dh,
    auth: r.abo.keys.auth,
    user_email: session?.user?.email || null,
    appareil: navigator.userAgent.slice(0, 200)
  }, { onConflict: 'endpoint,role,cavalier_id' })
  if (error) return { ok: false, raison: 'enregistrement' }
  return { ok: true }
}

export async function desactiverNotificationsMoniteur() {
  const abo = await abonnementActuel('/admin')
  if (abo) {
    await supabase.from('push_abonnements').delete().eq('endpoint', abo.endpoint).eq('role', 'moniteur')
    await abo.unsubscribe()
  }
}

// Envoie une notification depuis l'espace moniteurs : à tous les moniteurs
// et, si un cours est indiqué, aux familles des élèves de ce cours.
//   cours : { slotId } (créneau libre) ou { seanceId } (cours fixe)
// Ne bloque jamais l'action en cours si l'envoi échoue.
export async function notifier({ titre, texte, titreFamilles, texteFamilles, cours = null, test = false }) {
  try {
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/.netlify/functions/notifier', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {})
      },
      body: JSON.stringify({ titre, texte, titreFamilles, texteFamilles, cours, test })
    })
    return res.ok
  } catch {
    return false
  }
}

// ---------- Familles ----------

export async function activerNotificationsFamille({ prenom, nom, contact }) {
  const r = await sAbonner('/')
  if (!r.abo) return { ok: false, raison: r.raison }
  const { data, error } = await supabase.rpc('famille_activer_notifications', {
    p_prenom: prenom.trim(), p_nom: nom.trim(), p_contact: contact.trim(),
    p_endpoint: r.abo.endpoint, p_p256dh: r.abo.keys.p256dh, p_auth: r.abo.keys.auth
  })
  if (error || !data?.ok) return { ok: false, raison: 'verification' }
  return { ok: true, prenom: data.prenom }
}

export async function elevesSuivisSurCeTelephone() {
  const abo = await abonnementActuel('/')
  if (!abo || Notification.permission !== 'granted') return []
  const { data } = await supabase.rpc('famille_notifications_suivies', { p_endpoint: abo.endpoint })
  return Array.isArray(data) ? data : []
}

export async function desactiverNotificationsFamille() {
  const abo = await abonnementActuel('/')
  if (abo) {
    await supabase.rpc('famille_desactiver_notifications', { p_endpoint: abo.endpoint })
    await abo.unsubscribe()
  }
}
