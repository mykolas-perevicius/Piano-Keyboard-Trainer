import { useEffect } from 'react'
import { readTakeLink } from '@/recording/take'
import { useTakeStore } from '@/store/takeStore'

/**
 * Pick up a take from the page's address, now and when the address changes
 */
export function useSharedTake() {
  useEffect(() => {
    const read = () => useTakeStore.getState().setSharedTake(readTakeLink(window.location.hash))
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
}

/** Done with the shared take: take it out of the address as well */
export function dismissSharedTake() {
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
  useTakeStore.getState().setSharedTake(undefined)
}
