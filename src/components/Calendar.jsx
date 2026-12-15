import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { toLocalISODate } from '../lib/dates'

const COLORS = {
  navy: '#232323',
  accent: '#f92c50',
  cours: '#8dbbe3',
  cours_fixe: '#2f4b6e',
  stage: '#f92c50',
  concours: '#6cc495',
  libre: '#f2c14e'
}

const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']
const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

export default function Calendar({ onSelectSlot }) {
  const [slots, setSlots] = useState([])
  const [events, setEvents] = useState([])
  const [seances, setSeances] = useState([])
  const [selectedDate, setSelectedDate] = useState(null)
  const [currentDate, setCurrentDate] = useState(new Date())

  useEffect(() => {
    fetchData()
  }, [])

  async function fetchData() {
    const { data: slotsData } = await supabase
      .from('slots_with_availability')
      .select('*')
    // slots_with_availability est une vue : elle ne reflète pas forcément
    // automatiquement une colonne ajoutée après sa création (ex: note).
    // On récupère donc la note directement depuis la table et on la fusionne.
    const { data: slotsNotes } = await supabase
      .from('slots')
      .select('id, note')
    const notesParSlot = new Map((slotsNotes || []).map(s => [s.id, s.note]))
    const slotsAvecNote = (slotsData || []).map(s => ({ ...s, note: notesParSlot.get(s.id) }))
    const { data: eventsData } = await supabase
      .from('events')
      .select('*')
    const { data: seancesData } = await supabase
      .from('seances')
      .select('*, creneaux_fixes(heure_debut, heure_fin, niveaux)')
      .eq('annulee', false)

    const eventsAvecPlaces = await Promise.all((eventsData || []).map(async e => {
      if (!e.inscriptible || !e.capacite_max) return { ...e, places_remaining: null }
      const { count } = await supabase
        .from('event_inscriptions')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', e.id)
      return { ...e, places_remaining: e.capacite_max - (count || 0) }
    }))

    setSlots(slotsAvecNote)
    setEvents(eventsAvecPlaces)
    setSeances(seancesData || [])
  }

  function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate()
  }

  function getFirstDayOfMonth(year, month) {
    let day = new Date(year, month, 1).getDay()
    return day === 0 ? 6 : day - 1
  }

  function getEventsForDate(dateStr) {
    const result = []
    seances.forEach(s => {
      if (s.date === dateStr) {
        result.push({
          type: 'cours_fixe',
          title: s.creneaux_fixes?.niveaux || 'Cours fixe',
          time_start: s.creneaux_fixes?.heure_debut,
          time_end: s.creneaux_fixes?.heure_fin,
          note: s.note
        })
      }
    })
    slots.forEach(s => {
      if (s.date === dateStr) result.push({ type: 'cours', ...s })
    })
    events.forEach(e => {
      if (dateStr >= e.date_start && dateStr <= e.date_end) {
        result.push({ type: e.type, ...e })
      }
    })
    // Dans l'ordre de la journée : d'abord ce qui dure toute la journée
    // (stages, concours sans heure), puis par heure de début.
    return result.sort((a, b) => (a.time_start || '').localeCompare(b.time_start || ''))
  }

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  const daysInMonth = getDaysInMonth(year, month)
  const firstDay = getFirstDayOfMonth(year, month)
  const today = toLocalISODate(new Date())

  const days = []
  for (let i = 0; i < firstDay; i++) days.push(null)
  for (let i = 1; i <= daysInMonth; i++) days.push(i)

  function formatDate(day) {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  }

  const selectedDateStr = selectedDate ? formatDate(selectedDate) : null
  const selectedEvents = selectedDateStr ? getEventsForDate(selectedDateStr) : []

  return (
    <div>

      {/* Légende */}
      <div style={{ display: 'flex', gap: '1.2rem', flexWrap: 'wrap', marginBottom: '1.2rem', justifyContent: 'center' }}>
       {[['cours_fixe', 'Cours fixe'], ['cours', 'Créneau libre'], ['stage', 'Stage'], ['concours', 'Concours'], ['libre', 'Événement']].map(([type, label]) => (
          <span key={type} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#555' }}>
            <span style={{ width: '24px', height: '8px', borderRadius: '4px', background: COLORS[type], display: 'inline-block' }} />
            {label}
          </span>
        ))}
      </div>

      {/* Navigation mois */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <button onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
          style={{ background: '#edefeb', color: COLORS.navy, border: 'none', width: '42px', height: '42px', borderRadius: '50%', cursor: 'pointer', fontSize: '1.1rem', fontWeight: 'bold' }}>
          ◀
        </button>
        <strong style={{ color: COLORS.navy, fontSize: '1.1rem' }}>{MOIS[month]} {year}</strong>
        <button onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
          style={{ background: '#edefeb', color: COLORS.navy, border: 'none', width: '42px', height: '42px', borderRadius: '50%', cursor: 'pointer', fontSize: '1.1rem', fontWeight: 'bold' }}>
          ▶
        </button>
      </div>

      {/* En-têtes jours */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '3px', marginBottom: '3px' }}>
        {JOURS.map(j => (
          <div key={j} style={{ textAlign: 'center', fontWeight: 'bold', color: COLORS.navy, fontSize: '0.75rem', padding: '0.3rem 0' }}>
            {j}
          </div>
        ))}
      </div>

      {/* Grille calendrier */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '3px' }}>
        {days.map((day, i) => {
          const dateStr = day ? formatDate(day) : null
          const dayEvents = day ? getEventsForDate(dateStr) : []
          const isToday = dateStr === today
          const isSelected = !!day && day === selectedDate

          return (
            <div key={i}
              className={day ? 'edg-cal-cell' : 'edg-cal-cell edg-cal-empty'}
              onClick={() => day && setSelectedDate(day === selectedDate ? null : day)}
              style={{
                minHeight: '52px',
                borderRadius: '6px',
                background: isSelected ? '#fde8ec' : day ? 'white' : 'transparent',
                cursor: day ? 'pointer' : 'default',
                border: isSelected ? `2px solid ${COLORS.accent}` : isToday ? `2px solid ${COLORS.navy}` : '1px solid #e8eae4',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                overflow: 'hidden'
              }}>
              {day && (
                <>
                  <span className="edg-cal-day" style={{
                    fontSize: '0.82rem',
                    color: COLORS.navy,
                    fontWeight: isToday ? 'bold' : 'normal',
                    padding: '0.25rem 0 0.2rem 0'
                  }}>
                    {day}
                  </span>

                  {/* Bandeaux colorés */}
                  <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '2px', padding: '0 2px 3px 2px' }}>
                    {dayEvents.map((e, idx) => (
                      <div key={idx} className="edg-cal-bar" data-type={e.type} style={{
                        width: '100%',
                        height: '7px',
                        borderRadius: '3px',
                        background: COLORS[e.type]
                      }}>
                        <span className="edg-cal-label">{e.time_start ? `${e.time_start.slice(0, 5)} ` : ''}{e.title}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )
        })}
      </div>

      {/* Détail date sélectionnée */}
      {selectedDate && (
        <div style={{ background: '#f6f7f4', borderRadius: '20px', padding: '1rem', marginTop: '1rem', border: `1px solid #eee` }}>
          <h3 style={{ color: COLORS.navy, marginTop: 0, fontSize: '1rem' }}>
            📅 {new Date(selectedDateStr + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </h3>
          {selectedEvents.length === 0 && <p style={{ color: '#888', fontSize: '0.9rem' }}>Rien de prévu ce jour.</p>}
          {selectedEvents.map((e, i) => (
            <div key={i} style={{
              borderLeft: `5px solid ${COLORS[e.type]}`,
              padding: '0.6rem 0.8rem',
              marginBottom: '0.5rem',
              borderRadius: '0 8px 8px 0',
              background: 'white',
              boxShadow: '0 1px 4px rgba(0,0,0,0.06)'
            }}>
              {e.type === 'cours_fixe' && (
                <>
                  <strong style={{ color: COLORS.cours_fixe }}>🔒 {e.title}</strong>
                  <p style={{ margin: '0.2rem 0', color: '#555', fontSize: '0.9rem' }}>
                    🕐 {e.time_start?.slice(0, 5)} – {e.time_end?.slice(0, 5)}
                  </p>
                  {e.note && (
                    <p style={{ margin: '0.3rem 0', padding: '0.3rem 0.6rem', background: '#fff3cd', color: '#a86a1a', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 'bold' }}>
                      ⚠️ {e.note}
                    </p>
                  )}
                </>
              )}
              {e.type === 'cours' && (
                <>
                  <strong style={{ color: COLORS.navy }}>{e.title}</strong>
                  <p style={{ margin: '0.2rem 0', color: '#555', fontSize: '0.9rem' }}>
                    🕐 {e.time_start.slice(0,5)} – {e.time_end.slice(0,5)}
                  </p>
                  {e.note && (
                    <p style={{ margin: '0.3rem 0', padding: '0.3rem 0.6rem', background: '#fff3cd', color: '#a86a1a', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 'bold' }}>
                      ⚠️ {e.note}
                    </p>
                  )}
                  <p style={{ margin: '0.2rem 0', fontSize: '0.85rem', fontWeight: 'bold', color: e.places_remaining > 0 ? '#2f8f5b' : '#c0392b' }}>
                    {e.places_remaining > 0 ? `✅ ${e.places_remaining} place(s) disponible(s)` : '❌ Complet'}
                  </p>
                  {e.places_remaining > 0 && selectedDateStr >= today && (
                    <button onClick={() => onSelectSlot({ ...e, kind: 'libre' })}
                      style={{ background: COLORS.accent, color: 'white', border: 'none', padding: '0.55rem 1.2rem', borderRadius: '50px', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 'bold', marginTop: '0.5rem' }}>
                      M'inscrire
                    </button>
                  )}
                </>
              )}
              {e.type === 'stage' && (
                <>
                  <strong style={{ color: COLORS.stage }}>🏕️ Stage — {e.title}</strong>
                  <p style={{ margin: '0.3rem 0', color: '#555', fontSize: '0.9rem' }}>
                    Du {new Date(e.date_start + 'T12:00:00').toLocaleDateString('fr-FR')} au {new Date(e.date_end + 'T12:00:00').toLocaleDateString('fr-FR')}
                  </p>
                  {e.description && <p style={{ margin: '0.2rem 0', color: '#555', fontSize: '0.85rem' }}>{e.description}</p>}
                  {e.inscriptible && e.places_remaining !== null && (
                    <p style={{ margin: '0.2rem 0', fontSize: '0.85rem', fontWeight: 'bold', color: e.places_remaining > 0 ? '#2f8f5b' : '#c0392b' }}>
                      {e.places_remaining > 0 ? `✅ ${e.places_remaining} place(s) disponible(s)` : '❌ Complet'}
                    </p>
                  )}
                  {e.inscriptible && (e.places_remaining === null || e.places_remaining > 0) && e.date_end >= today
                    && !(e.date_limite_inscription && e.date_limite_inscription < today) && (
                    <button onClick={() => onSelectSlot({ ...e, kind: 'evenement' })}
                      style={{ background: COLORS.accent, color: 'white', border: 'none', padding: '0.55rem 1.2rem', borderRadius: '50px', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 'bold', marginTop: '0.5rem' }}>
                      M'inscrire
                    </button>
                  )}
                </>
              )}
              {e.type === 'concours' && (
                <>
                  <strong style={{ color: COLORS.concours }}>🏆 Concours — {e.title}</strong>
                  <p style={{ margin: '0.3rem 0', color: '#555', fontSize: '0.9rem' }}>
                    Du {new Date(e.date_start + 'T12:00:00').toLocaleDateString('fr-FR')} au {new Date(e.date_end + 'T12:00:00').toLocaleDateString('fr-FR')}
                  </p>
                  {e.description && <p style={{ margin: '0.2rem 0', color: '#555', fontSize: '0.85rem' }}>{e.description}</p>}
                  {e.inscriptible && e.places_remaining !== null && (
                    <p style={{ margin: '0.2rem 0', fontSize: '0.85rem', fontWeight: 'bold', color: e.places_remaining > 0 ? '#2f8f5b' : '#c0392b' }}>
                      {e.places_remaining > 0 ? `✅ ${e.places_remaining} place(s) disponible(s)` : '❌ Complet'}
                    </p>
                  )}
                  {e.inscriptible && (e.places_remaining === null || e.places_remaining > 0) && e.date_end >= today
                    && !(e.date_limite_inscription && e.date_limite_inscription < today) && (
                    <button onClick={() => onSelectSlot({ ...e, kind: 'evenement' })}
                      style={{ background: COLORS.accent, color: 'white', border: 'none', padding: '0.55rem 1.2rem', borderRadius: '50px', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 'bold', marginTop: '0.5rem' }}>
                      M'inscrire
                    </button>
                  )}
                </>
              )}
              {e.type === 'libre' && (
                <>
                  <strong style={{ color: '#b7950b' }}>📌 {e.title}</strong>
                  <p style={{ margin: '0.3rem 0', color: '#555', fontSize: '0.9rem' }}>
                    Du {new Date(e.date_start + 'T12:00:00').toLocaleDateString('fr-FR')} au {new Date(e.date_end + 'T12:00:00').toLocaleDateString('fr-FR')}
                  </p>
                  {e.description && <p style={{ margin: '0.2rem 0', color: '#555', fontSize: '0.85rem' }}>{e.description}</p>}
                  {e.inscriptible && e.places_remaining !== null && (
                    <p style={{ margin: '0.2rem 0', fontSize: '0.85rem', fontWeight: 'bold', color: e.places_remaining > 0 ? '#2f8f5b' : '#c0392b' }}>
                      {e.places_remaining > 0 ? `✅ ${e.places_remaining} place(s) disponible(s)` : '❌ Complet'}
                    </p>
                  )}
                  {e.inscriptible && (e.places_remaining === null || e.places_remaining > 0) && e.date_end >= today
                    && !(e.date_limite_inscription && e.date_limite_inscription < today) && (
                    <button onClick={() => onSelectSlot({ ...e, kind: 'evenement' })}
                      style={{ background: COLORS.accent, color: 'white', border: 'none', padding: '0.55rem 1.2rem', borderRadius: '50px', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 'bold', marginTop: '0.5rem' }}>
                      M'inscrire
                    </button>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}