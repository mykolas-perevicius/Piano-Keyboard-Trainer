import { useEffect, useState } from 'react'
import { Circle, Play, Square, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/store/appStore'
import { useTakeStore } from '@/store/takeStore'
import { dismissSharedTake } from '@/hooks/useSharedTake'
import { startRecording, startReplay, stopRecording, stopReplay } from '@/recording/takeActions'
import { takeRecorder } from '@/recording/TakeRecorder'
import { getTakeLength, getTakeLink, type TakeNote } from '@/recording/take'
import { MAX_SAVED_TAKES, type SavedTake } from '@/lib/savedTakes'

function formatTime(ms: number): string {
  const seconds = Math.round(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

const describe = (notes: TakeNote[]) =>
  `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}, ${formatTime(getTakeLength(notes))}`

/**
 * Record what is played, and play back, share and delete the last few takes
 */
export function TakesPanel() {
  const takes = useTakeStore((s) => s.takes)
  const sharedTake = useTakeStore((s) => s.sharedTake)
  const add = useTakeStore((s) => s.add)

  return (
    <section
      aria-label="Recordings"
      className="bg-white rounded-lg shadow border border-gray-200 p-4 phone:p-3 space-y-3"
    >
      {sharedTake === null && (
        <div className="flex items-center gap-2 p-2 pl-3 bg-amber-50 border border-amber-200 rounded-md">
          <p className="grow text-sm text-amber-800">The recording in this link can't be read.</p>
          <DismissButton />
        </div>
      )}
      {sharedTake && (
        <div className="flex flex-wrap items-center gap-2 p-2 pl-3 bg-blue-50 border border-blue-200 rounded-md">
          <p className="grow text-sm text-blue-800">Shared with you: {describe(sharedTake)}</p>
          <ReplayButton id="shared" notes={sharedTake} label="shared recording" />
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              add(sharedTake)
              dismissSharedTake()
            }}
          >
            Keep
          </Button>
          <DismissButton />
        </div>
      )}

      <RecordControls />

      {takes.length > 0 && (
        <ul className="divide-y divide-gray-100">
          {[...takes].reverse().map((take) => (
            <TakeRow key={take.number} take={take} />
          ))}
        </ul>
      )}
    </section>
  )
}

function RecordControls() {
  const isRecording = useTakeStore((s) => s.isRecording)
  const [length, setLength] = useState(0)
  const [wasEmpty, setWasEmpty] = useState(false)

  useEffect(() => {
    if (!isRecording) return
    const timer = setInterval(() => {
      setLength(takeRecorder.getLength())
      if (takeRecorder.isFull()) stopRecording()
    }, 250)
    return () => clearInterval(timer)
  }, [isRecording])

  const handleClick = () => {
    if (isRecording) {
      setWasEmpty(!stopRecording())
    } else {
      setLength(0)
      setWasEmpty(false)
      startRecording()
    }
  }

  return (
    <div className="flex items-center gap-3">
      <Button variant={isRecording ? 'destructive' : 'outline'} onClick={handleClick}>
        {isRecording ? <Square className="fill-current" /> : <Circle className="fill-red-500 text-red-500" />}
        {isRecording ? 'Stop recording' : 'Record'}
      </Button>
      <p className="text-sm text-gray-600">
        {isRecording
          ? length > 0
            ? formatTime(length)
            : 'Play something. It starts with your first note.'
          : wasEmpty
            ? 'Nothing was played, so nothing was kept.'
            : `Your last ${MAX_SAVED_TAKES} takes are kept in this browser.`}
      </p>
    </div>
  )
}

function TakeRow({ take: { number, notes } }: { take: SavedTake }) {
  const remove = useTakeStore((s) => s.remove)
  const [isDeleting, setIsDeleting] = useState(false)
  const [link, setLink] = useState<string | null>(null)
  const [isCopied, setIsCopied] = useState(false)

  const handleShare = async () => {
    const newLink = getTakeLink(window.location.href, notes)
    try {
      await navigator.clipboard.writeText(newLink)
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), 2000)
    } catch {
      setLink(newLink) // No access to the clipboard: show it to be copied by hand
    }
  }

  const handleDelete = () => {
    if (useTakeStore.getState().replay?.id === `take-${number}`) stopReplay()
    remove(number)
  }

  return (
    <li className="py-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <p className="grow text-sm">
          <span className="font-medium">Take {number}</span>{' '}
          <span className="text-gray-500">{describe(notes)}</span>
        </p>
        {isDeleting ? (
          <>
            <Button variant="destructive" size="sm" onClick={handleDelete}>
              Delete take {number}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setIsDeleting(false)}>
              Keep it
            </Button>
          </>
        ) : (
          <>
            <ReplayButton id={`take-${number}`} notes={notes} label={`take ${number}`} />
            <Button variant="outline" size="sm" onClick={handleShare}>
              {isCopied ? 'Link copied' : 'Share'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Delete take ${number}`}
              onClick={() => setIsDeleting(true)}
            >
              <X />
            </Button>
          </>
        )}
      </div>
      {link && (
        <input
          readOnly
          value={link}
          aria-label="Link to this take"
          onFocus={(event) => event.target.select()}
          className="w-full px-2 py-1 text-xs border border-gray-300 rounded-md"
        />
      )}
    </li>
  )
}

interface ReplayButtonProps {
  id: string
  notes: TakeNote[]
  label: string
}

function ReplayButton({ id, notes, label }: ReplayButtonProps) {
  const isPlaying = useTakeStore((s) => s.replay?.id === id)
  const isRecording = useTakeStore((s) => s.isRecording)
  // It would light up keys that are not the ones to play
  const isPractising = useAppStore((s) => s.mode === 'lesson-active' || s.mode === 'song-active')

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={isRecording || isPractising}
      onClick={() => (isPlaying ? stopReplay() : startReplay({ id, notes }))}
      aria-label={`${isPlaying ? 'Stop' : 'Play'} ${label}`}
    >
      {isPlaying ? <Square className="fill-current" /> : <Play className="fill-current" />}
      {isPlaying ? 'Stop' : 'Play'}
    </Button>
  )
}

function DismissButton() {
  return (
    <Button variant="ghost" size="sm" aria-label="Dismiss" onClick={dismissSharedTake}>
      <X />
    </Button>
  )
}
