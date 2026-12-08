import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { COLORS } from '../../lib/theme'

async function enteteConnexion() {
  const { data: { session } } = await supabase.auth.getSession()
  return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}
}

// Réglage « Google Agenda » (menu ⚙️ de l'espace moniteurs) : une fois le
// compte connecté, chaque créneau créé, modifié ou supprimé est reflété
// automatiquement dans l'agenda Google.
export default function GoogleAgendaReglage({ retour }) {
  const [connecte, setConnecte] = useState(null) // null = vérification en cours
  const [erreur, setErreur] = useState(null)

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/.netlify/functions/google-status', { headers: await enteteConnexion() })
        const data = await res.json()
        setConnecte(!!data.connected)
      } catch {
        setConnecte(false)
      }
    })()
  }, [])

  // Demande l'adresse de connexion Google (réservée aux moniteurs connectés)
  // puis envoie le navigateur chez Google.
  async function connecter() {
    setErreur(null)
    try {
      const res = await fetch('/.netlify/functions/google-auth', { headers: await enteteConnexion() })
      const data = res.ok ? await res.json() : null
      if (!data?.url) throw new Error("pas d'adresse")
      window.location.href = data.url
    } catch {
      setErreur("Impossible de lancer la connexion Google. Reconnecte-toi à l'espace moniteurs et réessaie.")
    }
  }

  const aide = { fontSize: '0.82rem', color: '#666', lineHeight: 1.5, marginTop: '0.4rem' }

  return (
    <div>
      <div style={{ fontWeight: 'bold', color: COLORS.navy, fontSize: '0.92rem', marginBottom: '0.45rem' }}>📅 Google Agenda</div>
      {retour === 'connected' && <div style={{ ...aide, color: '#2f8f5b', marginTop: 0, marginBottom: '0.4rem' }}>✅ Compte Google connecté !</div>}
      {retour === 'annule' && <div style={{ ...aide, color: '#c0392b', marginTop: 0, marginBottom: '0.4rem' }}>Connexion Google annulée.</div>}

      {connecte === null && <div style={aide}>Vérification…</div>}
      {connecte === true && (
        <div style={{ fontSize: '0.85rem', color: '#2f8f5b' }}>
          Connecté ✅ ·{' '}
          <button onClick={connecter} style={{ background: 'none', border: 'none', color: '#888', textDecoration: 'underline', cursor: 'pointer', fontSize: '0.82rem', padding: 0 }}>
            reconnecter / changer de compte
          </button>
        </div>
      )}
      {connecte === false && (
        <>
          <button onClick={connecter}
            style={{ background: COLORS.navy, color: 'white', border: 'none', padding: '0.5rem 0.9rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 'bold' }}>
            Connecter mon agenda Google
          </button>
          <div style={aide}>Les créneaux créés, modifiés ou supprimés seront reflétés automatiquement dans l'agenda.</div>
        </>
      )}
      {erreur && <div style={{ ...aide, color: '#c0392b' }}>{erreur}</div>}
    </div>
  )
}
