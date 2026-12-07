const { createClient } = require('@supabase/supabase-js')
const { checkAdminAuth, getValidToken } = require('./lib/google-auth-helpers')

exports.handler = async (event) => {
  const supabase = createClient(
    process.env.VITE_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
  )

  // Sécurité : seule une session admin valide (connectée via /admin) peut
  // déclencher cette fonction — sinon n'importe qui connaissant son URL
  // pourrait écrire dans le Google Agenda de l'écurie et épuiser le quota
  // de l'API Google.
  const auth = await checkAdminAuth(supabase, event)
  if (!auth.ok) return { statusCode: auth.statusCode, body: auth.body }

  const { slot_id, action } = JSON.parse(event.body)

  const token = await getValidToken(supabase)
  if (!token) return { statusCode: 401, body: 'Non connecté à Google' }

  const { data: slot } = await supabase
    .from('slots_with_availability')
    .select('*')
    .eq('id', slot_id)
    .single()

  if (!slot) return { statusCode: 404, body: 'Créneau introuvable' }

  // Suppression : retire l'événement de Google Agenda (le créneau, lui, est
  // supprimé côté site juste après par l'appelant). On appelle cette fonction
  // AVANT de supprimer le créneau en base, sinon on ne pourrait plus retrouver
  // l'id de l'événement Google à effacer.
  if (action === 'delete') {
    if (slot.gcal_event_id) {
      const delRes = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events/${slot.gcal_event_id}`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }
      )
      // 204 = supprimé, 404/410 = déjà absent côté Google : dans les deux cas
      // c'est le résultat voulu, on ne traite pas ça comme une erreur.
      if (!delRes.ok && delRes.status !== 404 && delRes.status !== 410) {
        return { statusCode: 502, body: "Erreur lors de la suppression dans Google Agenda" }
      }
    }
    return { statusCode: 200, body: 'Événement supprimé de Google Agenda' }
  }

  const { data: bookings } = await supabase
    .from('bookings')
    .select('child_name, parent_name')
    .eq('slot_id', slot_id)

  const description = bookings && bookings.length > 0
    ? `${slot.booked_count}/${slot.max_places} inscrits\n\n` +
      bookings.map((b, i) => `${i + 1}. ${b.child_name} (${b.parent_name})`).join('\n')
    : `0/${slot.max_places} inscrits`

  const eventDate = slot.date
  const startDateTime = `${eventDate}T${slot.time_start}`
  const endDateTime = `${eventDate}T${slot.time_end}`

  // Crée ou met à jour l'événement
  if (action === 'create' || !slot.gcal_event_id) {
    const createRes = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          summary: slot.title,
          description,
          start: { dateTime: startDateTime, timeZone: 'Europe/Brussels' },
          end: { dateTime: endDateTime, timeZone: 'Europe/Brussels' }
        })
      }
    )
    const createdEvent = await createRes.json()

    // Sauvegarde l'ID de l'événement Google dans Supabase
    await supabase.from('slots').update({ gcal_event_id: createdEvent.id }).eq('id', slot_id)

  } else {
    // Met à jour l'événement existant
    const eventRes = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${slot.gcal_event_id}`,
      { headers: { Authorization: `Bearer ${token}` } }
    )
    const eventData = await eventRes.json()

    await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${slot.gcal_event_id}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...eventData,
          summary: slot.title,
          description,
          start: { dateTime: startDateTime, timeZone: 'Europe/Brussels' },
          end: { dateTime: endDateTime, timeZone: 'Europe/Brussels' }
        })
      }
    )
  }

  return { statusCode: 200, body: 'Agenda mis à jour' }
}