const { createClient } = require('@supabase/supabase-js')
const { envoyerPushMoniteurs, envoyerPushFamilles } = require('./lib/push')

// Envoie un rappel par email aux familles inscrites à un stage ou un
// événement qui commence dans 2 à 3 jours, et qui n'ont pas encore reçu ce
// rappel (colonne event_inscriptions.rappel_envoye). Ne concerne pas les
// cours fixes hebdomadaires, pour ne pas spammer les mêmes familles chaque
// semaine.
//
// Déclenché automatiquement chaque jour par Netlify (voir netlify.toml).
// Réutilise le même service d'envoi d'email (EmailJS) que le reste du site
// (notifications de modif/annulation de cours), donc les rappels partent
// bien de la même adresse déjà configurée dans EmailJS.

const EMAILJS_SERVICE_ID = 'service_oa63ggp'
const EMAILJS_TEMPLATE_ID = 'template_uj4ylsf'
const EMAILJS_PUBLIC_KEY = '2N9uGy2kH6-dCAWF5'

function toLocalISODate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

async function envoyerEmail(to_email, subject, message) {
  const privateKey = process.env.EMAILJS_PRIVATE_KEY
  if (!privateKey) {
    console.error('EMAILJS_PRIVATE_KEY manquante dans les variables d\'environnement Netlify.')
    return false
  }
  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: EMAILJS_SERVICE_ID,
        template_id: EMAILJS_TEMPLATE_ID,
        user_id: EMAILJS_PUBLIC_KEY,
        accessToken: privateKey,
        template_params: { to_email, subject, message }
      })
    })
    if (!res.ok) {
      console.error('Erreur EmailJS:', res.status, await res.text())
      return false
    }
    return true
  } catch (error) {
    console.error('Erreur envoi email:', error)
    return false
  }
}

// Adresse de l'écurie : reçoit le rappel « encoder les congés scolaires ».
const EMAIL_ECURIE = 'ecuriedegroynne1@gmail.com'
const ALERTE_VACANCES_JOURS = 120

// Chaque lundi, si les congés scolaires encodés couvrent moins de 4 mois à
// venir, on prévient l'écurie : les cours fixes ne sont créés
// automatiquement qu'en dehors des congés encodés.
async function rappelCongesScolaires(supabase) {
  if (new Date().getDay() !== 1) return
  const { data, error } = await supabase
    .from('vacances_scolaires').select('date_fin').order('date_fin', { ascending: false }).limit(1)
  if (error) { console.error('Erreur lecture vacances:', error); return }
  const fin = data?.[0]?.date_fin || ''
  const limite = new Date(); limite.setDate(limite.getDate() + ALERTE_VACANCES_JOURS)
  if (fin && fin >= toLocalISODate(limite)) return
  const texteFin = fin
    ? `Les congés scolaires ne sont encodés que jusqu'au ${new Date(fin + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}.`
    : "Aucun congé scolaire n'est encodé."
  await envoyerPushMoniteurs(supabase, {
    title: '📅 Congés scolaires à encoder',
    body: `${texteFin} Pense à ajouter les suivants (Gestion des créneaux › Vacances scolaires).`,
    tag: 'conges'
  })
  await envoyerEmail(EMAIL_ECURIE, 'Rappel : encoder les prochains congés scolaires',
    `${texteFin}\n\nPense à ajouter les suivants dans l'espace moniteurs (Gestion des créneaux › Vacances scolaires) : les cours fixes ne sont créés automatiquement qu'en dehors des congés encodés.\n\nCe rappel est envoyé chaque lundi jusqu'à ce que ce soit fait.`)
}

// Chaque lundi : les packs de 10 leçons épuisés (encore actifs) — le moment
// de proposer un nouveau pack.
async function notifierPacksEpuises(supabase) {
  if (new Date().getDay() !== 1) return
  const { data, error } = await supabase
    .from('abonnements')
    .select('id, cavaliers(prenom, nom)')
    .eq('type', 'dix_lecons').eq('actif', true).lte('lecons_restantes', 0)
  if (error || !data || data.length === 0) return
  const noms = data.map(a => [a.cavaliers?.prenom, a.cavaliers?.nom].filter(Boolean).join(' ')).filter(Boolean)
  await envoyerPushMoniteurs(supabase, {
    title: `🎟️ ${data.length} pack${data.length > 1 ? 's' : ''} de 10 leçons épuisé${data.length > 1 ? 's' : ''}`,
    body: `${noms.slice(0, 6).join(', ')}${noms.length > 6 ? '…' : ''} — à renouveler ou terminer dans « Mes cours ».`,
    tag: 'packs'
  })
}

// Stages / concours / événements qui commencent dans 2 jours : les moniteurs
// sont prévenus (avec le nombre d'inscrits), et les familles des inscrits
// qui ont activé les notifications reçoivent un rappel.
async function notifierEvenementsProches(supabase) {
  const dans2 = new Date(); dans2.setDate(dans2.getDate() + 2)
  const { data: evs, error } = await supabase
    .from('events').select('id, title, type, date_start').eq('date_start', toLocalISODate(dans2))
  if (error || !evs) return
  for (const ev of evs) {
    const { data: inscrits } = await supabase.from('event_inscriptions').select('cavalier_id').eq('event_id', ev.id)
    const count = (inscrits || []).length
    const icone = ev.type === 'concours' ? '🏆' : ev.type === 'stage' ? '🐴' : '📌'
    await envoyerPushMoniteurs(supabase, {
      title: `${icone} ${ev.title} dans 2 jours`,
      body: `${formatDateFr(ev.date_start)} — ${count} inscrit${count > 1 ? 's' : ''}.`,
      tag: `event-${ev.id}`
    })
    await envoyerPushFamilles(supabase, (inscrits || []).map(i => i.cavalier_id), {
      title: `${icone} Rappel : ${ev.title}`,
      body: `C'est ${formatDateFr(ev.date_start)}, dans 2 jours. À bientôt à l'écurie !`,
      tag: `event-${ev.id}`
    })
  }
}

// Chaque lundi : soins des chevaux en retard ou à faire dans les 7 jours
// (même calcul que le bloc « Soins » de l'onglet Chevaux, src/lib/soins.js).
// Fréquence en jours ; 0 = à chaque changement de saison ; null = pas de rappel.
const FREQUENCES_DEFAUT = { vermifuge: 0, ferrage: 56, parage: 182, vaccin: 365, dentiste: 365, autre: null }
const LIBELLES_SOINS = { vermifuge: 'Vermifuge', ferrage: 'Maréchal', parage: 'Parage', vaccin: 'Vaccin', dentiste: 'Dentiste', autre: 'Autre soin' }
const SAISONS = ['03-21', '06-21', '09-22', '12-21']
function prochaineDateSoin(dernier, jours) {
  if (jours === 0) {
    const annee = Number(dernier.slice(0, 4))
    for (const a of [annee, annee + 1]) for (const md of SAISONS) if (`${a}-${md}` > dernier) return `${a}-${md}`
    return null
  }
  const p = new Date(dernier + 'T12:00:00'); p.setDate(p.getDate() + jours)
  return toLocalISODate(p)
}
async function notifierSoinsChevaux(supabase) {
  if (new Date().getDay() !== 1) return
  const [{ data: chevaux }, { data: soins }, { data: freqs }] = await Promise.all([
    supabase.from('chevaux').select('id, nom').eq('actif', true),
    supabase.from('soins_chevaux').select('cheval_id, type, date'),
    supabase.from('soins_frequences').select('type, jours')
  ])
  const frequences = { ...FREQUENCES_DEFAUT }
  for (const f of freqs || []) frequences[f.type] = f.jours
  const dernier = {}
  for (const s of soins || []) {
    const cle = `${s.cheval_id}|${s.type}`
    if (!dernier[cle] || s.date > dernier[cle]) dernier[cle] = s.date
  }
  const aujourdhui = toLocalISODate(new Date())
  const dansSept = new Date(); dansSept.setDate(dansSept.getDate() + 7)
  const limite = toLocalISODate(dansSept)
  const parType = {}
  for (const ch of chevaux || []) {
    const ferre = (dernier[`${ch.id}|ferrage`] || '') > (dernier[`${ch.id}|parage`] || '')
    for (const [type, jours] of Object.entries(frequences)) {
      if (jours === null || jours === undefined) continue
      if ((type === 'parage' && ferre) || (type === 'ferrage' && !ferre)) continue
      const der = dernier[`${ch.id}|${type}`]
      if (!der) continue
      const prochain = prochaineDateSoin(der, jours)
      if (prochain && prochain <= limite) (parType[type] ||= []).push(`${ch.nom}${prochain < aujourdhui ? ' (en retard)' : ''}`)
    }
  }
  const lignes = Object.entries(parType).map(([t, noms]) => `${LIBELLES_SOINS[t] || t} : ${noms.join(', ')}`)
  if (lignes.length === 0) return
  await envoyerPushMoniteurs(supabase, {
    title: '🩺 Soins des chevaux cette semaine',
    body: lignes.join(' · '),
    tag: 'soins'
  })
}

function formatDateFr(dateStr) {
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}

exports.handler = async () => {
  const supabase = createClient(
    process.env.VITE_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
  )

  // Chaque étape est indépendante : une erreur dans l'une n'empêche pas les
  // rappels par e-mail aux familles ci-dessous.
  await rappelCongesScolaires(supabase).catch(e => console.error('Rappel congés:', e))
  await notifierPacksEpuises(supabase).catch(e => console.error('Packs épuisés:', e))
  await notifierEvenementsProches(supabase).catch(e => console.error('Événements proches:', e))
  await notifierSoinsChevaux(supabase).catch(e => console.error('Soins chevaux:', e))

  // Fenêtre de 2 à 3 jours avant le début de l'événement. On vérifie les
  // deux jours (plutôt qu'un seul "aujourd'hui + 2") pour rattraper le coup
  // si la fonction n'a pas pu tourner un jour donné — rappel_envoye évite
  // les doublons.
  const dansDeuxJours = new Date(); dansDeuxJours.setDate(dansDeuxJours.getDate() + 2)
  const dansTroisJours = new Date(); dansTroisJours.setDate(dansTroisJours.getDate() + 3)
  const dateMin = toLocalISODate(dansDeuxJours)
  const dateMax = toLocalISODate(dansTroisJours)

  const { data: events, error: eventsError } = await supabase
    .from('events')
    .select('id, title, date_start, date_end')
    .gte('date_start', dateMin)
    .lte('date_start', dateMax)

  if (eventsError) {
    console.error('Erreur lecture events:', eventsError)
    return { statusCode: 500, body: 'Erreur lecture events' }
  }
  if (!events || events.length === 0) {
    return { statusCode: 200, body: 'Aucun stage/événement dans la fenêtre de rappel.' }
  }

  let envoyes = 0
  let echecs = 0

  for (const ev of events) {
    const { data: inscriptions, error: inscrError } = await supabase
      .from('event_inscriptions')
      .select('id, email, child_name, child_nom, rappel_envoye')
      .eq('event_id', ev.id)
      .eq('rappel_envoye', false)

    if (inscrError) {
      console.error('Erreur lecture inscriptions pour', ev.id, inscrError)
      continue
    }

    for (const insc of inscriptions || []) {
      if (!insc.email) continue

      const subject = `Rappel : ${ev.title} approche — Écurie de Groynne`
      const message = `Petit rappel : ${insc.child_name || 'votre enfant'} est inscrit(e) à "${ev.title}", qui commence ${formatDateFr(ev.date_start)}.\n\nÀ bientôt !\nÉcurie de Groynne`

      const ok = await envoyerEmail(insc.email, subject, message)
      if (ok) {
        envoyes++
        await supabase.from('event_inscriptions').update({ rappel_envoye: true }).eq('id', insc.id)
      } else {
        echecs++
      }
    }
  }

  return { statusCode: 200, body: `Rappels envoyés : ${envoyes}, échecs : ${echecs}` }
}
