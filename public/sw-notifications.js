// Service worker des notifications (espace moniteurs : portée /admin ;
// familles : portée /). Affiche les notifications envoyées par l'écurie et
// ouvre la bonne page de l'appli quand on touche la notification.

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

self.addEventListener('push', event => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch { data = { body: event.data && event.data.text() } }
  const title = data.title || 'Écurie de Groynne'
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: data.tag || undefined,
    data: { url: data.url || self.registration.scope }
  }))
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || self.registration.scope
  const admin = url.includes('/admin')
  event.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const f of fenetres) {
      if (f.url.includes('/admin') === admin && 'focus' in f) {
        if ('navigate' in f) await f.navigate(url).catch(() => {})
        return f.focus()
      }
    }
    return self.clients.openWindow(url)
  })())
})
