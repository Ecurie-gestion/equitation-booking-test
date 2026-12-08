import { supabase } from './supabase'

// Appelle une fonction Netlify réservée aux moniteurs (Google Agenda,
// notifications…) avec la connexion du moniteur. Ne lance jamais d'erreur :
// renvoie la réponse, ou null si l'appel n'a pas pu se faire.
export async function appelerFonction(nom, corps = null) {
  try {
    const { data: { session } } = await supabase.auth.getSession()
    return await fetch(`/.netlify/functions/${nom}`, {
      method: corps ? 'POST' : 'GET',
      headers: {
        ...(corps ? { 'Content-Type': 'application/json' } : {}),
        ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {})
      },
      ...(corps ? { body: JSON.stringify(corps) } : {})
    })
  } catch {
    return null
  }
}

// Variante qui répond simplement « ça a marché ? » (true / false).
export async function appelerFonctionOk(nom, corps) {
  const res = await appelerFonction(nom, corps)
  return !!res?.ok
}
