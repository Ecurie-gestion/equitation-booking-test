import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { COLORS } from '../lib/theme'
import MesCours from '../components/annee/MesCours'
import CreneauxManager from '../components/annee/CreneauxManager'
import EvenementsManager from '../components/annee/EvenementsManager'
import CavaliersManager from '../components/annee/CavaliersManager'
import ChevauxManager from '../components/annee/ChevauxManager'
import { toLocalISODate } from '../lib/dates'
import NotificationsMoniteur from '../components/admin/NotificationsMoniteur'
import GoogleAgendaReglage from '../components/admin/GoogleAgendaReglage'

// Rappel « encoder les congés scolaires suivants » : affiché quand les congés
// encodés couvrent moins de 4 mois à venir (les cours fixes ne sont créés
// automatiquement qu'en dehors des congés encodés).
const ALERTE_VACANCES_JOURS = 120


const TABS_PRINCIPAUX = [
  { key: 'mes-cours', label: '📅 Mes cours', Component: MesCours },
  { key: 'cavaliers', label: '🧑 Élèves', Component: CavaliersManager },
  { key: 'chevaux', label: '🐴 Chevaux', Component: ChevauxManager },
  { key: 'evenements', label: '📌 Stages & événements', Component: EvenementsManager }
]

const TAB_GESTION = { key: 'gestion', label: '⚙️ Gestion des créneaux', Component: CreneauxManager }

const TABS = [...TABS_PRINCIPAUX, TAB_GESTION]

export default function Admin() {
  const [session, setSession] = useState(undefined) // undefined = pas encore vérifié, null = pas connecté
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState(null)
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('mes-cours')
  // Retour depuis la connexion Google (?google=connected / annule, redirection
  // faite par la fonction google-callback) : on rouvre le menu ⚙️ avec le
  // résultat, puis on nettoie l'adresse.
  const [retourGoogle] = useState(() => new URLSearchParams(window.location.search).get('google'))
  const [parametresOuverts, setParametresOuverts] = useState(() => !!new URLSearchParams(window.location.search).get('google'))
  useEffect(() => {
    if (retourGoogle) window.history.replaceState({}, '', window.location.pathname)
  }, [retourGoogle])
  const [finCongesEncodes, setFinCongesEncodes] = useState(null) // date de fin des derniers congés encodés

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  // Sur la page moniteurs, « Ajouter à l'écran d'accueil » doit créer une
  // icône « Moniteurs EDG » qui s'ouvre directement ici, en plein écran
  // (nécessaire pour les notifications sur iPhone).
  useEffect(() => {
    const lien = document.querySelector('link[rel="manifest"]')
    if (!lien) return
    const avant = lien.getAttribute('href')
    lien.setAttribute('href', '/manifest-moniteurs.webmanifest')
    let meta = document.querySelector('meta[name="apple-mobile-web-app-title"]')
    const titreAvant = meta?.getAttribute('content')
    if (!meta) { meta = document.createElement('meta'); meta.setAttribute('name', 'apple-mobile-web-app-title'); document.head.appendChild(meta) }
    meta.setAttribute('content', 'Moniteurs EDG')
    return () => {
      lien.setAttribute('href', avant)
      if (titreAvant) meta.setAttribute('content', titreAvant); else meta.remove()
    }
  }, [])

  useEffect(() => {
    if (!session) return
    supabase.from('vacances_scolaires').select('date_fin').order('date_fin', { ascending: false }).limit(1)
      .then(({ data }) => setFinCongesEncodes(data?.[0]?.date_fin || ''))
  }, [session, activeTab])

  const limiteAlerte = new Date()
  limiteAlerte.setDate(limiteAlerte.getDate() + ALERTE_VACANCES_JOURS)
  const alerteConges = finCongesEncodes !== null && finCongesEncodes < toLocalISODate(limiteAlerte)

  async function seConnecter() {
    setLoading(true)
    setMessage(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setMessage({ type: 'error', text: "Email ou mot de passe incorrect." })
    setLoading(false)
  }

  async function seDeconnecter() {
    await supabase.auth.signOut()
  }

  // En-tête bleu ; une fois connecté, roue ⚙️ en haut à droite : réglages
  // (notifications sur ce téléphone, déconnexion).
  const header = (
    <header style={{ background: COLORS.navy, padding: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
      <img src="/logo-white.png" alt="Ecurie de Groynne" style={{ height: '60px' }} />
      {session && (
        <button onClick={() => setParametresOuverts(!parametresOuverts)} aria-label="Réglages" title="Réglages"
          style={{ position: 'absolute', right: '0.8rem', top: '50%', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.12)', border: 'none', color: 'white', width: '42px', height: '42px', borderRadius: '50%', cursor: 'pointer', fontSize: '1.25rem', lineHeight: 1 }}>
          ⚙️
        </button>
      )}
      {session && parametresOuverts && (
        <>
          <div onClick={() => setParametresOuverts(false)} style={{ position: 'fixed', inset: 0, zIndex: 20 }} />
          <div style={{ position: 'absolute', right: '0.8rem', top: 'calc(100% - 0.4rem)', zIndex: 21, background: 'white', borderRadius: '14px', boxShadow: '0 10px 30px rgba(26,39,68,0.25)', padding: '1rem', width: 'min(320px, calc(100vw - 1.6rem))', fontFamily: 'system-ui, sans-serif', textAlign: 'left' }}>
            <div style={{ fontSize: '0.78rem', color: '#999', marginBottom: '0.8rem' }}>Connecté : {session.user.email}</div>
            <NotificationsMoniteur />
            <div style={{ borderTop: '1px solid #eee', margin: '0.9rem 0' }} />
            <GoogleAgendaReglage retour={retourGoogle} />
            <button onClick={seDeconnecter}
              style={{ marginTop: '0.9rem', width: '100%', background: 'none', border: '1px solid #ddd', color: '#555', padding: '0.55rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.88rem' }}>
              Se déconnecter
            </button>
          </div>
        </>
      )}
    </header>
  )

  // Vérification de session en cours : on évite d'afficher le formulaire de connexion par erreur
  if (session === undefined) return (
    <div style={{ fontFamily: 'Georgia, serif', background: COLORS.bg, minHeight: '100vh' }}>
      {header}
    </div>
  )

  if (!session) return (
    <div style={{ fontFamily: 'Georgia, serif', background: COLORS.bg, minHeight: '100vh' }}>
      {header}
      <div style={{ maxWidth: '400px', margin: '3rem auto', padding: '1rem' }}>
        <div style={{ background: 'white', borderRadius: '16px', padding: '2rem', boxShadow: '0 4px 20px rgba(26,39,68,0.12)', textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🔒</div>
          <h2 style={{ color: COLORS.navy, marginBottom: '1.5rem', fontSize: '1.3rem' }}>Espace Moniteurs</h2>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && seConnecter()}
            style={{ width: '100%', padding: '0.8rem', borderRadius: '8px', border: '2px solid #ddd', fontSize: '1rem', marginBottom: '0.8rem', boxSizing: 'border-box' }}
          />
          <input
            type="password"
            placeholder="Mot de passe"
            value={password}
            onChange={e => setPassword(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && seConnecter()}
            style={{ width: '100%', padding: '0.8rem', borderRadius: '8px', border: '2px solid #ddd', fontSize: '1rem', marginBottom: '1rem', boxSizing: 'border-box' }}
          />
          <button
            onClick={seConnecter}
            disabled={loading}
            style={{ background: COLORS.navy, color: 'white', border: 'none', padding: '0.8rem 2rem', borderRadius: '8px', cursor: 'pointer', fontSize: '1rem', width: '100%' }}>
            {loading ? 'Connexion...' : 'Connexion'}
          </button>
          {message && <p style={{ color: 'red', marginTop: '1rem' }}>{message.text}</p>}
        </div>
      </div>
    </div>
  )

  const ActiveComponent = TABS.find(t => t.key === activeTab).Component

  return (
    <div style={{ fontFamily: 'Georgia, serif', background: COLORS.bg, minHeight: '100vh' }}>
      {header}

      <main style={{ maxWidth: '960px', margin: '0 auto', padding: '1rem' }}>

        <h1 style={{ color: COLORS.navy, margin: '0 0 0.3rem 0', fontSize: 'clamp(1.1rem, 4vw, 1.6rem)', textAlign: 'center' }}>🧑‍🏫 Espace Moniteurs</h1>

        <div style={{ marginBottom: '1rem' }} />

        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.8rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          {TABS_PRINCIPAUX.map(t => (
            <button key={t.key} onClick={() => setActiveTab(t.key)}
              style={{
                background: activeTab === t.key ? COLORS.navy : 'white',
                color: activeTab === t.key ? 'white' : COLORS.navy,
                border: `1px solid ${COLORS.navy}`,
                padding: '0.7rem 1.1rem',
                borderRadius: '20px',
                cursor: 'pointer',
                fontSize: '0.95rem',
                fontWeight: 'bold'
              }}>
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ textAlign: 'center', marginBottom: '1.8rem' }}>
          <button onClick={() => setActiveTab(TAB_GESTION.key)}
            style={{
              background: 'none',
              color: activeTab === TAB_GESTION.key ? COLORS.navy : '#999',
              border: 'none',
              textDecoration: activeTab === TAB_GESTION.key ? 'none' : 'underline',
              cursor: 'pointer',
              fontSize: '0.82rem',
              fontWeight: activeTab === TAB_GESTION.key ? 'bold' : 'normal'
            }}>
            {TAB_GESTION.label}
          </button>
        </div>

        {alerteConges && (
          <div style={{ background: '#fff4d6', border: '1px solid #f2c14e', borderRadius: '12px', padding: '0.9rem 1rem', marginBottom: '1.2rem', display: 'flex', gap: '0.8rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.92rem', color: '#5c4400' }}>
              📅 {finCongesEncodes
                ? <>Les congés scolaires ne sont encodés que jusqu'au <strong>{new Date(finCongesEncodes + 'T12:00:00').toLocaleDateString('fr-BE', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>.</>
                : <>Aucun congé scolaire n'est encodé.</>}
              {' '}Pense à ajouter les suivants : les cours fixes ne sont créés qu'en dehors des congés encodés.
            </span>
            {activeTab !== TAB_GESTION.key && (
              <button onClick={() => setActiveTab(TAB_GESTION.key)}
                style={{ background: COLORS.navy, color: 'white', border: 'none', padding: '0.5rem 1rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.88rem' }}>
                Encoder les congés
              </button>
            )}
          </div>
        )}

        <ActiveComponent />

      </main>
    </div>
  )
}
