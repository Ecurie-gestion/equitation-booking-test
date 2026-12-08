import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { COLORS, NIVEAUX, JOURS_SEMAINE } from '../../lib/theme'
import { exporterElevesCSV } from '../../lib/export'
import { triParPrenom, compactName } from '../../lib/cavaliers'
import EleveFiche, { FormulaireEleve, Initiales } from './EleveFiche'

// Liste des élèves en cartes (recherche + filtre par niveau), comme pour les
// chevaux. Un clic sur une carte ouvre la fiche complète de l'élève.
export default function CavaliersManager() {
  const [cavaliers, setCavaliers] = useState([])
  const [abosParEleve, setAbosParEleve] = useState({})
  const [chargement, setChargement] = useState(true)
  const [showInactifs, setShowInactifs] = useState(false)
  const [recherche, setRecherche] = useState('')
  const [niveau, setNiveau] = useState('')
  const [ajout, setAjout] = useState(false)
  const [eleveOuvert, setEleveOuvert] = useState(null)
  const [message, setMessage] = useState(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => { fetchCavaliers() }, [showInactifs])

  async function fetchCavaliers() {
    let query = supabase.from('cavaliers').select('*')
    if (!showInactifs) query = query.eq('actif', true)
    const [{ data }, { data: abos }] = await Promise.all([
      query,
      supabase.from('abonnements')
        .select('cavalier_id, type, lecons_restantes, lecons_totales, creneaux_fixes(jour_semaine, heure_debut, niveaux)')
        .eq('actif', true)
    ])
    const parEleve = {}
    for (const a of abos || []) (parEleve[a.cavalier_id] ||= []).push(a)
    setAbosParEleve(parEleve)
    setCavaliers(triParPrenom(data))
    setChargement(false)
  }

  async function exporter() {
    setExporting(true)
    try {
      await exporterElevesCSV(cavaliers)
    } catch {
      setMessage({ type: 'error', text: "Erreur lors de l'export." })
    }
    setExporting(false)
  }

  // Recherche tolérante : accents, majuscules, prénom ou nom, parent.
  const motCle = compactName(recherche)
  const visibles = cavaliers.filter(c =>
    (!niveau || (niveau === '-' ? !c.niveau : c.niveau === niveau)) &&
    (!motCle || [c.prenom, c.nom, `${c.prenom}${c.nom}`, `${c.nom}${c.prenom}`, c.parent_nom].some(t => compactName(t).includes(motCle)))
  )
  const niveauxPresents = NIVEAUX.filter(n => cavaliers.some(c => c.niveau === n))

  if (eleveOuvert) {
    return <EleveFiche cavalier={eleveOuvert} onBack={() => setEleveOuvert(null)} onChange={fetchCavaliers} />
  }

  function resume(c) {
    const abos = abosParEleve[c.id] || []
    return abos.map(a => {
      if (a.type === 'dix_lecons') return `🎟️ ${a.lecons_restantes}/${a.lecons_totales} leçons`
      if (a.creneaux_fixes) return `📅 ${JOURS_SEMAINE[a.creneaux_fixes.jour_semaine].slice(0, 3)}. ${a.creneaux_fixes.heure_debut?.slice(0, 5)}`
      return null
    }).filter(Boolean).filter((t, i, arr) => arr.indexOf(t) === i)
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <h2 style={{ margin: 0 }}>🧑 Élèves <span style={{ color: '#8a91a3', fontWeight: 600, fontSize: '0.95rem' }}>({cavaliers.length})</span></h2>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={exporter} disabled={exporting || cavaliers.length === 0} title="Export détaillé : un élève par cours fixe / créneau libre / stage suivi"
            style={{ background: 'white', color: COLORS.navy, border: '1px solid #dfe3ea', padding: '0.55rem 0.9rem', cursor: 'pointer', fontSize: '0.88rem' }}>
            {exporting ? 'Export…' : '📥 Export'}
          </button>
          <button onClick={() => setAjout(true)}
            style={{ background: COLORS.sky, color: 'white', border: 'none', padding: '0.55rem 1rem', cursor: 'pointer', fontSize: '0.88rem' }}>
            ➕ Ajouter un élève
          </button>
        </div>
      </div>

      {message && (
        <div style={{ background: message.type === 'success' ? '#e3f3ea' : '#fbe4e4', color: message.type === 'success' ? '#1d6b40' : '#8a2323', padding: '0.6rem 1rem', borderRadius: '10px', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.9rem' }}>{message.text}</span>
          <button onClick={() => setMessage(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}>✕</button>
        </div>
      )}

      {ajout && (
        <FormulaireEleve
          onEnregistre={c => { setAjout(false); fetchCavaliers(); if (c) setEleveOuvert(c) }}
          onAnnule={() => setAjout(false)}
        />
      )}

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1rem' }}>
        <input type="search" placeholder="🔎 Rechercher un élève ou un parent…" value={recherche} onChange={e => setRecherche(e.target.value)}
          style={{ flex: '1 1 240px', padding: '0.6rem 0.8rem', fontSize: '0.95rem' }} />
        <select value={niveau} onChange={e => setNiveau(e.target.value)} style={{ flex: '0 1 200px', padding: '0.6rem', fontSize: '0.9rem' }}>
          <option value="">Tous les niveaux</option>
          {niveauxPresents.map(n => <option key={n} value={n}>{n}</option>)}
          <option value="-">Sans niveau</option>
        </select>
        <label style={{ fontSize: '0.85rem', color: '#666', display: 'flex', alignItems: 'center', gap: '0.35rem', whiteSpace: 'nowrap' }}>
          <input type="checkbox" checked={showInactifs} onChange={e => setShowInactifs(e.target.checked)} />
          Élèves en pause
        </label>
      </div>

      {!chargement && visibles.length === 0 && (
        <p style={{ color: '#888' }}>{cavaliers.length === 0 ? 'Aucun élève enregistré.' : 'Aucun élève ne correspond à la recherche.'}</p>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '0.6rem' }}>
        {visibles.map(c => {
          const infos = resume(c)
          return (
            <button key={c.id} onClick={() => setEleveOuvert(c)}
              style={{ background: 'white', border: 'none', textAlign: 'left', padding: '0.75rem 0.8rem', boxShadow: '0 2px 8px rgba(31,42,68,0.06)', opacity: c.actif ? 1 : 0.55, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.75rem', fontWeight: 400, color: 'inherit' }}>
              <Initiales cavalier={c} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ color: COLORS.navy, fontWeight: 800, fontSize: '0.98rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {c.prenom} {c.nom !== 'À compléter' ? c.nom : ''}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#7a8194', marginTop: '0.15rem', lineHeight: 1.35 }}>
                  {[c.niveau, ...infos].filter(Boolean).join(' · ') || (c.actif ? 'Pas d\'abonnement en cours' : '⏸️ En pause')}
                </div>
              </div>
              <span style={{ color: '#c4c9d4', fontSize: '1.1rem' }}>›</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
