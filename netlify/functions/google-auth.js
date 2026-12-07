const { createClient } = require('@supabase/supabase-js')
const { checkAdminAuth, creerEtat } = require('./lib/google-auth-helpers')

// Prépare la connexion du compte Google Agenda de l'écurie. Réservé à un
// moniteur connecté : l'espace moniteurs appelle cette fonction avec sa
// session, puis envoie le navigateur vers l'adresse Google renvoyée.
exports.handler = async (event) => {
  const supabase = createClient(
    process.env.VITE_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
  )

  const auth = await checkAdminAuth(supabase, event)
  if (!auth.ok) return { statusCode: auth.statusCode, body: auth.body }

  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: `${process.env.URL}/.netlify/functions/google-callback`,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/calendar.events',
    // "offline" : Google donne aussi un jeton de renouvellement, pour que la
    // synchro continue à marcher après la première heure.
    access_type: 'offline',
    prompt: 'consent',
    state: creerEtat()
  })

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params}` })
  }
}
