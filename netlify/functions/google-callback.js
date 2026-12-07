const { createClient } = require('@supabase/supabase-js')
const { etatValide } = require('./lib/google-auth-helpers')

// Retour de Google après la connexion du compte Agenda. On n'accepte la
// réponse que si elle porte le jeton signé créé par google-auth pour un
// moniteur connecté (voir lib/google-auth-helpers.js).
exports.handler = async (event) => {
  const { code, state, error } = event.queryStringParameters || {}

  if (error) {
    return { statusCode: 302, headers: { Location: '/admin?google=annule' } }
  }
  if (!etatValide(state)) {
    return { statusCode: 403, body: "Lien de connexion invalide ou expiré. Recommencez depuis l'espace moniteurs." }
  }
  if (!code) {
    return { statusCode: 400, body: 'Code manquant' }
  }

  // Échange le code contre les jetons Google
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${process.env.URL}/.netlify/functions/google-callback`,
      grant_type: 'authorization_code'
    })
  })

  const tokens = await tokenRes.json()

  if (!tokens.access_token) {
    return { statusCode: 400, body: 'Erreur lors de la connexion à Google.' }
  }

  const supabase = createClient(
    process.env.VITE_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
  )

  const ligne = {
    id: 'moniteur',
    access_token: tokens.access_token,
    expires_at: Date.now() + tokens.expires_in * 1000
  }
  // Google ne renvoie pas toujours de jeton de renouvellement : dans ce cas
  // on garde celui déjà enregistré au lieu de l'effacer.
  if (tokens.refresh_token) ligne.refresh_token = tokens.refresh_token

  const { error: saveError } = await supabase.from('google_tokens').upsert(ligne)
  if (saveError) console.error('Erreur enregistrement jeton Google:', saveError.message)

  return {
    statusCode: 302,
    headers: { Location: '/admin?google=connected' }
  }
}
