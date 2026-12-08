import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { COLORS, NIVEAUX, TYPES_ABONNEMENT, JOURS_SEMAINE } from '../../lib/theme'
import { toLocalISODate } from '../../lib/dates'
import { ficheRessemblante } from '../../lib/cavaliers'

export const FICHE_VIDE = { prenom: '', nom: '', parent_nom: '', email: '', telephone: '', niveau: '' }

// Pastille ronde avec les initiales de l'élève (couleur stable par élève).
const TEINTES = ['#2f6fd1', '#2f8f5b', '#c8643b', '#8a56c2', '#d1406b', '#1f8a99', '#b8862b']
export function Initiales({ cavalier, taille = 44 }) {
  const lettres = `${(cavalier.prenom || '?')[0] || ''}${(cavalier.nom || '')[0] || ''}`.toUpperCase()
  const n = [...(cavalier.id || cavalier.prenom || '')].reduce((s, c) => s + c.charCodeAt(0), 0)
  return (
    <div style={{ width: taille, height: taille, borderRadius: '50%', background: TEINTES[n % TEINTES.length], color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: taille * 0.38, flexShrink: 0, letterSpacing: '0.5px' }}>
      {lettres}
    </div>
  )
}

const carte = { background: 'white', borderRadius: '14px', padding: '1rem 1.1rem', boxShadow: '0 2px 10px rgba(31,42,68,0.06)', marginBottom: '1rem' }
const titreSection = { color: COLORS.navy, margin: '0 0 0.7rem 0', fontSize: '0.98rem' }
const champ = { padding: '0.55rem 0.7rem', fontSize: '0.92rem', width: '100%' }

// Formulaire prénom / nom / parent / contact / niveau (ajout ou modification).
// Prévient avant de créer un doublon (nom inversé, tiret, même contact…).
export function FormulaireEleve({ cavalierId = null, initial = FICHE_VIDE, onEnregistre, onAnnule }) {
  const [form, setForm] = useState(initial)
  const [erreur, setErreur] = useState(null)
  const [enCours, setEnCours] = useState(false)

  async function enregistrer() {
    if (!form.prenom.trim() || !form.nom.trim()) { setErreur('Le prénom et le nom sont obligatoires.'); return }
    setEnCours(true); setErreur(null)
    const { data: toutes } = await supabase.from('cavaliers').select('id, prenom, nom, email, telephone, actif')
    const autre = ficheRessemblante((toutes || []).filter(c => c.id !== cavalierId), form)
    if (autre && !confirm(`Une fiche existe déjà pour ${autre.prenom} ${autre.nom}${autre.actif === false ? ' (en pause)' : ''}.\n\nC'est sans doute le même élève : mieux vaut modifier cette fiche-là.\n\nCréer quand même une fiche séparée ?`)) {
      setEnCours(false); return
    }
    const { data, error } = cavalierId
      ? await supabase.from('cavaliers').update(form).eq('id', cavalierId).select().single()
      : await supabase.from('cavaliers').insert(form).select().single()
    setEnCours(false)
    if (error) { setErreur("Erreur lors de l'enregistrement."); return }
    onEnregistre(data)
  }

  return (
    <div style={{ ...carte, border: `2px solid ${COLORS.sky}` }}>
      <h4 style={{ ...titreSection }}>{cavalierId ? '✏️ Modifier la fiche' : '➕ Nouvel élève'}</h4>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.6rem', marginBottom: '0.9rem' }}>
        <input placeholder="Prénom *" value={form.prenom} onChange={e => setForm({ ...form, prenom: e.target.value })} style={champ} />
        <input placeholder="Nom *" value={form.nom} onChange={e => setForm({ ...form, nom: e.target.value })} style={champ} />
        <input placeholder="Nom du parent" value={form.parent_nom} onChange={e => setForm({ ...form, parent_nom: e.target.value })} style={champ} />
        <input placeholder="E-mail" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} style={champ} />
        <input placeholder="Téléphone" type="tel" value={form.telephone} onChange={e => setForm({ ...form, telephone: e.target.value })} style={champ} />
        <select value={form.niveau} onChange={e => setForm({ ...form, niveau: e.target.value })} style={champ}>
          <option value="">Niveau (optionnel)</option>
          {NIVEAUX.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>
      {erreur && <p style={{ color: COLORS.red, fontSize: '0.88rem', margin: '0 0 0.7rem' }}>{erreur}</p>}
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button onClick={enregistrer} disabled={enCours}
          style={{ background: COLORS.navy, color: 'white', border: 'none', padding: '0.55rem 1.2rem', cursor: 'pointer', fontSize: '0.9rem' }}>
          {enCours ? 'Enregistrement…' : 'Enregistrer'}
        </button>
        <button onClick={onAnnule}
          style={{ background: '#e6e9ef', color: '#444', border: 'none', padding: '0.55rem 1rem', cursor: 'pointer', fontSize: '0.9rem' }}>
          Annuler
        </button>
      </div>
    </div>
  )
}

function dateFr(d, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-BE', options) : ''
}

// Fiche complète d'un élève : coordonnées, abonnements (avec déplacement
// vers un autre créneau), leçons prises et présences, stages et concours.
// Les actions (modifier, pause, supprimer) sont ici plutôt que sur la liste.
export default function EleveFiche({ cavalier: cavalierInitial, onBack, onChange }) {
  const [cavalier, setCavalier] = useState(cavalierInitial)
  const [edition, setEdition] = useState(false)
  const [message, setMessage] = useState(null)
  const [hist, setHist] = useState(null)
  const [creneauxFixes, setCreneauxFixes] = useState([])
  const [movingAboId, setMovingAboId] = useState(null)
  const [moveTargetCreneauId, setMoveTargetCreneauId] = useState('')
  const [toutesLecons, setToutesLecons] = useState(false)

  useEffect(() => {
    chargerHistorique()
    supabase.from('creneaux_fixes').select('*').eq('actif', true).order('jour_semaine').order('heure_debut')
      .then(({ data }) => setCreneauxFixes(data || []))
  }, [])

  async function chargerHistorique() {
    const c = cavalier
    const { data: abonnements } = await supabase
      .from('abonnements')
      .select('*, creneaux_fixes(jour_semaine, heure_debut, heure_fin, niveaux)')
      .eq('cavalier_id', c.id)
      .order('date_debut', { ascending: false })

    const { data: presencesFixe } = await supabase
      .from('presences')
      .select('*, seances(date, creneaux_fixes(niveaux, heure_debut))')
      .eq('cavalier_id', c.id)

    // Réservations et inscriptions : par cavalier_id (lien fiable), avec un
    // rattrapage par nom exact pour les anciennes inscriptions sans ce lien.
    const [{ data: bookingsParId }, { data: bookingsParNom }, { data: stagesParId }, { data: stagesParNom }] = await Promise.all([
      supabase.from('bookings').select('*, slots(title, date, time_start)').eq('cavalier_id', c.id),
      supabase.from('bookings').select('*, slots(title, date, time_start)').is('cavalier_id', null).eq('child_name', c.prenom).eq('child_nom', c.nom),
      supabase.from('event_inscriptions').select('*, events(title, date_start, type)').eq('cavalier_id', c.id),
      supabase.from('event_inscriptions').select('*, events(title, date_start, type)').is('cavalier_id', null).eq('child_name', c.prenom).eq('child_nom', c.nom)
    ])

    const lecons = [
      ...(presencesFixe || []).filter(p => !p.exclu).map(p => ({
        id: `p-${p.id}`, date: p.seances?.date, label: p.seances?.creneaux_fixes?.niveaux || 'Cours fixe',
        heure: p.seances?.creneaux_fixes?.heure_debut?.slice(0, 5), present: p.present, kind: 'fixe'
      })),
      ...[...(bookingsParId || []), ...(bookingsParNom || [])].map(b => ({
        id: `b-${b.id}`, date: b.slots?.date, label: b.slots?.title || 'Créneau libre',
        heure: b.slots?.time_start?.slice(0, 5), present: b.present, kind: 'libre'
      }))
    ].filter(l => l.date).sort((a, b) => b.date.localeCompare(a.date))

    const stages = [...(stagesParId || []), ...(stagesParNom || [])]
      .filter(s => s.events?.date_start)
      .map(s => ({ id: s.id, date: s.events.date_start, label: s.events.title || 'Événement', type: s.events.type }))
      .sort((a, b) => b.date.localeCompare(a.date))

    setHist({ abonnements: abonnements || [], lecons, stages })
  }

  // Change le créneau fixe d'un abonnement pour toute sa durée (garde le
  // type, les dates et le solde de leçons — seul le créneau change). Nettoie
  // aussi les présences déjà générées pour les prochaines séances de
  // l'ancien créneau, pour que l'élève n'y apparaisse plus.
  async function deplacerAbonnement(abonnement) {
    if (!moveTargetCreneauId) { setMessage({ type: 'error', text: 'Choisis le nouveau créneau.' }); return }
    const { error } = await supabase.from('abonnements').update({ creneau_fixe_id: moveTargetCreneauId }).eq('id', abonnement.id)
    if (error) { setMessage({ type: 'error', text: 'Erreur lors du déplacement.' }); return }
    const { data: seancesFutures } = await supabase
      .from('seances').select('id').eq('creneau_fixe_id', abonnement.creneau_fixe_id).gte('date', toLocalISODate(new Date()))
    const ids = (seancesFutures || []).map(s => s.id)
    if (ids.length > 0) await supabase.from('presences').delete().eq('cavalier_id', cavalier.id).in('seance_id', ids)
    setMessage({ type: 'success', text: `${cavalier.prenom} déplacé(e) vers le nouveau créneau pour toute la durée de son abonnement.` })
    setMovingAboId(null); setMoveTargetCreneauId('')
    chargerHistorique()
  }

  async function togglePause() {
    const { error } = await supabase.from('cavaliers').update({ actif: !cavalier.actif }).eq('id', cavalier.id)
    if (!error) {
      setCavalier({ ...cavalier, actif: !cavalier.actif })
      setMessage({ type: 'success', text: cavalier.actif ? `${cavalier.prenom} est en pause : plus attendu(e) aux cours fixes.` : `${cavalier.prenom} est de nouveau actif(ve).` })
      onChange()
    }
  }

  async function supprimer() {
    if (!confirm(`Supprimer définitivement ${cavalier.prenom} ${cavalier.nom} et toutes ses données (abonnements, présences) ? Cette action est irréversible.`)) return
    await supabase.from('cavaliers').delete().eq('id', cavalier.id)
    onChange()
    onBack()
  }

  const aujourdhui = toLocalISODate(new Date())
  const abosEnCours = (hist?.abonnements || []).filter(a => a.actif)
  const abosPasses = (hist?.abonnements || []).filter(a => !a.actif)
  const leconsPassees = (hist?.lecons || []).filter(l => l.date <= aujourdhui)
  const nbPresent = leconsPassees.filter(l => l.present === true).length
  const nbAbsent = leconsPassees.filter(l => l.present === false).length
  const leconsAffichees = toutesLecons ? (hist?.lecons || []) : (hist?.lecons || []).slice(0, 12)

  const bouton = (bg, fg = 'white') => ({ background: bg, color: fg, border: 'none', padding: '0.5rem 0.9rem', cursor: 'pointer', fontSize: '0.85rem' })

  function ligneAbonnement(a) {
    return (
      <div key={a.id} style={{ borderTop: '1px solid #eef0f4', padding: '0.6rem 0', opacity: a.actif ? 1 : 0.6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.88rem' }}>
          <strong style={{ color: COLORS.navy }}>{TYPES_ABONNEMENT.find(t => t.value === a.type)?.label || a.type}</strong>
          {a.creneaux_fixes && (
            <span style={{ color: '#666' }}>{JOURS_SEMAINE[a.creneaux_fixes.jour_semaine]} {a.creneaux_fixes.heure_debut?.slice(0, 5)} · {a.creneaux_fixes.niveaux}</span>
          )}
          <span style={{ color: '#888' }}>
            {a.type === 'dix_lecons' && `${a.lecons_restantes}/${a.lecons_totales} leçons restantes`}
            {a.type === 'vacances_a_vacances' && `du ${dateFr(a.date_debut)}${a.date_fin ? ` au ${dateFr(a.date_fin)}` : ''}`}
            {a.type === 'unite' && `le ${dateFr(a.date_debut)}`}
          </span>
          {!a.actif && <span style={{ color: '#aaa', fontStyle: 'italic' }}>terminé</span>}
          {a.actif && a.creneau_fixe_id && (
            <button onClick={() => { setMovingAboId(movingAboId === a.id ? null : a.id); setMoveTargetCreneauId('') }}
              title="Déplacer vers un autre créneau (pour toute la durée de l'abonnement)"
              style={{ marginLeft: 'auto', background: 'white', border: `1px solid ${COLORS.sky}`, color: COLORS.sky, padding: '0.25rem 0.6rem', cursor: 'pointer', fontSize: '0.78rem' }}>↔️ Déplacer</button>
          )}
        </div>
        {movingAboId === a.id && (
          <div style={{ background: COLORS.skyLight, borderRadius: '10px', padding: '0.7rem', marginTop: '0.5rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <select value={moveTargetCreneauId} onChange={e => setMoveTargetCreneauId(e.target.value)} style={{ padding: '0.4rem', fontSize: '0.85rem', flex: '1 1 200px' }}>
                <option value="">Nouveau créneau…</option>
                {creneauxFixes.filter(cf => cf.id !== a.creneau_fixe_id).map(cf => (
                  <option key={cf.id} value={cf.id}>{JOURS_SEMAINE[cf.jour_semaine]} {cf.heure_debut.slice(0, 5)}–{cf.heure_fin.slice(0, 5)}{cf.niveaux ? ` (${cf.niveaux})` : ''}</option>
                ))}
              </select>
              <button onClick={() => deplacerAbonnement(a)} style={bouton(COLORS.navy)}>Confirmer</button>
              <button onClick={() => { setMovingAboId(null); setMoveTargetCreneauId('') }} style={bouton('#e6e9ef', '#444')}>Annuler</button>
            </div>
            <p style={{ margin: '0.4rem 0 0', color: '#666', fontSize: '0.78rem' }}>
              {cavalier.prenom} garde son type d'abonnement et son solde de leçons — seul le créneau change, pour toute la durée restante.
            </p>
          </div>
        )}
      </div>
    )
  }

  return (
    <div>
      <button onClick={onBack} style={{ background: 'none', border: 'none', color: COLORS.sky, cursor: 'pointer', fontSize: '0.92rem', marginBottom: '0.9rem', padding: 0 }}>
        ← Tous les élèves
      </button>

      {message && (
        <div style={{ background: message.type === 'success' ? '#e3f3ea' : '#fbe4e4', color: message.type === 'success' ? '#1d6b40' : '#8a2323', padding: '0.6rem 1rem', borderRadius: '10px', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.9rem' }}>{message.text}</span>
          <button onClick={() => setMessage(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}>✕</button>
        </div>
      )}

      {edition ? (
        <FormulaireEleve
          cavalierId={cavalier.id}
          initial={{ prenom: cavalier.prenom || '', nom: cavalier.nom || '', parent_nom: cavalier.parent_nom || '', email: cavalier.email || '', telephone: cavalier.telephone || '', niveau: cavalier.niveau || '' }}
          onEnregistre={c => { setCavalier({ ...cavalier, ...c }); setEdition(false); setMessage({ type: 'success', text: 'Fiche mise à jour.' }); onChange() }}
          onAnnule={() => setEdition(false)}
        />
      ) : (
        <div style={carte}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flexWrap: 'wrap' }}>
            <Initiales cavalier={cavalier} taille={58} />
            <div style={{ flex: '1 1 180px', minWidth: 0 }}>
              <h2 style={{ margin: 0 }}>{cavalier.prenom} {cavalier.nom}</h2>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.3rem' }}>
                {cavalier.niveau && <span style={{ background: COLORS.skyLight, color: COLORS.navy, padding: '0.15rem 0.6rem', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 700 }}>{cavalier.niveau}</span>}
                {!cavalier.actif && <span style={{ background: '#f1f1f1', color: '#777', padding: '0.15rem 0.6rem', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 700 }}>⏸️ En pause</span>}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem 1rem', marginTop: '1rem', fontSize: '0.9rem' }}>
            <div><span style={{ color: '#888' }}>👤 Parent : </span>{cavalier.parent_nom || '—'}</div>
            <div><span style={{ color: '#888' }}>✉️ </span>{cavalier.email ? <a href={`mailto:${cavalier.email}`} style={{ color: COLORS.sky }}>{cavalier.email}</a> : '—'}</div>
            <div><span style={{ color: '#888' }}>📞 </span>{cavalier.telephone ? <a href={`tel:${cavalier.telephone.replace(/[^\d+]/g, '')}`} style={{ color: COLORS.sky }}>{cavalier.telephone}</a> : '—'}</div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '1rem' }}>
            <button onClick={() => setEdition(true)} style={bouton(COLORS.navy)}>✏️ Modifier</button>
            <button onClick={togglePause} style={bouton(cavalier.actif ? '#e6e9ef' : COLORS.green, cavalier.actif ? '#444' : 'white')}>
              {cavalier.actif ? '⏸️ Mettre en pause' : '▶️ Réactiver'}
            </button>
            <button onClick={supprimer} style={{ ...bouton('white', COLORS.red), border: `1px solid ${COLORS.red}`, marginLeft: 'auto' }}>🗑️ Supprimer</button>
          </div>
        </div>
      )}

      <div style={carte}>
        <h3 style={titreSection}>🎟️ Abonnements</h3>
        {!hist && <p style={{ color: '#aaa', fontSize: '0.88rem', margin: 0 }}>Chargement…</p>}
        {hist && hist.abonnements.length === 0 && <p style={{ color: '#aaa', fontSize: '0.88rem', margin: 0 }}>Aucun abonnement enregistré.</p>}
        {abosEnCours.map(a => ligneAbonnement(a))}
        {abosPasses.length > 0 && (
          <details style={{ marginTop: '0.4rem' }}>
            <summary style={{ cursor: 'pointer', color: '#888', fontSize: '0.85rem' }}>Abonnements terminés ({abosPasses.length})</summary>
            {abosPasses.map(a => ligneAbonnement(a))}
          </details>
        )}
      </div>

      <div style={carte}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
          <h3 style={titreSection}>📜 Leçons</h3>
          {hist && leconsPassees.length > 0 && (
            <span style={{ fontSize: '0.82rem', color: '#666' }}>
              <span style={{ color: COLORS.green, fontWeight: 700 }}>{nbPresent} présent{nbPresent > 1 ? 's' : ''}</span>
              {' · '}
              <span style={{ color: COLORS.red, fontWeight: 700 }}>{nbAbsent} absent{nbAbsent > 1 ? 's' : ''}</span>
            </span>
          )}
        </div>
        {hist && hist.lecons.length === 0 && <p style={{ color: '#aaa', fontSize: '0.88rem', margin: 0 }}>Aucune leçon enregistrée.</p>}
        {leconsAffichees.map(l => (
          <div key={l.id} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', borderTop: '1px solid #eef0f4', padding: '0.45rem 0', fontSize: '0.86rem', flexWrap: 'wrap' }}>
            <span style={{ color: COLORS.navy, fontWeight: 700, minWidth: '6.5rem' }}>{dateFr(l.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
            <span style={{ color: '#888', minWidth: '2.8rem' }}>{l.heure}</span>
            <span style={{ color: '#444', flex: '1 1 120px' }}>{l.label} <span style={{ color: '#aaa' }}>{l.kind === 'fixe' ? '· fixe' : '· libre'}</span></span>
            {l.date > aujourdhui ? <span style={{ color: COLORS.sky, fontWeight: 700 }}>à venir</span>
              : l.present === true ? <span style={{ color: COLORS.green, fontWeight: 700 }}>✓ présent</span>
                : l.present === false ? <span style={{ color: COLORS.red, fontWeight: 700 }}>✕ absent</span>
                  : <span style={{ color: '#bbb' }}>—</span>}
          </div>
        ))}
        {hist && hist.lecons.length > 12 && (
          <button onClick={() => setToutesLecons(!toutesLecons)} style={{ ...bouton('white', COLORS.sky), border: `1px solid ${COLORS.sky}`, marginTop: '0.6rem' }}>
            {toutesLecons ? 'Afficher moins' : `Voir les ${hist.lecons.length} leçons`}
          </button>
        )}
      </div>

      <div style={carte}>
        <h3 style={titreSection}>🏆 Stages & concours</h3>
        {hist && hist.stages.length === 0 && <p style={{ color: '#aaa', fontSize: '0.88rem', margin: 0 }}>Aucune inscription.</p>}
        {(hist?.stages || []).map(s => (
          <div key={s.id} style={{ display: 'flex', gap: '0.6rem', borderTop: '1px solid #eef0f4', padding: '0.45rem 0', fontSize: '0.86rem', flexWrap: 'wrap' }}>
            <span style={{ color: COLORS.navy, fontWeight: 700, minWidth: '6.5rem' }}>{dateFr(s.date)}</span>
            <span>{s.type === 'concours' ? '🏆' : s.type === 'stage' ? '🏕️' : '📌'} {s.label}</span>
            {s.date > aujourdhui && <span style={{ color: COLORS.sky, fontWeight: 700, marginLeft: 'auto' }}>à venir</span>}
          </div>
        ))}
      </div>
    </div>
  )
}
