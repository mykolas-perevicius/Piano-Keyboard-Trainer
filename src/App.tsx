import { useAppStore } from '@/store/appStore'
import { useKeyboardInput } from '@/hooks/useKeyboardInput'
import { Piano } from '@/components/Piano'
import { EnableAudioButton } from '@/components/EnableAudioButton'
import { ControlsBar } from '@/components/ControlsBar'
import { LessonPanel } from '@/components/LessonPanel'
import { KeyboardOverlay } from '@/components/KeyboardOverlay'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Keyboard } from 'lucide-react'
import { keyMapper } from '@/input/KeyMapper'

function App() {
  const mode = useAppStore((s) => s.mode)
  const settings = useAppStore((s) => s.settings)
  const { panic } = useKeyboardInput()
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false)

  // Sync keyMapper with settings
  useEffect(() => {
    keyMapper.setBaseMidi(settings.anchorMidi)
  }, [settings.anchorMidi])

  useEffect(() => {
    keyMapper.setNumberRowMode(settings.numberRowMode)
  }, [settings.numberRowMode])

  // Show enable audio screen if not initialized
  if (mode === 'init') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 flex items-center justify-center p-4">
        <EnableAudioButton />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100">
      <div className="container mx-auto px-4 py-6 space-y-6">
        {/* Header */}
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Piano Trainer</h1>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowKeyboardHelp(!showKeyboardHelp)}
            className="gap-1"
          >
            <Keyboard className="w-4 h-4" />
            {showKeyboardHelp ? 'Hide' : 'Show'} Keyboard
          </Button>
        </header>

        {/* Controls */}
        <ControlsBar onPanic={panic} />

        {/* Main Content */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Piano Section */}
          <div className="flex-1 w-full min-w-0 space-y-4">
            {/* Piano */}
            <div className="overflow-x-auto pb-4">
              <Piano className="min-w-max" />
            </div>

            {/* Keyboard Overlay */}
            {showKeyboardHelp && (
              <div className="bg-white rounded-lg shadow border border-gray-200 p-4">
                <h3 className="text-sm font-medium text-gray-700 mb-3">
                  Keyboard Layout
                </h3>
                <KeyboardOverlay />
              </div>
            )}
          </div>

          {/* Lesson Panel */}
          <LessonPanel />
        </div>

        {/* Footer */}
        <footer className="text-center text-sm text-gray-500 pt-4">
          <p>
            Use your keyboard: Z-/ (low), A-; (mid), Q-P (high) • Number row plays scales • Hold Space to sustain • [ ] \ ' are overlap zones
          </p>
        </footer>
      </div>
    </div>
  )
}

export default App
