import { useState } from 'react'

// Petit message "nouveau look" affiché en haut de l'accueil des familles.
// - On peut le fermer avec la croix : il ne revient plus sur cet appareil.
// - Il disparaît tout seul après la date FIN_AFFICHAGE.
const CLE = 'edg-nouveau-look-vu'
const FIN_AFFICHAGE = '2027-01-31'

function aujourdhui() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function dejaFerme() {
  try {
    return localStorage.getItem(CLE) === '1'
  } catch {
    return false
  }
}

export default function UpdateNotice() {
  const [visible, setVisible] = useState(() => aujourdhui() <= FIN_AFFICHAGE && !dejaFerme())

  if (!visible) return null

  function fermer() {
    try {
      localStorage.setItem(CLE, '1')
    } catch {
      // navigateur sans stockage : le message se fermera juste pour cette visite
    }
    setVisible(false)
  }

  return (
    <div className="edg-notice" role="status">
      <span className="edg-notice-icon">✨</span>
      <p>
        <strong>Nouveau look !</strong> L'appli a fait peau neuve, mais tout fonctionne comme avant.
      </p>
      <button className="edg-notice-close" onClick={fermer} aria-label="Fermer le message">×</button>
    </div>
  )
}
