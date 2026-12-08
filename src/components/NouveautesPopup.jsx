import { useState } from 'react'

// Fenêtre « Quoi de neuf ? » affichée UNE fois à l'ouverture de l'appli des
// familles (puis plus jamais sur cet appareil), jusqu'à FIN_AFFICHAGE.
// Pour une prochaine annonce : changer CLE (ex. 'edg-nouveautes-2027-03'),
// la date et la liste NOUVEAUTES.
const CLE = 'edg-nouveautes-2026-12'
const FIN_AFFICHAGE = '2027-02-28'

const NOUVEAUTES = [
  { ico: '🎨', titre: 'Un nouveau look', texte: 'Plus clair et plus simple, mais tout fonctionne comme avant.' },
  { ico: '🔔', titre: 'Des notifications sur votre téléphone', texte: 'Cours annulé ou déplacé, info sur un cours, rappel 2 jours avant un stage ou un concours.' },
  { ico: '📋', titre: '« Mes inscriptions » amélioré', texte: 'Prochaine séance toujours juste, et tout l\'historique : cours, présences, stages, concours.' },
  { ico: '📧', titre: 'Des e-mails de l\'écurie', texte: 'Confirmation à chaque inscription et rappels, envoyés depuis ecuriedegroynne1@gmail.com — pensez à vérifier vos spams.' }
]

function aujourdhui() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function dejaVu() {
  try {
    return localStorage.getItem(CLE) === '1'
  } catch {
    return true // navigateur sans stockage : on n'embête pas à chaque visite
  }
}

export default function NouveautesPopup({ onActiverNotifications }) {
  const [visible, setVisible] = useState(() => aujourdhui() <= FIN_AFFICHAGE && !dejaVu())
  if (!visible) return null

  function fermer() {
    try { localStorage.setItem(CLE, '1') } catch { /* rien */ }
    setVisible(false)
  }

  return (
    <div className="edg-popup-fond" onClick={fermer}>
      <div className="edg-popup" role="dialog" aria-modal="true" aria-labelledby="edg-popup-titre" onClick={e => e.stopPropagation()}>
        <button className="edg-notice-close edg-popup-x" onClick={fermer} aria-label="Fermer">×</button>
        <div className="edg-popup-kicker">✨ Quoi de neuf ?</div>
        <h2 id="edg-popup-titre">L'appli a fait peau neuve !</h2>
        <ul className="edg-popup-liste">
          {NOUVEAUTES.map(n => (
            <li key={n.titre}>
              <span className="edg-popup-ico">{n.ico}</span>
              <span><strong>{n.titre}</strong><br />{n.texte}</span>
            </li>
          ))}
        </ul>
        <div className="edg-popup-actions">
          <button className="edg-btn" onClick={() => { fermer(); onActiverNotifications() }}>🔔 Activer les notifications</button>
          <button className="edg-btn edg-btn-ghost" onClick={fermer}>C'est compris</button>
        </div>
        <p className="edg-popup-aide">Les notifications s'activent dans « Mes inscriptions », une fois par enfant. Sur iPhone, ajoutez d'abord l'appli à l'écran d'accueil (Partager › « Sur l'écran d'accueil »).</p>
      </div>
    </div>
  )
}
