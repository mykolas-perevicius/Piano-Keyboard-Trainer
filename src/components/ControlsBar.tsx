import { useAppStore } from '@/store/appStore'
import { audioEngine, type Sound } from '@/audio/AudioEngine'
import { keyMapper } from '@/input/KeyMapper'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { MidiButton } from './MidiButton'
import { Volume2, VolumeX, Square } from 'lucide-react'
import type { NumberRowMode } from '@/input/keymaps'

// Common base note options (white keys for cleaner starting points)
const BASE_NOTE_OPTIONS = [
  { midi: 36, label: 'C2' },
  { midi: 48, label: 'C3' },
  { midi: 60, label: 'C4' },
  { midi: 72, label: 'C5' },
]

// Number row mode options
const NUMBER_ROW_MODE_OPTIONS: { value: NumberRowMode; label: string; description: string }[] = [
  { value: 'pentatonic', label: 'Penta', description: 'Always sounds good' },
  { value: 'major', label: 'Major', description: 'Full major scale' },
  { value: 'octave', label: 'Octave', description: 'Extends chromatic range' },
]

interface ControlsBarProps {
  onPanic: () => void
}

export function ControlsBar({ onPanic }: ControlsBarProps) {
  const settings = useAppStore((s) => s.settings)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const setOctaveShift = useAppStore((s) => s.setOctaveShift)

  const handleVolumeChange = (value: number[]) => {
    const volume = value[0]
    updateSettings({ volume })
    audioEngine.setVolume(volume)
  }

  const handleSoundChange = (value: string) => {
    const waveform = value as Sound
    updateSettings({ waveform })
    audioEngine.setSound(waveform)
  }

  const handleBaseNoteChange = (value: string) => {
    const anchorMidi = parseInt(value, 10)
    // Before the settings, so that the key labels redraw with the new mapping
    keyMapper.setBaseMidi(anchorMidi)
    updateSettings({ anchorMidi })
    // Show the keys that the keyboard now plays
    setOctaveShift(0)
  }

  const handleNumberRowModeChange = (value: string) => {
    const numberRowMode = value as NumberRowMode
    keyMapper.setNumberRowMode(numberRowMode)
    updateSettings({ numberRowMode })
  }

  return (
    <div className="flex flex-wrap items-center gap-6 phone:gap-x-4 phone:gap-y-3 p-4 phone:p-3 bg-white rounded-lg shadow border border-gray-200">
      {/* Volume Control */}
      <div className="flex items-center gap-3 min-w-[200px] phone:min-w-0 phone:grow">
        {settings.volume > 0 ? (
          <Volume2 className="w-5 h-5 text-gray-600" />
        ) : (
          <VolumeX className="w-5 h-5 text-gray-600" />
        )}
        <Slider
          value={[settings.volume]}
          onValueChange={handleVolumeChange}
          max={1}
          step={0.05}
          className="w-32 phone:w-full phone:min-w-20"
        />
        <span className="text-sm text-gray-600 w-10">
          {Math.round(settings.volume * 100)}%
        </span>
      </div>

      {/* Sound Select */}
      <div className="flex items-center gap-2">
        <Label htmlFor="waveform" className="text-sm text-gray-600">
          Sound
        </Label>
        <Select value={settings.waveform} onValueChange={handleSoundChange}>
          <SelectTrigger id="waveform" className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="piano">Piano</SelectItem>
            <SelectItem value="triangle">Soft</SelectItem>
            <SelectItem value="sine">Pure</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Base Note Select - like the two below, about the computer keyboard only */}
      <div className="flex items-center gap-2 phone:hidden">
        <Label htmlFor="base-note" className="text-sm text-gray-600">
          Base
        </Label>
        <Select
          value={settings.anchorMidi.toString()}
          onValueChange={handleBaseNoteChange}
        >
          <SelectTrigger id="base-note" className="w-20">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BASE_NOTE_OPTIONS.map((opt) => (
              <SelectItem key={opt.midi} value={opt.midi.toString()}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Number Row Mode Select */}
      <div className="flex items-center gap-2 phone:hidden">
        <Label htmlFor="number-row" className="text-sm text-gray-600">
          123
        </Label>
        <Select
          value={settings.numberRowMode}
          onValueChange={handleNumberRowModeChange}
        >
          <SelectTrigger id="number-row" className="w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {NUMBER_ROW_MODE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Label Toggles */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Switch
            id="note-labels"
            checked={settings.showNoteLabels}
            onCheckedChange={(checked) =>
              updateSettings({ showNoteLabels: checked })
            }
          />
          <Label htmlFor="note-labels" className="text-sm text-gray-600">
            Notes
          </Label>
        </div>

        <div className="flex items-center gap-2 phone:hidden">
          <Switch
            id="key-labels"
            checked={settings.showKeyLabels}
            onCheckedChange={(checked) =>
              updateSettings({ showKeyLabels: checked })
            }
          />
          <Label htmlFor="key-labels" className="text-sm text-gray-600">
            Keys
          </Label>
        </div>
      </div>

      <MidiButton />

      {/* Panic Button */}
      <Button
        variant="outline"
        size="sm"
        onClick={onPanic}
        className="ml-auto gap-1 text-red-600 hover:text-red-700 hover:bg-red-50"
      >
        <Square className="w-4 h-4 fill-current" />
        Stop All
      </Button>
    </div>
  )
}
