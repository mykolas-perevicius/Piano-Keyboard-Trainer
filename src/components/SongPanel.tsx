import { useState } from 'react'
import { Play, Repeat, RotateCcw, Square, Volume2, X } from 'lucide-react'
import { CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAppStore } from '@/store/appStore'
import { useSongStore } from '@/store/songStore'
import { getBarCount, getBarsOf, getPartNotes, getSong, SONGS, type BarRange, type SongId } from '@/songs/songs'
import { getScore, getStars, toTakeNotes } from '@/songs/playAlong'
import { startSong, stopSong } from '@/songs/songActions'
import { startReplay, stopReplay } from '@/recording/takeActions'
import { useTakeStore } from '@/store/takeStore'
import { keyMapper } from '@/input/KeyMapper'
import { MissedNotes } from './MissedNotes'
import { PartSelect } from './PartSelect'
import { Stars } from './Stars'

const TEMPOS = [0.5, 0.75, 1, 1.25, 1.5]
const FIRST_PART = { from: 1, to: 2 }

const describePart = ({ from, to }: BarRange) => (from === to ? `bar ${from}` : `bars ${from} to ${to}`)

export function SongPanel() {
  const mode = useAppStore((s) => s.mode)
  const tempo = useSongStore((s) => s.tempo)
  const setTempo = useSongStore((s) => s.setTempo)
  const waits = useSongStore((s) => s.waits)
  const setWaits = useSongStore((s) => s.setWaits)
  const part = useSongStore((s) => s.part)
  const setPart = useSongStore((s) => s.setPart)
  const lastRound = useSongStore((s) => s.lastRound)
  const bests = useSongStore((s) => s.bests)
  // Redraws the panel when keyMapper changes, which follows the settings
  useAppStore((s) => s.settings)

  const [selected, setSelected] = useState<SongId>('ode-to-joy')
  const song = getSong(selected)
  const notes = part ? getPartNotes(song, part) : song.notes
  const best = bests[selected]
  const isListening = useTakeStore((s) => s.replay?.id === 'song')
  const isRecording = useTakeStore((s) => s.isRecording)
  const isRunning = mode === 'song-active' || mode === 'song-complete'

  const handleSelect = (value: string) => {
    if (isListening) stopReplay()
    setSelected(value as SongId)
    if (part) setPart(FIRST_PART)
  }

  const handlePartChange = (value: BarRange | null) => {
    if (isListening) stopReplay()
    setPart(value)
  }

  const handleListen = () => {
    if (isListening) stopReplay()
    else startReplay({ id: 'song', notes: toTakeNotes(notes, song.bpm * tempo) })
  }

  return (
    <CardContent className="space-y-4">
      {!isRunning && (
        <>
          <p className="text-sm text-gray-600">
            Play each note as it lands on its key.{' '}
            {waits ? 'The song waits for you.' : 'The song keeps going, and tells you what you missed.'}
          </p>
          <div className="space-y-2">
            <Label htmlFor="song">Song</Label>
            <Select value={selected} onValueChange={handleSelect}>
              <SelectTrigger id="song">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SONGS.map(({ id, title }) => (
                  <SelectItem key={id} value={id}>
                    {title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-gray-500">
              {song.origin}
              {best !== undefined && ` • Your best: ${best}%`}
            </p>
          </div>
        </>
      )}

      {mode === 'song-active' && (
        <p className="font-medium">
          {song.title}
          {part && `, ${describePart(part)}`}
        </p>
      )}
      {mode === 'song-active' && lastRound && (
        <div className="p-3 bg-blue-50 rounded-lg border border-blue-200 text-center space-y-1">
          <p className="text-sm font-medium text-blue-700">
            Round {lastRound.number}: {lastRound.score}%
          </p>
          <MissedNotes song={song} missed={lastRound.missed} />
        </div>
      )}
      {mode === 'song-complete' && <SongResult id={selected} />}

      <div className="space-y-2">
        <Label htmlFor="tempo">Tempo</Label>
        <Select value={String(tempo)} onValueChange={(v) => setTempo(Number(v))}>
          <SelectTrigger id="tempo">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TEMPOS.map((option) => (
              <SelectItem key={option} value={String(option)}>
                {option * 100}%
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {!isRunning && (
        <>
          <div className="flex items-center justify-between">
            <Label htmlFor="song-waits">Wait for the right key</Label>
            <Switch id="song-waits" checked={waits} onCheckedChange={setWaits} />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="loop-part">Loop a part</Label>
            <Switch
              id="loop-part"
              checked={part !== null}
              onCheckedChange={(checked) => handlePartChange(checked ? FIRST_PART : null)}
            />
          </div>
          {part && <PartSelect barCount={getBarCount(song)} part={part} onChange={handlePartChange} />}
        </>
      )}

      {mode !== 'song-complete' && !notes.every(({ midi }) => keyMapper.isPlayable(midi)) && (
        <p className="text-xs text-amber-700 phone:hidden">
          Some of its notes are not on your keys with this Base. Click them on the piano, or change Base to C3.
        </p>
      )}

      {isRunning ? (
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => startSong(selected)} className="flex-1 gap-1">
            <RotateCcw className="w-4 h-4" />
            {mode === 'song-complete' ? 'Play again' : 'Restart'}
          </Button>
          <Button variant="outline" onClick={stopSong} className="flex-1 gap-1">
            <X className="w-4 h-4" />
            {mode === 'song-complete' ? 'Done' : 'Stop'}
          </Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleListen} disabled={isRecording}>
            {isListening ? <Square className="fill-current" /> : <Volume2 />}
            {isListening ? 'Stop' : 'Listen'}
          </Button>
          <Button onClick={() => startSong(selected)} className="flex-1 gap-2">
            <Play className="w-4 h-4" />
            Play along
          </Button>
        </div>
      )}
    </CardContent>
  )
}

function SongResult({ id }: { id: SongId }) {
  const run = useSongStore((s) => s.run)
  const best = useSongStore((s) => s.bests[id])
  const setPart = useSongStore((s) => s.setPart)
  const song = getSong(id)
  const { title, notes } = song
  const missed = run.missed.map((index) => notes[index])
  const bars = missed.length > 0 ? getBarsOf(song, missed) : null
  const score = getScore(run, notes.length)

  return (
    <div className="p-4 bg-blue-50 rounded-lg border border-blue-200 text-center space-y-2">
      <p className="text-lg font-semibold text-blue-700">{title}: done!</p>
      <div className="flex justify-center">
        <Stars count={getStars(score)} />
      </div>
      <p className="text-2xl font-bold text-gray-900">{score}%</p>
      <p className="text-sm text-gray-600">
        {run.timings['on-time']} on time, {run.timings.close} close, {run.timings.off} off the beat,{' '}
        {run.wrong} wrong {run.wrong === 1 ? 'key' : 'keys'}
      </p>
      <p className="text-xs text-gray-500">
        Longest run of right notes: {run.bestStreak}
        {best !== undefined && ` • Your best: ${best}%`}
      </p>
      <MissedNotes song={song} missed={missed} />
      {bars && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setPart(bars)
            startSong(id)
          }}
        >
          <Repeat />
          Practise {describePart(bars)}
        </Button>
      )}
    </div>
  )
}
