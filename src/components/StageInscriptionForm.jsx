import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { upsertCavalierDepuisReservation, dejaInscrit } from '../lib/cavaliers'
import { toLocalISODate } from '../lib/dates'
import { sendEmail } from '../lib/email'
import { SIGNATURE } from '../lib/contact'

export default function StageInscriptionForm({ stage, onSuccess, onCancel }) {
  // Vocabulaire adapté au type d'événement (stage / concours / événement libre).
  const nom = stage.type === 'stage' ? 'ce stage' : stage.type === 'concours' ? 'ce concours' : 'cet événement'
  const [form, setForm] = useState({
    parent_name: '', child_name: '', child_nom: '', email: '', phone: ''
  })
  // null = pas encore répondu (volontairement, pour ne jamais présélectionner
  // "j'accepte" par défaut) — true/false = réponse de la famille.
  const [droitImage, setDroitImage] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async e => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const { data: fraisEvent } = await supabase
      .from('events')
      .select('date_end, date_limite_inscription')
      .eq('id', stage.id)
      .single()
    if (fraisEvent && fraisEvent.date_end < toLocalISODate(new Date())) {
      setError('Cet événement est déjà passé, il n\'est plus possible de s\'y inscrire.')
      setLoading(false)
      return
    }
    if (fraisEvent && fraisEvent.date_limite_inscription && fraisEvent.date_limite_inscription < toLocalISODate(new Date())) {
      setError('La date limite d\'inscription pour cet événement est dépassée.')
      setLoading(false)
      return
    }

    if (stage.capacite_max) {
      const { count } = await supabase
        .from('event_inscriptions')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', stage.id)
      if ((count || 0) >= stage.capacite_max) {
        setError(`Désolé, ${nom} vient d'être complet.`)
        setLoading(false)
        return
      }
    }

    const { data: existing } = await supabase
      .from('event_inscriptions')
      .select('child_name, child_nom')
      .eq('event_id', stage.id)

    if (dejaInscrit(existing, form.child_name, form.child_nom)) {
      setError(`${form.child_name} est déjà inscrit(e) à ${nom} !`)
      setLoading(false)
      return
    }

    if (droitImage === null) {
      setError('Merci de répondre à la question sur le droit à l\'image ci-dessous avant de valider.')
      setLoading(false)
      return
    }

    const cavalierId = await upsertCavalierDepuisReservation(form)

    const { error: insertError } = await supabase
      .from('event_inscriptions')
      .insert({ ...form, event_id: stage.id, cavalier_id: cavalierId, droit_image: droitImage })

    if (insertError) {
      setError('Une erreur est survenue. Veuillez réessayer.')
    } else {
      // E-mail de confirmation (comme pour les créneaux libres). Un échec
      // d'envoi n'annule pas l'inscription, qui est déjà enregistrée.
      const du = new Date(stage.date_start + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
      const au = new Date(stage.date_end + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
      const quand = stage.date_start === stage.date_end ? `le ${du}` : `du ${du} au ${au}`
      sendEmail(form.email, 'Confirmation de votre inscription — Écurie de Groynne',
        `L'inscription de ${form.child_name} à « ${stage.title} » (${quand}) est bien enregistrée.\n\n${SIGNATURE}`)
      onSuccess()
    }
    setLoading(false)
  }

  return (
    <div style={{
      background: 'white',
      borderRadius: '24px',
      padding: '2rem',
      boxShadow: '0 2px 12px rgba(0,0,0,0.08)'
    }}>
      <h3 style={{ color: '#232323', marginBottom: '0.3rem' }}>Inscription</h3>
      <p style={{ color: '#555', marginBottom: '1.5rem' }}>
        {stage.type === 'stage' ? '🏕️' : stage.type === 'concours' ? '🏆' : '📌'} {stage.title} — du {new Date(stage.date_start + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} au {new Date(stage.date_end + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
      </p>

      {error && (
        <p style={{ color: 'red', marginBottom: '1rem' }}>{error}</p>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div>
          <label style={{ display: 'block', color: '#232323', marginBottom: '0.3rem', fontWeight: 'bold' }}>
            Nom et prénom du parent <span style={{ fontWeight: 'normal', color: '#888' }}>(optionnel si l'élève est majeur)</span>
          </label>
          <input
            name="parent_name"
            placeholder="Ex: Marie Dupont"
            value={form.parent_name}
            onChange={handleChange}
            style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ddd', fontSize: '1rem', boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', color: '#232323', marginBottom: '0.3rem', fontWeight: 'bold' }}>
              Prénom de l'élève *
            </label>
            <input
              name="child_name"
              placeholder="Ex: Emma"
              required
              value={form.child_name}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ddd', fontSize: '1rem', boxSizing: 'border-box' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', color: '#232323', marginBottom: '0.3rem', fontWeight: 'bold' }}>
              Nom de l'élève *
            </label>
            <input
              name="child_nom"
              placeholder="Ex: Dupont"
              required
              value={form.child_nom}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ddd', fontSize: '1rem', boxSizing: 'border-box' }}
            />
          </div>
        </div>

        <div>
          <label style={{ display: 'block', color: '#232323', marginBottom: '0.3rem', fontWeight: 'bold' }}>
            Email *
          </label>
          <input
            name="email"
            type="email"
            placeholder="Ex: marie@gmail.com"
            required
            value={form.email}
            onChange={handleChange}
            style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ddd', fontSize: '1rem', boxSizing: 'border-box' }}
          />
        </div>

        <div>
          <label style={{ display: 'block', color: '#232323', marginBottom: '0.3rem', fontWeight: 'bold' }}>
            GSM
          </label>
          <input
            name="phone"
            type="tel"
            placeholder="Ex: 0478/12.34.56"
            value={form.phone}
            onChange={handleChange}
            style={{ width: '100%', padding: '0.7rem', borderRadius: '6px', border: '1px solid #ddd', fontSize: '1rem', boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ background: '#edefeb', borderRadius: '10px', padding: '1rem', border: droitImage === null ? '1px solid #ddd' : '1px solid transparent' }}>
          <p style={{ margin: '0 0 0.6rem 0', color: '#232323', fontWeight: 'bold', fontSize: '0.9rem' }}>
            📷 Droit à l'image *
          </p>
          <p style={{ margin: '0 0 0.7rem 0', color: '#555', fontSize: '0.85rem', lineHeight: '1.5' }}>
            Des photos et vidéos peuvent être prises pendant {stage.type === 'stage' ? 'le stage' : stage.type === 'concours' ? 'le concours' : 'l\'événement'}. Acceptez-vous que votre enfant y apparaisse,
            et que l'Écurie de Groynne les utilise pour sa communication (site web, réseaux sociaux, supports
            imprimés) ? Vous pouvez changer d'avis à tout moment en nous contactant.
          </p>
          <div style={{ display: 'flex', gap: '1.2rem', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontSize: '0.9rem', color: '#232323' }}>
              <input type="radio" name="droit_image" checked={droitImage === true} onChange={() => setDroitImage(true)}
                style={{ width: '16px', height: '16px', cursor: 'pointer' }} />
              ✅ J'accepte
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontSize: '0.9rem', color: '#232323' }}>
              <input type="radio" name="droit_image" checked={droitImage === false} onChange={() => setDroitImage(false)}
                style={{ width: '16px', height: '16px', cursor: 'pointer' }} />
              ❌ Je n'accepte pas
            </label>
          </div>
        </div>

        <p style={{ color: '#888', fontSize: '0.78rem', lineHeight: '1.6', margin: '0.3rem 0' }}>
          Les informations recueillies sont nécessaires à l'organisation des leçons et pour vous contacter en cas
          de besoin concernant votre enfant. Elles sont réservées à l'équipe de l'Écurie de Groynne et ne sont
          jamais transmises à des tiers. <a href="/confidentialite" target="_blank" rel="noopener noreferrer" style={{ color: '#f92c50' }}>En savoir plus</a>.
        </p>

        <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
          <button
            type="submit"
            disabled={loading}
            style={{
              background: '#f92c50',
              color: 'white',
              border: 'none',
              padding: '0.8rem 2rem',
              borderRadius: '50px',
              cursor: 'pointer',
              fontSize: '1rem',
              flex: 1
            }}>
            {loading ? 'Inscription en cours...' : 'Confirmer mon inscription'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            style={{
              background: 'none',
              border: '1px solid #ccc',
              padding: '0.8rem 1.5rem',
              borderRadius: '50px',
              cursor: 'pointer',
              fontSize: '1rem',
              color: '#555'
            }}>
            Annuler
          </button>
        </div>
      </form>
    </div>
  )
}
