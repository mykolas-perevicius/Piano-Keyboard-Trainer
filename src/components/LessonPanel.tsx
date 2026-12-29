import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import { useLesson } from '@/hooks/useLesson'
import { keyMapper } from '@/input/KeyMapper'
import { useAppStore } from '@/store/appStore'
import { SCALE_LIST, ROOT_NOTE_OPTIONS, type ScaleId } from '@/lessons/scales'
import { LESSON_MODE_OPTIONS, type LessonMode } from '@/lessons/LessonEngine'
import { midiToNoteName } from '@/audio/midi'
import { Play, RotateCcw, X } from 'lucide-react'
import { StatsPanel } from './StatsPanel'

export function LessonPanel() {
  const {
    isActive,
    isComplete,
    targetNote,
    progress,
    startLesson,
    stopLesson,
    restartLesson,
  } = useLesson()

  // Also redraws the panel when keyMapper changes, which follows the settings
  const settings = useAppStore((s) => s.settings)
  const updateSettings = useAppStore((s) => s.updateSettings)

  const [selectedScale, setSelectedScale] = useState<ScaleId>('major')
  const [selectedRoot, setSelectedRoot] = useState<number>(60)

  const handleStart = () => {
    startLesson({ scaleId: selectedScale, rootMidi: selectedRoot, mode: settings.lessonMode })
  }

  return (
    <Card className="w-full lg:w-80 lg:shrink-0">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Scale Practice</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!isActive && !isComplete ? (
          <>
            {/* Scale Selection */}
            <div className="space-y-2">
              <Label htmlFor="scale">Scale</Label>
              <Select
                value={selectedScale}
                onValueChange={(v) => setSelectedScale(v as ScaleId)}
              >
                <SelectTrigger id="scale">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SCALE_LIST.map((scale) => (
                    <SelectItem key={scale.id} value={scale.id}>
                      {scale.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Root Note Selection */}
            <div className="space-y-2">
              <Label htmlFor="root">Root Note</Label>
              <Select
                value={String(selectedRoot)}
                onValueChange={(v) => setSelectedRoot(Number(v))}
              >
                <SelectTrigger id="root">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROOT_NOTE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.midi} value={String(opt.midi)}>
                      {opt.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Mode Selection */}
            <div className="space-y-2">
              <Label htmlFor="lesson-mode">Direction</Label>
              <Select
                value={settings.lessonMode}
                onValueChange={(v) => updateSettings({ lessonMode: v as LessonMode })}
              >
                <SelectTrigger id="lesson-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LESSON_MODE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Wrong Note Behaviour */}
            <div className="flex items-center justify-between">
              <Label htmlFor="advance-on-wrong">Move on after a wrong note</Label>
              <Switch
                id="advance-on-wrong"
                checked={settings.advanceOnWrong}
                onCheckedChange={(checked) => updateSettings({ advanceOnWrong: checked })}
              />
            </div>

            {/* Start Button */}
            <Button onClick={handleStart} className="w-full gap-2">
              <Play className="w-4 h-4" />
              Start Practice
            </Button>
          </>
        ) : (
          <>
            {/* Active Lesson Display */}
            <div className="space-y-3">
              {/* Target Note */}
              {targetNote && (
                <div className="text-center p-4 bg-green-50 rounded-lg border border-green-200">
                  <p className="text-sm text-green-700 mb-1">Play this note:</p>
                  <p className="text-4xl font-bold text-green-600">
                    {midiToNoteName(targetNote)}
                  </p>
                  {!keyMapper.isPlayable(targetNote) && (
                    <p className="text-xs text-green-700 mt-2 phone:hidden">
                      Not on your keys with this Base. Click it on the piano, or change Base.
                    </p>
                  )}
                </div>
              )}

              {/* Completion Message */}
              {isComplete && (
                <div className="text-center p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-lg font-semibold text-blue-700">
                    Lesson Complete!
                  </p>
                </div>
              )}

              {/* Progress Bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Progress</span>
                  <span>{Math.round(progress)}%</span>
                </div>
                <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              {/* Stats */}
              <StatsPanel />

              {/* Action Buttons */}
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={restartLesson}
                  className="flex-1 gap-1"
                >
                  <RotateCcw className="w-4 h-4" />
                  Restart
                </Button>
                <Button
                  variant="outline"
                  onClick={stopLesson}
                  className="flex-1 gap-1"
                >
                  <X className="w-4 h-4" />
                  Stop
                </Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
