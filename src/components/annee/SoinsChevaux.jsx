import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { COLORS, SOIN_TYPES } from '../../lib/theme'
import { toLocalISODate } from '../../lib/dates'
import { FREQUENCES_DEFAUT, calculerEcheances } from '../../lib/soins'

const libelle = type => SOIN_TYPES.find(t => t.value === type)?.label || type
const dateFr = d => new Date(d + 'T12:00:00').toLocaleDateString('fr-BE', { day: 'numeric', month: 'short' })
const carte = { background: 'white', borderRadius: '14px', padding: '1rem 1.1rem', boxShadow: '0 2px 10px rgba(31,42,68,0.06)', marginBottom: '1.2rem' }
const bouton = (bg, fg = 'white') => ({ background: bg, color: fg, border: 'none', padding: '0.5rem 0.9rem', cursor: 'pointer', fontSize: '0.86rem' })

// Bloc « Soins » de l'onglet Chevaux : ce qui est en retard / à faire dans
// les 2 semaines, et « Noter un soin » pour plusieurs chevaux d'un coup.
// Les rappels se basent sur une fréquence par type (modifiable).
export default function SoinsChevaux({ chevaux, onChange }) {
  const [soins, setSoins] = useState([])
  const [frequences, setFrequences] = useState(FREQUENCES_DEFAUT)
  const [formulaire, setFormulaire] = useState(null) // { type, date, note, ids:Set }
  const [message, setMessage] = useState(null)
  const [reglages, setReglages] = useState(false)
  const [enCours, setEnCours] = useState(false)

  const actifs = chevaux.filter(c => c.actif !== false)

  useEffect(() => { charger() }, [])

  async function charger() {
    const [{ data: s }, { data: f, error: errF }] = await Promise.all([
      supabase.from('soins_chevaux').select('cheval_id, type, date'),
      supabase.from('soins_frequences').select('type, jours')
    ])
    setSoins(s || [])
    if (!errF && f && f.length) {
      const freq = { ...FREQUENCES_DEFAUT }
      for (const r of f) freq[r.type] = r.jours
      setFrequences(freq)
    }
  }

  const echeances = calculerEcheances(actifs, soins, frequences)
  const aFaire = echeances.filter(e => e.etat === 'retard' || e.etat === 'bientot')
    .sort((a, b) => a.prochain.localeCompare(b.prochain))
  const jamais = echeances.filter(e => e.etat === 'jamais')

  // Regroupe par type : « Vermifuge : Caramel, Tornade (en retard) »
  const parType = {}
  for (const e of aFaire) (parType[e.type] ||= []).push(e)

  function ouvrir(type = 'vermifuge', ids = []) {
    setMessage(null)
    setFormulaire({ type, date: toLocalISODate(new Date()), note: '', ids: new Set(ids) })
  }

  function basculer(id) {
    const ids = new Set(formulaire.ids)
    ids.has(id) ? ids.delete(id) : ids.add(id)
    setFormulaire({ ...formulaire, ids })
  }

  async function enregistrer() {
    if (formulaire.ids.size === 0) { setMessage({ type: 'error', text: 'Coche au moins un cheval.' }); return }
    if (!formulaire.date) { setMessage({ type: 'error', text: 'Indique la date du soin.' }); return }
    setEnCours(true)
    const lignes = [...formulaire.ids].map(cheval_id => ({ cheval_id, type: formulaire.type, date: formulaire.date, note: formulaire.note.trim() || null }))
    const { error } = await supabase.from('soins_chevaux').insert(lignes)
    setEnCours(false)
    if (error) { setMessage({ type: 'error', text: "Erreur lors de l'enregistrement." }); return }
    setMessage({ type: 'success', text: `${libelle(formulaire.type)} noté pour ${lignes.length} cheval${lignes.length > 1 ? 'x' : ''}.` })
    setFormulaire(null)
    charger()
    onChange?.()
  }

  // jours : nombre (≥ 1), 0 = à chaque changement de saison, null = pas de rappel
  async function changerFrequence(type, jours) {
    setFrequences({ ...frequences, [type]: jours })
    const { error } = await supabase.from('soins_frequences').upsert({ type, jours }, { onConflict: 'type' })
    if (error) setMessage({ type: 'error', text: "La fréquence n'a pas pu être enregistrée." })
  }

  return (
    <div style={carte}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0 }}>🩺 Soins</h3>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button onClick={() => setReglages(!reglages)} style={bouton('#eef1f5', '#444')} title="Fréquence des rappels">⚙️ Fréquences</button>
          <button onClick={() => ouvrir()} style={bouton(COLORS.sky)}>➕ Noter un soin</button>
        </div>
      </div>
      <p style={{ color: '#7a8194', fontSize: '0.84rem', margin: '0.35rem 0 0.8rem' }}>
        Note ici les vermifuges, maréchal, parages, vaccins et dentiste — pour un ou plusieurs chevaux à la fois.
        L'appli calcule la prochaine fois et prévient les moniteurs chaque lundi.
      </p>

      {message && (
        <div style={{ background: message.type === 'success' ? '#e3f3ea' : '#fbe4e4', color: message.type === 'success' ? '#1d6b40' : '#8a2323', padding: '0.55rem 0.9rem', borderRadius: '10px', marginBottom: '0.8rem', fontSize: '0.88rem' }}>
          {message.text}
        </div>
      )}

      {reglages && (
        <div style={{ background: '#f6f8fb', borderRadius: '10px', padding: '0.8rem', marginBottom: '0.9rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#555', marginBottom: '0.6rem' }}>Rappel tous les… (vide = pas de rappel)</div>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            {SOIN_TYPES.filter(t => t.value !== 'autre').map(t => {
              const j = frequences[t.value]
              const saison = j === 0
              return (
                <div key={t.value} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.86rem' }}>
                  <span style={{ flex: '1 1 150px', fontWeight: 700, color: COLORS.navy }}>{t.label}</span>
                  {!saison && (
                    <>
                      <input type="number" min="1" value={j ?? ''} onChange={e => changerFrequence(t.value, e.target.value === '' ? null : Math.max(1, parseInt(e.target.value, 10) || 1))}
                        style={{ width: '5rem', padding: '0.3rem 0.4rem', minHeight: 0 }} />
                      <span style={{ color: '#888' }}>jours{j ? ` (≈ ${j % 7 === 0 && j < 120 ? `${j / 7} sem.` : `${Math.round(j / 30.4)} mois`})` : ''}</span>
                    </>
                  )}
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: '#555' }}>
                    <input type="checkbox" checked={saison} onChange={e => changerFrequence(t.value, e.target.checked ? 0 : (FREQUENCES_DEFAUT[t.value] || 90))} />
                    à chaque changement de saison
                  </label>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {formulaire && (
        <div style={{ border: `2px solid ${COLORS.sky}`, borderRadius: '12px', padding: '0.9rem', marginBottom: '0.9rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.5rem', marginBottom: '0.6rem' }}>
            <select value={formulaire.type} onChange={e => setFormulaire({ ...formulaire, type: e.target.value })} style={{ padding: '0.5rem' }}>
              {SOIN_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <input type="date" value={formulaire.date} onChange={e => setFormulaire({ ...formulaire, date: e.target.value })} style={{ padding: '0.5rem' }} />
          </div>
          <input placeholder="Note (produit, remarque…) — optionnel" value={formulaire.note} onChange={e => setFormulaire({ ...formulaire, note: e.target.value })}
            style={{ width: '100%', padding: '0.5rem', marginBottom: '0.7rem' }} />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
            <strong style={{ fontSize: '0.88rem', color: COLORS.navy }}>Chevaux ({formulaire.ids.size})</strong>
            <span style={{ display: 'flex', gap: '0.6rem' }}>
              <button onClick={() => setFormulaire({ ...formulaire, ids: new Set(actifs.map(c => c.id)) })} style={{ background: 'none', border: 'none', color: COLORS.sky, cursor: 'pointer', fontSize: '0.84rem', padding: 0 }}>Tous</button>
              <button onClick={() => setFormulaire({ ...formulaire, ids: new Set() })} style={{ background: 'none', border: 'none', color: '#888', cursor: 'pointer', fontSize: '0.84rem', padding: 0 }}>Aucun</button>
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '0.35rem', marginBottom: '0.8rem' }}>
            {actifs.map(ch => {
              const coche = formulaire.ids.has(ch.id)
              return (
                <button key={ch.id} onClick={() => basculer(ch.id)}
                  style={{ background: coche ? COLORS.skyLight : 'white', border: `1.5px solid ${coche ? COLORS.sky : '#dfe3ea'}`, color: COLORS.navy, padding: '0.45rem 0.5rem', cursor: 'pointer', fontSize: '0.86rem', textAlign: 'left', fontWeight: coche ? 800 : 500 }}>
                  {coche ? '☑️' : '⬜'} {ch.nom}
                </button>
              )
            })}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button onClick={enregistrer} disabled={enCours} style={bouton(COLORS.navy)}>{enCours ? 'Enregistrement…' : 'Enregistrer'}</button>
            <button onClick={() => setFormulaire(null)} style={bouton('#e6e9ef', '#444')}>Annuler</button>
          </div>
        </div>
      )}

      {Object.keys(parType).length === 0 ? (
        <div style={{ color: '#2f8f5b', fontSize: '0.9rem' }}>✅ Rien à prévoir dans les 2 prochaines semaines.</div>
      ) : (
        Object.entries(parType).map(([type, liste]) => (
          <div key={type} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', borderTop: '1px solid #eef0f4', padding: '0.6rem 0' }}>
            <strong style={{ color: COLORS.navy, minWidth: '8rem', fontSize: '0.9rem' }}>{libelle(type)}</strong>
            <span style={{ flex: '1 1 200px', display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
              {liste.map(e => (
                <span key={e.cheval.id} style={{ background: e.etat === 'retard' ? '#fbe4e4' : '#fff3d6', color: e.etat === 'retard' ? '#8a2323' : '#7a5200', padding: '0.15rem 0.55rem', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 700 }}>
                  {e.cheval.nom} · {e.etat === 'retard' ? `en retard (${dateFr(e.prochain)})` : dateFr(e.prochain)}
                </span>
              ))}
            </span>
            <button onClick={() => ouvrir(type, liste.map(e => e.cheval.id))} style={{ ...bouton('white', COLORS.sky), border: `1px solid ${COLORS.sky}`, padding: '0.3rem 0.7rem', fontSize: '0.8rem' }}>
              ✓ C'est fait
            </button>
          </div>
        ))
      )}

      {jamais.length > 0 && (
        <details style={{ marginTop: '0.6rem' }}>
          <summary style={{ cursor: 'pointer', color: '#888', fontSize: '0.84rem' }}>Jamais noté ({jamais.length}) — à noter une première fois pour activer le rappel</summary>
          <div style={{ marginTop: '0.5rem' }}>
            {Object.entries(jamais.reduce((acc, e) => ((acc[e.type] ||= []).push(e.cheval), acc), {})).map(([type, chs]) => (
              <div key={type} style={{ fontSize: '0.84rem', color: '#666', padding: '0.25rem 0' }}>
                <strong>{libelle(type)}</strong> : {chs.map(c => c.nom).join(', ')}{' '}
                <button onClick={() => ouvrir(type, chs.map(c => c.id))} style={{ background: 'none', border: 'none', color: COLORS.sky, cursor: 'pointer', fontSize: '0.82rem', padding: 0, textDecoration: 'underline' }}>noter</button>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
