const { createClient } = require('@supabase/supabase-js')
const { checkAdminAuth } = require('./lib/google-auth-helpers')
const { envoyerPushMoniteurs, envoyerPushFamilles, elevesDuCours } = require('./lib/push')

// Appelée depuis l'espace moniteurs quand un cours est modifié, annulé ou
// reçoit une note : prévient tous les moniteurs et, si un cours est indiqué,
// les familles des élèves de ce cours (celles qui ont activé les
// notifications). Réservée aux moniteurs connectés.
//
// Corps : { titre, texte, titreFamilles?, texteFamilles?,
//           cours?: { slotId } | { seanceId }, test? }
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Méthode non autorisée' }

  const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)
  const auth = await checkAdminAuth(supabase, event)
  if (!auth.ok) return { statusCode: auth.statusCode, body: auth.body }

  let c = {}
  try { c = JSON.parse(event.body || '{}') } catch { return { statusCode: 400, body: 'Requête invalide' } }
  const court = (t, n) => String(t || '').slice(0, n)
  const titre = court(c.titre, 120)
  if (!titre) return { statusCode: 400, body: 'Titre manquant' }

  const moniteurs = await envoyerPushMoniteurs(supabase, { title: titre, body: court(c.texte, 400) })

  let familles = 0
  if (!c.test && c.cours && (c.titreFamilles || c.texteFamilles)) {
    const cours = c.cours.slotId ? { slotId: String(c.cours.slotId) } : c.cours.seanceId ? { seanceId: String(c.cours.seanceId) } : null
    const eleves = await elevesDuCours(supabase, cours)
    familles = await envoyerPushFamilles(supabase, eleves, {
      title: court(c.titreFamilles || titre, 120),
      body: court(c.texteFamilles || c.texte, 400)
    })
  }

  return { statusCode: 200, body: JSON.stringify({ moniteurs, familles }) }
}
