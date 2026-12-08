import { useState, useEffect } from 'react'
import { COLORS } from '../lib/familyTheme'
import { etatNotifications, activerNotificationsFamille, desactiverNotificationsFamille, elevesSuivisSurCeTelephone } from '../lib/push'

// « Être prévenu sur ce téléphone » (Mes inscriptions), affiché une fois le
// prénom, le nom et l'e-mail / téléphone vérifiés. Lie ce téléphone à
// l'élève : cours annulé ou modifié, info sur un cours, rappel de stage.
export default function NotificationsFamille({ prenom, nom, contact }) {
  const [etat, setEtat] = useState(null)
  const [suivis, setSuivis] = useState([])
  const [occupe, setOccupe] = useState(false)
  const [info, setInfo] = useState(null)
  const [aide, setAide] = useState(false)

  async function rafraichir() {
    const e = await etatNotifications('/').catch(() => 'indisponible')
    setEtat(e)
    if (e === 'actif') setSuivis(await elevesSuivisSurCeTelephone().catch(() => []))
  }
  useEffect(() => { rafraichir() }, [])

  const prenomAffiche = prenom.trim()
  const dejaSuivi = suivis.some(p => p.toLowerCase() === prenomAffiche.toLowerCase())

  async function activer() {
    setOccupe(true); setInfo(null)
    try {
      const r = await activerNotificationsFamille({ prenom, nom, contact })
      if (r.ok) {
        setInfo(`C'est fait ! Ce téléphone sera prévenu pour ${r.prenom}.`)
        await rafraichir()
      } else if (r.raison === 'refuse') {
        setInfo('Les notifications ont été refusées sur ce téléphone.')
        await rafraichir()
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
    await desactiverNotificationsFamille().catch(() => {})
    setSuivis([]); setInfo('Notifications désactivées sur ce téléphone.')
    await rafraichir()
    setOccupe(false)
  }

  if (!etat || etat === 'indisponible') return null

  const carte = { background: 'white', borderRadius: '20px', padding: '1rem 1.2rem', boxShadow: '0 4px 20px rgba(35,35,35,0.06)', marginBottom: '1.2rem', fontSize: '0.92rem', color: COLORS.text, lineHeight: 1.5 }
  const bouton = { background: COLORS.sky, color: 'white', border: 'none', padding: '0.6rem 1.2rem', borderRadius: '50px', cursor: 'pointer', fontSize: '0.92rem', fontWeight: 'bold' }
  const lien = { background: 'none', border: 'none', color: COLORS.textLight, textDecoration: 'underline', cursor: 'pointer', fontSize: '0.82rem', padding: 0 }

  return (
    <div style={carte}>
      <div style={{ fontWeight: 'bold', marginBottom: '0.3rem' }}>🔔 Être prévenu sur ce téléphone</div>
      <div style={{ color: COLORS.textLight, marginBottom: '0.8rem' }}>
        Cours annulé ou déplacé, info sur un cours, rappel avant un stage ou un concours.
      </div>

      {etat === 'actif' && dejaSuivi ? (
        <div>
          ✅ Ce téléphone est prévenu pour <strong>{suivis.join(', ')}</strong>.{' '}
          <button onClick={desactiver} disabled={occupe} style={lien}>Arrêter les notifications</button>
        </div>
      ) : etat === 'actif' || etat === 'inactif' ? (
        <div>
          <button onClick={activer} disabled={occupe} style={bouton}>
            {occupe ? '⏳ Activation…' : `🔔 Être prévenu pour ${prenomAffiche}`}
          </button>
          {etat === 'actif' && suivis.length > 0 && (
            <div style={{ color: COLORS.textLight, fontSize: '0.85rem', marginTop: '0.5rem' }}>
              Déjà prévenu pour : {suivis.join(', ')}.{' '}
              <button onClick={desactiver} disabled={occupe} style={lien}>Tout arrêter</button>
            </div>
          )}
        </div>
      ) : etat === 'installer-iphone' ? (
        <div>
          <button onClick={() => setAide(!aide)} style={bouton}>🔔 Activer sur iPhone</button>
          {aide && (
            <ol style={{ margin: '0.7rem 0 0', paddingLeft: '1.2rem' }}>
              <li>dans Safari, touche le bouton <strong>Partager</strong> (carré avec une flèche) ;</li>
              <li>choisis <strong>« Sur l'écran d'accueil »</strong>, puis <strong>Ajouter</strong> ;</li>
              <li>ouvre l'appli depuis la nouvelle icône, va dans <strong>Mes inscriptions</strong> et recommence.</li>
            </ol>
          )}
        </div>
      ) : etat === 'bloque' ? (
        <div style={{ color: COLORS.textLight }}>
          Les notifications sont bloquées pour ce site sur ce téléphone : autorise-les dans les réglages du navigateur, puis recharge la page.
        </div>
      ) : null}

      {info && <div style={{ color: COLORS.textLight, fontSize: '0.85rem', marginTop: '0.6rem' }}>{info}</div>}
    </div>
  )
}
