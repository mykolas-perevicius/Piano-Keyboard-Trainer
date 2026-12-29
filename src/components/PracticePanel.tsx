import { useState } from 'react'
import { Card, CardHeader } from '@/components/ui/card'
import { useAppStore } from '@/store/appStore'
import { stopLesson } from '@/lessons/lessonActions'
import { stopSong } from '@/songs/songActions'
import { stopReplay } from '@/recording/takeActions'
import { cn } from '@/lib/utils'
import { LessonPanel } from './LessonPanel'
import { SongPanel } from './SongPanel'

const TABS = [
  { id: 'scales', label: 'Scales' },
  { id: 'songs', label: 'Play along' },
] as const

type TabId = (typeof TABS)[number]['id']

export function PracticePanel() {
  const [tab, setTab] = useState<TabId>('scales')
  const mode = useAppStore((s) => s.mode)
  const isActive = mode === 'lesson-active' || mode === 'song-active'

  const handleSelect = (id: TabId) => {
    stopReplay() // The song listened to, whose stop button goes away
    // Also clears the result of a finished one
    if (tab === 'scales') stopLesson()
    else stopSong()
    setTab(id)
  }

  return (
    <Card className="w-full lg:w-80 lg:shrink-0">
      <CardHeader className="pb-4 phone:p-4">
        <div role="tablist" className="grid grid-cols-2 gap-1 p-1 bg-gray-100 rounded-lg">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              disabled={isActive && tab !== id}
              onClick={(event) => {
                if (tab !== id) handleSelect(id)
                if (event.detail > 0) event.currentTarget.blur() // As in Button
              }}
              className={cn(
                'h-9 rounded-md text-sm font-medium transition-colors disabled:opacity-40',
                tab === id ? 'bg-white shadow text-gray-900' : 'text-gray-600 hover:text-gray-900'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </CardHeader>
      {tab === 'scales' ? <LessonPanel /> : <SongPanel />}
    </Card>
  )
}
