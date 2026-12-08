import { useState, useEffect } from 'react'
import { COLORS } from '../../lib/theme'
import { etatNotifications, activerNotificationsMoniteur, desactiverNotificationsMoniteur, notifier } from '../../lib/push'

// Réglage « Notifications sur ce téléphone » (menu ⚙️ de l'espace
// moniteurs), avec les explications utiles selon le téléphone (iPhone :
// appli à ajouter d'abord à l'écran d'accueil).
export default function NotificationsMoniteur() {
  const [etat, setEtat] = useState(null)
  const [occupe, setOccupe] = useState(false)
  const [info, setInfo] = useState(null)

  useEffect(() => { etatNotifications('/admin').then(setEtat).catch(() => setEtat('indisponible')) }, [])

  async function activer() {
    setOccupe(true); setInfo(null)
    try {
      const r = await activerNotificationsMoniteur()
      if (r.ok) {
        setEtat('actif')
        const envoye = await notifier({ titre: '🔔 Notifications activées', texte: "Tu recevras ici les rappels et infos de l'écurie.", test: true })
        setInfo(envoye ? 'C\'est activé ! Une notification de test vient d\'être envoyée.' : 'C\'est activé sur ce téléphone.')
      } else if (r.raison === 'refuse') {
        setEtat(await etatNotifications('/admin'))
        setInfo('Les notifications ont été refusées sur ce téléphone.')
      } else {
        setInfo("L'activation n'a pas pu être enregistrée. Réessaie dans un instant.")
      }
    } catch {
      setInfo("L'activation n'a pas fonctionné sur ce téléphone.")
    }
    setOccupe(false)
  }

  async function desactiver() {
    setOccupe(true)
    await desactiverNotificationsMoniteur().catch(() => {})
    setEtat('inactif'); setInfo('Notifications désactivées sur ce téléphone.')
    setOccupe(false)
  }

  if (!etat) return null

  const bouton = { background: COLORS.navy, color: 'white', border: 'none', padding: '0.5rem 0.9rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 'bold' }
  const lien = { background: 'none', border: 'none', color: '#888', textDecoration: 'underline', cursor: 'pointer', fontSize: '0.82rem', padding: 0 }
  const aide = { fontSize: '0.82rem', color: '#555', lineHeight: 1.5, marginTop: '0.5rem' }

  return (
    <div>
      <div style={{ fontWeight: 'bold', color: COLORS.navy, fontSize: '0.92rem', marginBottom: '0.45rem' }}>🔔 Notifications sur ce téléphone</div>

      {etat === 'actif' && (
        <div style={{ fontSize: '0.85rem', color: '#2f8f5b' }}>
          Activées ✅ · <button onClick={desactiver} disabled={occupe} style={lien}>désactiver</button>
        </div>
      )}
      {etat === 'inactif' && (
        <button onClick={activer} disabled={occupe} style={bouton}>{occupe ? '⏳ Activation…' : 'Activer'}</button>
      )}
      {etat === 'installer-iphone' && (
        <div style={aide}>
          Sur iPhone, il faut d'abord installer l'appli :
          <ol style={{ margin: '0.3rem 0 0', paddingLeft: '1.1rem' }}>
            <li>dans Safari, touche <strong>Partager</strong> (carré avec une flèche) ;</li>
            <li>choisis <strong>« Sur l'écran d'accueil »</strong>, puis <strong>Ajouter</strong> ;</li>
            <li>ouvre l'icône <strong>« Moniteurs EDG »</strong> et reviens ici (⚙️).</li>
          </ol>
        </div>
      )}
      {etat === 'bloque' && (
        <div style={aide}>Bloquées pour ce site : autorise-les dans les réglages du navigateur, puis recharge la page.</div>
      )}
      {etat === 'indisponible' && (
        <div style={aide}>Ce navigateur ne permet pas les notifications (Android : Chrome ; iPhone : Safari, iOS 16.4 ou plus).</div>
      )}
      {info && <div style={{ ...aide, color: '#666' }}>{info}</div>}
    </div>
  )
}
