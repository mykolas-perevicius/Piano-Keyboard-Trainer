import { Plug } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMidiStore } from '@/store/midiStore'
import type { MidiDevice, MidiStatus } from '@/input/MidiInput'

const PROBLEMS: Partial<Record<MidiStatus, string>> = {
  unsupported:
    "This browser can't use MIDI keyboards. Chrome, Edge and Firefox can on a computer, and Chrome on Android.",
  denied: "The browser was not allowed to use MIDI. Allow it in this site's settings, then try again.",
  failed: 'The browser could not start MIDI. Check the cable, then try again.',
}

const describe = ({ name, isBusy }: MidiDevice) =>
  isBusy ? `${name} (in use by another program)` : name

/**
 * Connects MIDI keyboards. The browser is only asked for them on a click.
 */
export function MidiButton() {
  const status = useMidiStore((s) => s.status)
  const devices = useMidiStore((s) => s.devices)
  const connect = useMidiStore((s) => s.connect)
  const problem = PROBLEMS[status]

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0" role="status" aria-label="MIDI keyboard">
      {status === 'on' ? (
        <p className="flex items-center gap-2 text-sm text-gray-600">
          <Plug className={devices.length > 0 ? 'w-4 h-4 shrink-0 text-green-600' : 'w-4 h-4 shrink-0'} />
          {devices.length > 0 ? devices.map(describe).join(', ') : 'Plug in your MIDI keyboard'}
        </p>
      ) : (
        <Button variant="outline" size="sm" onClick={connect} disabled={status === 'connecting'}>
          <Plug />
          {status === 'connecting' ? 'Connecting…' : 'Connect MIDI keyboard'}
        </Button>
      )}
      {problem && <p className="text-xs text-amber-700">{problem}</p>}
    </div>
  )
}
