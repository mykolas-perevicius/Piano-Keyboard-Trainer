import { useState } from 'react'
import { Play, RotateCcw, X } from 'lucide-react'
import { CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAppStore } from '@/store/appStore'
import { useSongStore } from '@/store/songStore'
import { getSong, SONGS, type SongId } from '@/songs/songs'
import { getScore, getStars } from '@/songs/playAlong'
import { startSong, stopSong } from '@/songs/songActions'
import { keyMapper } from '@/input/KeyMapper'
import { Stars } from './Stars'

const TEMPOS = [0.5, 0.75, 1, 1.25, 1.5]

export function SongPanel() {
  const mode = useAppStore((s) => s.mode)
  const tempo = useSongStore((s) => s.tempo)
  const setTempo = useSongStore((s) => s.setTempo)
  const bests = useSongStore((s) => s.bests)
  // Redraws the panel when keyMapper changes, which follows the settings
  useAppStore((s) => s.settings)

  const [selected, setSelected] = useState<SongId>('ode-to-joy')
  const song = getSong(selected)
  const best = bests[selected]
  const isRunning = mode === 'song-active' || mode === 'song-complete'

  return (
    <CardContent className="space-y-4">
      {!isRunning && (
        <>
          <p className="text-sm text-gray-600">
            Play each note as it lands on its key. The song waits for you.
          </p>
          <div className="space-y-2">
            <Label htmlFor="song">Song</Label>
            <Select value={selected} onValueChange={(v) => setSelected(v as SongId)}>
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

      {mode === 'song-active' && <p className="font-medium">{song.title}</p>}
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

      {mode !== 'song-complete' && !song.notes.every(({ midi }) => keyMapper.isPlayable(midi)) && (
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
        <Button onClick={() => startSong(selected)} className="w-full gap-2">
          <Play className="w-4 h-4" />
          Play along
        </Button>
      )}
    </CardContent>
  )
}

function SongResult({ id }: { id: SongId }) {
  const run = useSongStore((s) => s.run)
  const best = useSongStore((s) => s.bests[id])
  const { title, notes } = getSong(id)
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
    </div>
  )
}
