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


const TABS = [
  { key: 'mes-cours', ico: '📅', label: 'Mes cours', court: 'Cours', Component: MesCours },
  { key: 'cavaliers', ico: '🧑', label: 'Élèves', court: 'Élèves', Component: CavaliersManager },
  { key: 'chevaux', ico: '🐴', label: 'Chevaux', court: 'Chevaux', Component: ChevauxManager },
  { key: 'evenements', ico: '📌', label: 'Stages & événements', court: 'Stages', Component: EvenementsManager },
  { key: 'gestion', ico: '🗓️', label: 'Gestion des créneaux', court: 'Créneaux', Component: CreneauxManager }
]
const TAB_GESTION = TABS[4]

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

  // Bandeau bleu nuit ; une fois connecté, roue ⚙️ en haut à droite :
  // réglages (notifications sur ce téléphone, Google Agenda, déconnexion).
  const header = (
    <header className="adm-top">
      <img src="/logo-white.png" alt="Écurie de Groynne" />
      <div className="adm-top-titre">Espace moniteurs<small>Écurie de Groynne</small></div>
      {session && (
        <button className="adm-gear edg-rond" onClick={() => setParametresOuverts(!parametresOuverts)} aria-label="Réglages" title="Réglages">⚙️</button>
      )}
      {session && parametresOuverts && (
        <>
          <div onClick={() => setParametresOuverts(false)} style={{ position: 'fixed', inset: 0, zIndex: 20 }} />
          <div style={{ position: 'absolute', right: '0.8rem', top: 'calc(100% - 0.4rem)', zIndex: 21, background: 'white', borderRadius: '14px', boxShadow: '0 10px 30px rgba(26,39,68,0.25)', padding: '1rem', width: 'min(320px, calc(100vw - 1.6rem))', textAlign: 'left', color: '#2b3245' }}>
            <div style={{ fontSize: '0.78rem', color: '#999', marginBottom: '0.8rem' }}>Connecté : {session.user.email}</div>
            <NotificationsMoniteur />
            <div style={{ borderTop: '1px solid #eee', margin: '0.9rem 0' }} />
            <GoogleAgendaReglage retour={retourGoogle} />
            <button onClick={seDeconnecter}
              style={{ marginTop: '0.9rem', width: '100%', background: 'none', border: '1px solid #ddd', color: '#555', padding: '0.55rem', cursor: 'pointer', fontSize: '0.88rem' }}>
              Se déconnecter
            </button>
          </div>
        </>
      )}
    </header>
  )

  // Vérification de session en cours : on évite d'afficher le formulaire de connexion par erreur
  if (session === undefined) return (
    <div className="edg-admin">{header}</div>
  )

  if (!session) return (
    <div className="edg-admin">
      {header}
      <div className="adm-login">
        <div className="adm-login-carte">
          <div style={{ fontSize: '2.2rem', marginBottom: '0.3rem' }}>🔒</div>
          <h2 style={{ margin: '0 0 1.4rem' }}>Connexion moniteurs</h2>
          <input type="email" placeholder="E-mail" value={email} autoComplete="username"
            onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && seConnecter()}
            style={{ width: '100%', padding: '0.8rem', fontSize: '1rem', marginBottom: '0.8rem' }} />
          <input type="password" placeholder="Mot de passe" value={password} autoComplete="current-password"
            onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && seConnecter()}
            style={{ width: '100%', padding: '0.8rem', fontSize: '1rem', marginBottom: '1rem' }} />
          <button onClick={seConnecter} disabled={loading}
            style={{ background: COLORS.navy, color: 'white', border: 'none', padding: '0.85rem 2rem', cursor: 'pointer', fontSize: '1rem', width: '100%' }}>
            {loading ? 'Connexion…' : 'Se connecter'}
          </button>
          {message && <p style={{ color: COLORS.red, marginTop: '1rem' }}>{message.text}</p>}
        </div>
      </div>
    </div>
  )

  const ActiveComponent = TABS.find(t => t.key === activeTab).Component

  function changerOnglet(key) {
    setActiveTab(key)
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="edg-admin">
      {header}

      <nav className="adm-tabs">
        {TABS.map(t => (
          <button key={t.key} className={`adm-tab${activeTab === t.key ? ' actif' : ''}`} onClick={() => changerOnglet(t.key)}>
            <span className="ico">{t.ico}</span>
            <span className="adm-tab-long">{t.label}</span>
            <span className="adm-tab-court">{t.court}</span>
          </button>
        ))}
      </nav>

      <main className="adm-main">
        {alerteConges && (
          <div style={{ background: '#fff6dc', border: '1px solid #f2d27e', borderRadius: '14px', padding: '0.9rem 1rem', marginBottom: '1.2rem', display: 'flex', gap: '0.8rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.9rem', color: '#5c4400', flex: '1 1 260px' }}>
              📅 {finCongesEncodes
                ? <>Les congés scolaires ne sont encodés que jusqu'au <strong>{new Date(finCongesEncodes + 'T12:00:00').toLocaleDateString('fr-BE', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>.</>
                : <>Aucun congé scolaire n'est encodé.</>}
              {' '}Pense à ajouter les suivants : les cours fixes ne sont créés qu'en dehors des congés encodés.
            </span>
            {activeTab !== TAB_GESTION.key && (
              <button onClick={() => changerOnglet(TAB_GESTION.key)}
                style={{ background: COLORS.navy, color: 'white', border: 'none', padding: '0.5rem 1rem', cursor: 'pointer', fontSize: '0.88rem' }}>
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
