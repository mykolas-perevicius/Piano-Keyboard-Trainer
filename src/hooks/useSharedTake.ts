import { useEffect } from 'react'
import { readTakeLink } from '@/recording/take'
import { stopReplayOf } from '@/recording/takeActions'
import { useTakeStore } from '@/store/takeStore'

/** Name of a replay of the shared take */
export const SHARED_TAKE_ID = 'shared'

/** Replace the shared take. Its stop button goes away, so it stops playing too. */
function setSharedTake(notes: ReturnType<typeof readTakeLink>) {
  stopReplayOf(SHARED_TAKE_ID)
  useTakeStore.getState().setSharedTake(notes)
}

/**
 * Pick up a take from the page's address, now and when the address changes
 */
export function useSharedTake() {
  useEffect(() => {
    const read = () => setSharedTake(readTakeLink(window.location.hash))
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
}

/** Done with the shared take: take it out of the address as well */
export function dismissSharedTake() {
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
  setSharedTake(undefined)
}
