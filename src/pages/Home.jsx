import { useState } from 'react'
import SlotList from '../components/SlotList'
import BookingForm from '../components/BookingForm'
import StageInscriptionForm from '../components/StageInscriptionForm'
import Calendar from '../components/Calendar'
import InscriptionCoursFixe from '../components/InscriptionCoursFixe'
import MyBookings from './MyBookings'
import Demain from './Demain'
import PrivacyPolicy from './PrivacyPolicy'
import FamilyHeader from '../components/FamilyHeader'
import NouveautesPopup from '../components/NouveautesPopup'
import { COLORS } from '../lib/familyTheme'


export default function Home() {
  const [showSlots, setShowSlots] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState(null)
  const [confirmed, setConfirmed] = useState(false)
  const [showMyBookings, setShowMyBookings] = useState(false)
  const [showDemain, setShowDemain] = useState(false)
  const [showInscriptionFixe, setShowInscriptionFixe] = useState(false)
  const [showPrivacy, setShowPrivacy] = useState(false)

  if (showMyBookings) {
    return <MyBookings onBack={() => setShowMyBookings(false)} />
  }

  if (showDemain) {
    return <Demain onBack={() => setShowDemain(false)} />
  }

  if (showPrivacy) {
    return <PrivacyPolicy onBack={() => setShowPrivacy(false)} />
  }

  // Retour à l'écran d'accueil (clic sur le logo)
  function retourAccueil() {
    setShowSlots(false)
    setSelectedSlot(null)
    setConfirmed(false)
  }

  if (showInscriptionFixe) {
    return (
      <div className="edg-family" style={{ background: COLORS.beigeLight, minHeight: '100vh' }}>
        <FamilyHeader onLogoClick={() => setShowInscriptionFixe(false)} />
        <main className="edg-mid" style={{ maxWidth: '700px', margin: '0 auto', padding: '1.5rem 1rem 2rem' }}>
          <InscriptionCoursFixe onBack={() => setShowInscriptionFixe(false)} />
        </main>
      </div>
    )
  }

  return (
    <div className="edg-family" style={{ background: COLORS.beigeLight, minHeight: '100vh' }}>

      <FamilyHeader onLogoClick={retourAccueil}>
        <button className="edg-navbtn" onClick={() => setShowMyBookings(true)}>
          📋 <span className="edg-long">Mes inscriptions</span><span className="edg-short">Inscriptions</span>
        </button>
        <button className="edg-navbtn" onClick={() => setShowDemain(true)}>
          🐴 <span className="edg-long">Aujourd'hui & demain</span><span className="edg-short">Cours du jour</span>
        </button>
      </FamilyHeader>

      <main className="edg-wide" style={{ maxWidth: '900px', margin: '0 auto', padding: '2rem 1rem' }}>

        {confirmed ? (
          <div className="edg-form edg-card" style={{ padding: '3rem 2rem', textAlign: 'center', marginTop: '1rem' }}>
            <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: COLORS.greenLight, color: COLORS.green, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.2rem', margin: '0 auto 1.2rem' }}>✓</div>
            <h2 style={{ margin: '0 0 0.8rem', fontSize: '1.9rem' }}>Inscription confirmée !</h2>
            <p style={{ color: COLORS.textLight, margin: '0 0 2rem', fontSize: '1.05rem', lineHeight: '1.7' }}>
              Merci ! Votre inscription a bien été enregistrée.<br/>À très bientôt à l'Écurie de Groynne ! 🐴
            </p>
            <div style={{ display: 'flex', gap: '0.7rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="edg-btn" onClick={retourAccueil}>
                Retour à l'accueil
              </button>
              <button className="edg-btn edg-btn-ghost" onClick={() => { retourAccueil(); setShowMyBookings(true) }}>
                📋 Voir mes inscriptions
              </button>
            </div>
          </div>

        ) : selectedSlot ? (
          <div className="edg-form">
            <button className="edg-back" onClick={() => setSelectedSlot(null)} style={{ marginBottom: '1rem' }}>
              ← Retour aux dates
            </button>
            {selectedSlot.kind === 'evenement' ? (
              <StageInscriptionForm stage={selectedSlot} onSuccess={() => setConfirmed(true)} onCancel={() => setSelectedSlot(null)} />
            ) : (
              <BookingForm slot={selectedSlot} onSuccess={() => setConfirmed(true)} onCancel={() => setSelectedSlot(null)} />
            )}
          </div>

        ) : showSlots ? (
          <div>
            <button className="edg-back" onClick={() => setShowSlots(false)} style={{ marginBottom: '1rem' }}>
              ← Retour à l'accueil
            </button>
            <h2 style={{ fontSize: '2rem', margin: '0 0 0.3rem' }}>Stages & activités ponctuelles</h2>
            <p style={{ color: COLORS.textLight, margin: '0 0 1.8rem' }}>Choisis une date puis clique sur « M'inscrire ».</p>
            <SlotList onSelectSlot={setSelectedSlot} />
          </div>

        ) : (
          <div>
            <NouveautesPopup onActiverNotifications={() => setShowMyBookings(true)} />

            <div className="edg-welcome">
              <p className="edg-welcome-kicker">🐴 Bienvenue à l'</p>
              <h1 className="edg-home-title">Écurie de Groynne</h1>
              <p className="edg-welcome-sub">Que veux-tu faire aujourd'hui ?</p>
            </div>

            <div className="edg-choices">
              <button className="edg-choice" onClick={() => setShowInscriptionFixe(true)}>
                <span className="edg-choice-icon">📅</span>
                <span className="edg-choice-text">
                  <span className="edg-choice-title">Cours fixe à l'année</span>
                  <span className="edg-choice-desc">Chaque semaine, même jour, même heure</span>
                </span>
                <span className="edg-choice-arrow">→</span>
              </button>
              <button className="edg-choice" onClick={() => setShowSlots(true)}>
                <span className="edg-choice-icon">🏆</span>
                <span className="edg-choice-text">
                  <span className="edg-choice-title">Stages & activités ponctuelles</span>
                  <span className="edg-choice-desc">Stages, concours, leçon à l'unité…</span>
                </span>
                <span className="edg-choice-arrow">→</span>
              </button>
            </div>

            <div className="edg-card" style={{ marginTop: '1.5rem' }}>
              <h2 style={{ fontSize: '1.7rem', margin: '0 0 0.2rem' }}>Agenda de l'écurie</h2>
              <p style={{ color: COLORS.textLight, margin: '0 0 1.2rem', fontSize: '0.95rem' }}>Toutes nos activités en un coup d'œil. Touche un jour pour voir le détail.</p>
              <Calendar onSelectSlot={setSelectedSlot} />
            </div>
          </div>
        )}
      </main>

      <footer className="edg-footer">
        <div className="edg-footer-grid edg-footer-in">
          <div>
            <img src="/logo.png" alt="Écurie de Groynne" style={{ height: '56px', marginBottom: '0.6rem', mixBlendMode: 'multiply' }} />
            <p>Votre écurie de confiance pour des cours d'équitation de qualité.</p>
          </div>
          <div>
            <h3>Contact</h3>
            <p>
              François Jadot<br/>
              Rue de Groynne 28<br/>
              5300 Andenne<br/>
              📞 <a href="tel:+32478605689">0478/60.56.89</a>
            </p>
          </div>
          <div>
            <h3>Le site de l'écurie</h3>
            <p>
              Services, actus, boutique…<br/>
              <a href="https://ecuriedegroynne.netlify.app/">ecuriedegroynne.netlify.app</a>
            </p>
          </div>
        </div>
        <div className="edg-footer-bottom edg-footer-in">
          © 2026 Écurie de Groynne — Tous droits réservés<br/>
          <button onClick={() => setShowPrivacy(true)}>Politique de confidentialité</button>
        </div>
      </footer>

    </div>
  )
}
