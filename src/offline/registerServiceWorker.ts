/**
 * Keep the app in the browser, to open it without a connection. Only in a build,
 * since it would get in the way of changes during development.
 *
 * When a new version has been stored, onUpdateReady gets a function that switches to
 * it, by loading the page again. Until then nothing changes for the player.
 */
export function registerServiceWorker(onUpdateReady: (update: () => void) => void): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const { serviceWorker } = navigator

  const watch = (registration: ServiceWorkerRegistration) => {
    const update = () => {
      // Without one, another tab has switched already
      if (!registration.waiting) return window.location.reload()
      serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
      registration.waiting.postMessage('take-over')
    }
    const check = () => {
      // Without a controller this is the first visit, and what is stored is what is open
      if (registration.waiting && serviceWorker.controller) onUpdateReady(update)
    }
    check()
    registration.addEventListener('updatefound', () => {
      registration.installing?.addEventListener('statechange', check)
    })
    // An installed app can stay open for days
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) registration.update().catch(() => {}) // No connection
    })
  }

  serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
    .then(watch, (e) => console.warn('Not available offline:', e))
}
