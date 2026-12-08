import { useState, useEffect, useRef } from 'react'
import { supabase } from '../../lib/supabase'
import { COLORS } from '../../lib/theme'
import { toLocalISODate } from '../../lib/dates'
import { chevalDejaAssigne } from '../../lib/chevaux'
import { estAttendu } from '../../lib/abonnements'
import { triParPrenom } from '../../lib/cavaliers'
import { notifier } from '../../lib/push'

// Composant défini en dehors de MesCours (et non recréé à chaque rendu) :
// sinon React remonte toute la carte à chaque frappe dans le champ note
// (ou tout autre input), ce qui fait perdre le focus après chaque lettre.
function CoursCard({
  item, ouvert, setOuvert, chevaux, cavaliers,
  ajoutOuvert, setAjoutOuvert, ajoutId, setAjoutId,
  assignerCheval, marquerPresence, retirer, ajouterRemplacant, formatDate,
  noteEdit, setNoteEdit, noteValue, setNoteValue, enregistrerNote
}) {
  return (
    <div style={{ background: 'white', borderRadius: '14px', marginBottom: '0.8rem', boxShadow: '0 2px 10px rgba(0,0,0,0.07)', overflow: 'hidden', border: `2px solid ${ouvert === item.id ? COLORS.sky : 'transparent'}` }}>
      <div onClick={() => setOuvert(ouvert === item.id ? null : item.id)}
        style={{ padding: '1rem 1.1rem', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div>
          <div style={{ color: '#888', fontSize: '0.8rem', textTransform: 'capitalize', marginBottom: '0.15rem' }}>{formatDate(item.date)}</div>
          <strong style={{ color: COLORS.navy, fontSize: '1.05rem' }}>{item.heure}</strong>
          <span style={{ color: '#666', marginLeft: '0.6rem' }}>{item.label}</span>
          {item.note && (
            <div style={{ marginTop: '0.35rem', color: '#a86a1a', background: '#fff3cd', display: 'inline-block', padding: '0.15rem 0.6rem', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 'bold' }}>
              ⚠️ {item.note}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span style={{ color: '#888', fontSize: '0.85rem' }}>{item.riders.length} élève{item.riders.length > 1 ? 's' : ''}</span>
          <span style={{ color: COLORS.sky, fontSize: '1.2rem' }}>{ouvert === item.id ? '▲' : '▼'}</span>
        </div>
      </div>

      {ouvert === item.id && (
        <div style={{ borderTop: `2px solid ${COLORS.skyLight}`, padding: '1rem 1.1rem' }}>
          {item.riders.length === 0 && <p style={{ color: '#888', fontSize: '0.9rem' }}>Personne d'inscrit pour ce cours.</p>}

          {item.riders.map(rider => (
            <div key={rider.rowId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', padding: '0.7rem 0', borderBottom: '1px solid #eee' }}>
              <span style={{ fontWeight: 'bold', color: COLORS.navy, fontSize: '1rem' }}>{rider.nom}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <select value={rider.cheval_id || ''} onChange={e => assignerCheval(item, rider, e.target.value)}
                  style={{ padding: '0.4rem', borderRadius: '8px', border: '1px solid #ddd', fontSize: '0.9rem' }}>
                  <option value="">🐴 Cheval...</option>
                  {chevaux.map(ch => <option key={ch.id} value={ch.id}>{ch.nom}{ch.note ? ` — ⚠️ ${ch.note}` : ''}</option>)}
                </select>
                <button onClick={() => marquerPresence(item, rider, true)}
                  style={{ background: rider.present === true ? COLORS.green : '#eee', color: rider.present === true ? 'white' : '#666', border: 'none', padding: '0.5rem 0.8rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 'bold' }}>
                  ✓ Présent
                </button>
                <button onClick={() => marquerPresence(item, rider, false)}
                  style={{ background: rider.present === false ? COLORS.red : '#eee', color: rider.present === false ? 'white' : '#666', border: 'none', padding: '0.5rem 0.8rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 'bold' }}>
                  ✕ Absent
                </button>
                <button onClick={() => retirer(item, rider)} title="Retirer"
                  style={{ background: 'none', border: 'none', color: '#ccc', cursor: 'pointer', fontSize: '1rem' }}>🗑️</button>
              </div>
            </div>
          ))}

          {ajoutOuvert === item.id ? (
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '0.8rem', flexWrap: 'wrap' }}>
              <select value={ajoutId} onChange={e => setAjoutId(e.target.value)}
                style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid #ddd', fontSize: '0.9rem' }}>
                <option value="">Choisir un élève...</option>
                {cavaliers.map(c => <option key={c.id} value={c.id}>{c.prenom} {c.nom}</option>)}
              </select>
              <button onClick={() => ajouterRemplacant(item)}
                style={{ background: COLORS.navy, color: 'white', border: 'none', padding: '0.5rem 1rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
                Ajouter
              </button>
              <button onClick={() => { setAjoutOuvert(null); setAjoutId('') }}
                style={{ background: '#eee', border: 'none', padding: '0.5rem 1rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
                Annuler
              </button>
            </div>
          ) : (
            <button onClick={() => setAjoutOuvert(item.id)}
              style={{ background: 'none', border: `1px dashed ${COLORS.sky}`, color: COLORS.sky, padding: '0.5rem 0.9rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.85rem', marginTop: '0.8rem' }}>
              ➕ Ajouter un élève à ce cours
            </button>
          )}

          <div style={{ marginTop: '1rem', paddingTop: '0.9rem', borderTop: '1px solid #eee' }}>
            {noteEdit === item.id ? (
              <div>
                <input value={noteValue} onChange={e => setNoteValue(e.target.value)}
                  placeholder="Ex: Reporté au 12/09 à 18h, Annulé..."
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #ddd', fontSize: '0.9rem', boxSizing: 'border-box', marginBottom: '0.5rem' }} />
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button onClick={() => enregistrerNote(item)}
                    style={{ background: COLORS.navy, color: 'white', border: 'none', padding: '0.4rem 1rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.85rem' }}>
                    Enregistrer
                  </button>
                  <button onClick={() => setNoteEdit(null)}
                    style={{ background: '#eee', border: 'none', padding: '0.4rem 1rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.85rem' }}>
                    Annuler
                  </button>
                </div>
              </div>
            ) : (
              <button onClick={() => { setNoteEdit(item.id); setNoteValue(item.note || '') }}
                style={{ background: 'none', border: '1px dashed #d9a441', color: '#a86a1a', padding: '0.4rem 0.8rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.82rem' }}>
                {item.note ? '✏️ Modifier la note' : '➕ Ajouter une note (reporté, annulé...)'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function MesCours() {
  const [cours, setCours] = useState([]) // liste unifiée { id, kind, date, heure, label, riders }
  const [cavaliers, setCavaliers] = useState([])
  const [chevaux, setChevaux] = useState([])
  const [ouvert, setOuvert] = useState(null)
  const [loading, setLoading] = useState(true)
  const [ajoutOuvert, setAjoutOuvert] = useState(null)
  const [ajoutId, setAjoutId] = useState('')
  const [message, setMessage] = useState(null)
  const [packsEpuises, setPacksEpuises] = useState([])
  const [noteEdit, setNoteEdit] = useState(null)
  const [noteValue, setNoteValue] = useState('')
  const messageRef = useRef(null)

  useEffect(() => {
    fetchTout()
    fetchCavaliers()
    fetchChevaux()
    fetchPacksEpuises()
  }, [])

  // Le message (succès/erreur) s'affiche en haut de la page : sur téléphone,
  // si on est en train de regarder un cours plus bas dans la liste, on ne le
  // verrait jamais sans ce scroll automatique — et une action qui échoue en
  // silence a l'air de "ne rien faire".
  useEffect(() => {
    if (message && messageRef.current) {
      messageRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [message])

  // Une erreur "session expirée" (jeton d'authentification invalide/périmé)
  // est la cause la plus probable d'une action qui ne fait plus rien sur
  // l'espace moniteur après un long moment sans y toucher (ex: sur mobile).
  function estErreurSession(error) {
    const msg = `${error?.message || ''} ${error?.code || ''}`.toLowerCase()
    return msg.includes('jwt') || msg.includes('401') || msg.includes('permission') || msg.includes('policy') || error?.code === 'PGRST301'
  }

  function afficherErreur(error) {
    if (estErreurSession(error)) {
      setMessage({ type: 'error', text: '⚠️ Ta session a expiré. Déconnecte-toi (lien en haut de page) puis reconnecte-toi, et réessaie.' })
    } else {
      setMessage({ type: 'error', text: `Une erreur est survenue (${error?.message || 'inconnue'}). Réessaie.` })
    }
  }

  async function fetchPacksEpuises() {
    const { data } = await supabase
      .from('abonnements')
      .select('id, cavaliers(prenom, nom), creneaux_fixes(niveaux, heure_debut)')
      .eq('type', 'dix_lecons')
      .eq('actif', true)
      .lte('lecons_restantes', 0)
    setPacksEpuises(data || [])
  }

  async function terminerPack(id) {
    await supabase.from('abonnements').update({ actif: false }).eq('id', id)
    fetchPacksEpuises()
  }

  async function fetchCavaliers() {
    const { data } = await supabase.from('cavaliers').select('*').eq('actif', true)
    setCavaliers(triParPrenom(data))
  }

  async function fetchChevaux() {
    const { data } = await supabase.from('chevaux').select('*').eq('actif', true).order('nom')
    setChevaux(data || [])
  }

  async function fetchTout() {
    setLoading(true)
    // On garde aussi les 3 derniers jours pour pouvoir rattraper le pointage
    // des présences le lendemain ou le surlendemain d'un cours.
    const ilYATroisJours = new Date()
    ilYATroisJours.setDate(ilYATroisJours.getDate() - 3)
    const dateDebut = toLocalISODate(ilYATroisJours)
    const dansDeuxSemaines = new Date()
    dansDeuxSemaines.setDate(dansDeuxSemaines.getDate() + 14)
    const dateLimite = toLocalISODate(dansDeuxSemaines)

    // Séances des cours fixes
    const { data: seancesData } = await supabase
      .from('seances')
      .select('*, creneaux_fixes(heure_debut, heure_fin, niveaux)')
      .gte('date', dateDebut)
      .lte('date', dateLimite)
      .eq('annulee', false)
      .order('date')

    const seancesAvecRiders = await Promise.all((seancesData || []).map(async s => {
      const { data: abos } = await supabase
        .from('abonnements')
        .select('*, cavaliers(prenom, nom, actif)')
        .eq('creneau_fixe_id', s.creneau_fixe_id)
        .eq('actif', true)
      // Un élève "mis sur pause" (cavaliers.actif = false) ne doit plus être
      // attendu à ses cours tant qu'il n'est pas remis en route : on ne crée
      // plus de nouvelle présence pour lui ci-dessous, et on le cache de
      // l'affichage plus bas (ses présences déjà créées restent en base,
      // inchangées, pour réapparaître automatiquement dès qu'il est réactivé).
      const attendus = (abos || []).filter(a => estAttendu(a, s.date) && a.cavaliers?.actif !== false)

      const { data: existantes } = await supabase.from('presences').select('*').eq('seance_id', s.id)
      const existantIds = new Set((existantes || []).map(p => p.cavalier_id))
      // Un même élève peut avoir plusieurs abonnements valables sur le même cours
      // (ex. un ancien sans date de fin + un nouveau) : on ne crée qu'UNE présence par
      // élève. Sans ça, le doublon fait refuser toute l'insertion et le cours reste vide.
      const dejaVus = new Set()
      const aCreer = attendus
        .filter(a => {
          if (existantIds.has(a.cavalier_id) || dejaVus.has(a.cavalier_id)) return false
          dejaVus.add(a.cavalier_id)
          return true
        })
        .map(a => ({ seance_id: s.id, cavalier_id: a.cavalier_id, present: null }))
      if (aCreer.length > 0) {
        const { error: errCreation } = await supabase.from('presences').insert(aCreer)
        if (errCreation) console.error('Création des présences impossible pour la séance', s.id, errCreation)
      }

      const { data: presencesFinales } = await supabase.from('presences').select('*, cavaliers(prenom, nom, actif)').eq('seance_id', s.id)

      return {
        id: `fixe-${s.id}`,
        rawId: s.id,
        kind: 'fixe',
        creneauFixeId: s.creneau_fixe_id,
        date: s.date,
        heure: s.creneaux_fixes?.heure_debut?.slice(0, 5) || '',
        heureFin: s.creneaux_fixes?.heure_fin?.slice(0, 5) || '',
        label: s.creneaux_fixes?.niveaux || 'Cours fixe',
        note: s.note || '',
        // On cache les présences "exclues" (élève retiré du cours par le moniteur)
        // et celles d'un élève actuellement en pause : la ligne reste en base
        // (au lieu d'être supprimée) pour empêcher qu'elle ne soit recréée
        // automatiquement au prochain chargement, voir plus bas.
        riders: (presencesFinales || []).filter(p => !p.exclu && p.cavaliers?.actif !== false).map(p => ({
          rowId: p.id,
          cavalier_id: p.cavalier_id,
          nom: `${p.cavaliers?.prenom || ''} ${p.cavaliers?.nom || ''}`.trim(),
          cheval_id: p.cheval_id,
          present: p.present
        }))
      }
    }))

    // Créneaux libres
    const { data: libresData } = await supabase
      .from('slots')
      .select('*')
      .gte('date', dateDebut)
      .lte('date', dateLimite)
      .order('date')

    const libresAvecRiders = await Promise.all((libresData || []).map(async s => {
      const { data: bookings } = await supabase.from('bookings').select('*').eq('slot_id', s.id)
      return {
        id: `libre-${s.id}`,
        rawId: s.id,
        kind: 'libre',
        date: s.date,
        heure: s.time_start?.slice(0, 5) || '',
        heureFin: s.time_end?.slice(0, 5) || '',
        label: s.title || 'Créneau libre',
        note: s.note || '',
        riders: (bookings || []).map(b => ({
          rowId: b.id,
          nom: `${b.child_name || ''} ${b.child_nom || ''}`.trim(),
          cheval_id: b.cheval_id,
          present: b.present
        }))
      }
    }))

    const tous = [...seancesAvecRiders, ...libresAvecRiders].sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure))
    setCours(tous)
    setLoading(false)
  }

  async function rafraichirUnCours(item) {
    if (item.kind === 'fixe') {
      const { data: presencesFinales } = await supabase.from('presences').select('*, cavaliers(prenom, nom, actif)').eq('seance_id', item.rawId)
      const riders = (presencesFinales || []).filter(p => !p.exclu && p.cavaliers?.actif !== false).map(p => ({
        rowId: p.id, cavalier_id: p.cavalier_id, nom: `${p.cavaliers?.prenom || ''} ${p.cavaliers?.nom || ''}`.trim(), cheval_id: p.cheval_id, present: p.present
      }))
      setCours(prev => prev.map(c => c.id === item.id ? { ...c, riders } : c))
    } else {
      const { data: bookings } = await supabase.from('bookings').select('*').eq('slot_id', item.rawId)
      const riders = (bookings || []).map(b => ({
        rowId: b.id, nom: `${b.child_name || ''} ${b.child_nom || ''}`.trim(), cheval_id: b.cheval_id, present: b.present
      }))
      setCours(prev => prev.map(c => c.id === item.id ? { ...c, riders } : c))
    }
  }

  async function marquerPresence(item, rider, present) {
    const table = item.kind === 'fixe' ? 'presences' : 'bookings'
    const ancienPresent = rider.present
    const { error } = await supabase.from(table).update({ present }).eq('id', rider.rowId)
    if (error) { afficherErreur(error); return }

    // Pack de 10 leçons : une présence consomme une leçon, une absence ne consomme rien
    // (et on rend la leçon si on annule une présence déjà pointée).
    if (item.kind === 'fixe') {
      const consommaitAvant = ancienPresent === true
      const consommeMaintenant = present === true
      if (consommaitAvant !== consommeMaintenant) {
        const { data: abo } = await supabase
          .from('abonnements')
          .select('id, lecons_restantes')
          .eq('cavalier_id', rider.cavalier_id)
          .eq('creneau_fixe_id', item.creneauFixeId)
          .eq('type', 'dix_lecons')
          .eq('actif', true)
          .limit(1)
          .maybeSingle()
        if (abo) {
          const delta = consommeMaintenant ? -1 : 1
          const restantes = Math.max(0, (abo.lecons_restantes || 0) + delta)
          await supabase.from('abonnements').update({ lecons_restantes: restantes }).eq('id', abo.id)
          fetchPacksEpuises()
        }
      }
    }

    rafraichirUnCours(item)
  }

  async function assignerCheval(item, rider, chevalId) {
    const table = item.kind === 'fixe' ? 'presences' : 'bookings'
    if (chevalId) {
      const conflit = await chevalDejaAssigne({
        date: item.date,
        heureDebut: item.heure,
        heureFin: item.heureFin,
        chevalId,
        excluerTable: table,
        excluerId: rider.rowId
      })
      if (conflit) {
        const cheval = chevaux.find(ch => ch.id === chevalId)
        setMessage({ type: 'error', text: `${cheval?.nom || 'Ce cheval'} est déjà assigné à ${conflit.nom} sur "${conflit.label}" à ${conflit.heure} le ${formatDate(item.date)}. Choisis un autre cheval.` })
        return
      }
    }
    const { error } = await supabase.from(table).update({ cheval_id: chevalId || null }).eq('id', rider.rowId)
    if (error) { afficherErreur(error); return }
    rafraichirUnCours(item)
  }

  async function enregistrerNote(item) {
    const table = item.kind === 'fixe' ? 'seances' : 'slots'
    const note = noteValue.trim() || null
    const { error } = await supabase.from(table).update({ note }).eq('id', item.rawId)
    if (error) { afficherErreur(error); return }
    setCours(prev => prev.map(c => c.id === item.id ? { ...c, note: note || '' } : c))
    setNoteEdit(null)
    // Une note sur un cours = souvent « annulé », « reporté »… : on prévient
    // les autres moniteurs sur leur téléphone.
    if (note && note !== (item.note || '')) {
      const quand = new Date(item.date + 'T12:00:00').toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' })
      const titre = `📝 ${item.label} — ${quand}${item.heure ? ' à ' + item.heure : ''}`
      notifier({
        titre, texte: note,
        titreFamilles: titre, texteFamilles: note,
        cours: item.kind === 'fixe' ? { seanceId: item.rawId } : { slotId: item.rawId }
      })
    }
  }

  async function retirer(item, rider) {
    if (!confirm(`Retirer ${rider.nom} de ce cours ?`)) return
    if (item.kind === 'fixe') {
      // Pour un cours fixe, on ne supprime pas la ligne de présence : à chaque
      // chargement de la page, elle serait recréée automatiquement pour tout
      // élève ayant un abonnement actif sur ce créneau. On la marque "exclue"
      // à la place, ce qui la cache de la liste sans qu'elle ne réapparaisse.
      const { error } = await supabase.from('presences').update({ exclu: true }).eq('id', rider.rowId)
      if (error) { afficherErreur(error); return }
    } else {
      const { error } = await supabase.from('bookings').delete().eq('id', rider.rowId)
      if (error) { afficherErreur(error); return }
    }
    rafraichirUnCours(item)
  }

  async function ajouterRemplacant(item) {
    if (!ajoutId) {
      setMessage({ type: 'error', text: 'Choisis un élève dans la liste.' })
      return
    }
    if (item.kind === 'fixe') {
      // Si cet élève avait déjà une ligne de présence pour ce cours (par ex. il
      // avait été retiré, voir retirer() ci-dessus), on la réactive au lieu d'en
      // insérer une nouvelle : une seule ligne de présence par élève et par
      // séance est autorisée en base.
      const { data: existante } = await supabase
        .from('presences')
        .select('id')
        .eq('seance_id', item.rawId)
        .eq('cavalier_id', ajoutId)
        .maybeSingle()
      if (existante) {
        const { error } = await supabase.from('presences').update({ exclu: false, present: true }).eq('id', existante.id)
        if (error) { afficherErreur(error); return }
      } else {
        const { error } = await supabase.from('presences').insert({ seance_id: item.rawId, cavalier_id: ajoutId, present: true })
        if (error) {
          if (estErreurSession(error)) afficherErreur(error)
          else setMessage({ type: 'error', text: 'Cet élève est déjà dans ce cours.' })
          return
        }
      }
    } else {
      const cavalier = cavaliers.find(c => c.id === ajoutId)
      const { error } = await supabase.from('bookings').insert({ slot_id: item.rawId, child_name: cavalier?.prenom || '', child_nom: cavalier?.nom || '', parent_name: cavalier?.parent_nom || '', email: cavalier?.email || '', phone: cavalier?.telephone || '', present: true })
      if (error) {
        if (estErreurSession(error)) afficherErreur(error)
        else setMessage({ type: 'error', text: "Erreur lors de l'ajout." })
        return
      }
    }
    setAjoutId('')
    setAjoutOuvert(null)
    rafraichirUnCours(item)
  }

  function formatDate(dateStr) {
    const d = new Date(dateStr + 'T12:00:00')
    const auj = toLocalISODate(new Date())
    const demain = new Date(); demain.setDate(demain.getDate() + 1)
    const demainStr = toLocalISODate(demain)
    const hier = new Date(); hier.setDate(hier.getDate() - 1)
    const hierStr = toLocalISODate(hier)
    const avantHier = new Date(); avantHier.setDate(avantHier.getDate() - 2)
    const avantHierStr = toLocalISODate(avantHier)
    if (dateStr === auj) return "Aujourd'hui"
    if (dateStr === demainStr) return 'Demain'
    if (dateStr === hierStr) return 'Hier'
    if (dateStr === avantHierStr) return 'Avant-hier'
    return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  }

  const aujourdhui = toLocalISODate(new Date())
  const coursARattraper = cours.filter(item => item.date < aujourdhui && item.riders.some(r => r.present === null))
  const coursAVenir = cours.filter(item => item.date >= aujourdhui)

  const cardProps = {
    ouvert, setOuvert, chevaux, cavaliers,
    ajoutOuvert, setAjoutOuvert, ajoutId, setAjoutId,
    assignerCheval, marquerPresence, retirer, ajouterRemplacant, formatDate,
    noteEdit, setNoteEdit, noteValue, setNoteValue, enregistrerNote
  }

  return (
    <div>
      <h3 style={{ color: COLORS.navy, fontSize: '1.1rem', marginBottom: '0.3rem' }}>📅 Mes cours (14 prochains jours)</h3>
      <p style={{ color: '#888', fontSize: '0.85rem', marginTop: 0, marginBottom: '1.2rem' }}>
        Clique sur un cours pour voir qui vient, pointer les présences et choisir les chevaux.
      </p>

      {message && (
        <div ref={messageRef} style={{ background: message.type === 'success' ? '#d4edda' : '#f8d7da', color: message.type === 'success' ? '#155724' : '#721c24', padding: '0.6rem 1rem', borderRadius: '8px', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.9rem' }}>{message.text}</span>
          <button onClick={() => setMessage(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>✕</button>
        </div>
      )}

      {packsEpuises.length > 0 && (
        <div style={{ background: '#fff3cd', color: '#856404', padding: '0.8rem 1rem', borderRadius: '10px', marginBottom: '1.2rem', border: '1px solid #ffe69c' }}>
          <strong style={{ display: 'block', marginBottom: '0.3rem' }}>⚠️ Pack de 10 leçons épuisé</strong>
          {packsEpuises.map(p => (
            <div key={p.id} style={{ fontSize: '0.88rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem' }}>
              <span>{p.cavaliers?.prenom} {p.cavaliers?.nom} — {p.creneaux_fixes?.niveaux || 'cours fixe'} ({p.creneaux_fixes?.heure_debut?.slice(0, 5)})</span>
              <button
                onClick={() => terminerPack(p.id)}
                style={{ fontSize: '0.8rem', background: 'none', border: '1px solid #856404', color: '#856404', borderRadius: '6px', padding: '0.15rem 0.5rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                title="Marquer ce pack comme terminé (le retire de cette alerte)"
              >
                ✓ Pack terminé
              </button>
            </div>
          ))}
        </div>
      )}

      {loading && <p style={{ color: '#888' }}>Chargement...</p>}

      {coursARattraper.length > 0 && (
        <div style={{ background: '#fff8ec', border: '1px solid #f5deb3', borderRadius: '14px', padding: '1rem 1.1rem', marginBottom: '1.5rem' }}>
          <h4 style={{ color: '#a86a1a', fontSize: '0.95rem', margin: '0 0 0.2rem 0' }}>⏳ Présences à rattraper ({coursARattraper.length})</h4>
          <p style={{ color: '#a86a1a', fontSize: '0.82rem', margin: '0 0 0.8rem 0' }}>
            Cours des 3 derniers jours pas encore pointés.
          </p>
          {coursARattraper.map(item => <CoursCard key={item.id} item={item} {...cardProps} />)}
        </div>
      )}

      {!loading && coursAVenir.length === 0 && (
        <div style={{ background: 'white', borderRadius: '16px', padding: '2rem', textAlign: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <p style={{ color: '#888', margin: 0 }}>Aucun cours prévu dans les 14 prochains jours.</p>
        </div>
      )}

      {coursAVenir.map(item => <CoursCard key={item.id} item={item} {...cardProps} />)}
    </div>
  )
}
