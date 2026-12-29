import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { BarRange } from '@/songs/songs'

interface PartSelectProps {
  barCount: number
  part: BarRange
  onChange: (part: BarRange) => void
}

/**
 * The first and the last bar of the part of a song to loop
 */
export function PartSelect({ barCount, part, onChange }: PartSelectProps) {
  const { from, to } = part
  return (
    <div className="grid grid-cols-2 gap-2">
      <BarSelect
        id="from-bar"
        label="From bar"
        value={from}
        first={1}
        last={barCount}
        onChange={(bar) => onChange({ from: bar, to: Math.max(bar, to) })}
      />
      <BarSelect
        id="to-bar"
        label="To bar"
        value={to}
        first={from}
        last={barCount}
        onChange={(bar) => onChange({ from, to: bar })}
      />
    </div>
  )
}

interface BarSelectProps {
  id: string
  label: string
  value: number
  first: number
  last: number
  onChange: (bar: number) => void
}

function BarSelect({ id, label, value, first, last, onChange }: BarSelectProps) {
  const bars = Array.from({ length: last - first + 1 }, (_, i) => first + i)
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {bars.map((bar) => (
            <SelectItem key={bar} value={String(bar)}>
              {bar}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
