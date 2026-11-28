// Service worker de ShiftMate (solo web).
// - Páginas: primero la red (para recibir actualizaciones); sin conexión, la copia en caché.
// - Resto de archivos de la propia web (JS, fuentes, iconos): caché primero, porque
//   llevan un hash en el nombre y no cambian.
// Las peticiones a otros dominios (p. ej. la API de festivos) no se tocan.
// Los datos del usuario NO pasan por aquí: viven en el almacenamiento local del navegador.

const CACHE = 'shiftmate-v1'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  // La comprobación de versión nueva (index.html) pide siempre la red.
  if (req.cache === 'no-store') return

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone()
          caches.open(CACHE).then(c => c.put(req, copy))
          return res
        })
        .catch(() => caches.match(req).then(r => r || caches.match(self.registration.scope)))
    )
    return
  }

  event.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) {
        const copy = res.clone()
        caches.open(CACHE).then(c => c.put(req, copy))
      }
      return res
    }))
  )
})
