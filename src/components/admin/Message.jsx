import { forwardRef } from 'react'

// Bandeau de confirmation (vert) ou d'erreur (rouge) de l'espace moniteurs.
// message = { type: 'success' | 'error', text } ou null.
const Message = forwardRef(function Message({ message, onClose }, ref) {
  if (!message) return null
  const ok = message.type === 'success'
  return (
    <div ref={ref} style={{ background: ok ? '#e3f3ea' : '#fbe4e4', color: ok ? '#1d6b40' : '#8a2323', padding: '0.6rem 1rem', borderRadius: '10px', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
      <span style={{ fontSize: '0.9rem' }}>{message.text}</span>
      {onClose && <button onClick={onClose} aria-label="Fermer" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: '0 0.2rem' }}>✕</button>}
    </div>
  )
})

export default Message
