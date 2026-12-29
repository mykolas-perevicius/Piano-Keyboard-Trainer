import { midiToNoteName } from '@/audio/midi'
import { getBar, type Song, type SongNote } from '@/songs/songs'

const MAX_SHOWN = 12

/**
 * Which notes of a song were left out, or found only after a wrong key
 */
export function MissedNotes({ song, missed }: { song: Song; missed: SongNote[] }) {
  if (missed.length === 0) return <p className="text-sm text-green-700">You missed none.</p>

  const more = missed.length - MAX_SHOWN
  return (
    <div className="space-y-1" data-testid="missed-notes">
      <p className="text-sm text-gray-600">You missed these:</p>
      <ul className="flex flex-wrap justify-center gap-1">
        {missed.slice(0, MAX_SHOWN).map((note) => (
          <li key={note.start} className="px-2 py-0.5 text-xs bg-red-50 border border-red-200 rounded">
            <span className="font-semibold text-red-700">{midiToNoteName(note.midi)}</span>{' '}
            <span className="text-gray-500">bar {getBar(song, note.start)}</span>
          </li>
        ))}
        {more > 0 && <li className="px-2 py-0.5 text-xs text-gray-500">and {more} more</li>}
      </ul>
    </div>
  )
}
