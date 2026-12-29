import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { registerServiceWorker } from '@/offline/registerServiceWorker'
import { useAppStore } from '@/store/appStore'
import { useTakeStore } from '@/store/takeStore'

/**
 * Offers a new version once it is ready, though not in the middle of something
 */
export function UpdateNotice() {
  const [update, setUpdate] = useState<(() => void) | null>(null)
  const isPractising = useAppStore((s) => s.mode === 'lesson-active' || s.mode === 'song-active')
  const isRecording = useTakeStore((s) => s.isRecording)

  useEffect(() => registerServiceWorker((newUpdate) => setUpdate(() => newUpdate)), [])

  if (!update || isPractising || isRecording) return null
  return (
    <div
      role="status"
      className="fixed bottom-3 right-3 z-20 flex items-center gap-2 p-2 pl-3 bg-white border border-gray-300 rounded-lg shadow-lg"
    >
      <p className="text-sm">A new version is ready.</p>
      <Button size="sm" onClick={update}>
        Update
      </Button>
      <Button variant="ghost" size="sm" aria-label="Not now" onClick={() => setUpdate(null)}>
        <X />
      </Button>
    </div>
  )
}
