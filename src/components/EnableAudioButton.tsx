import { Button } from '@/components/ui/button'
import { useAudio } from '@/hooks/useAudio'
import { Volume2 } from 'lucide-react'

export function EnableAudioButton() {
  const { initialize } = useAudio()

  return (
    <div className="flex flex-col items-center justify-center min-h-[300px] gap-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-gray-900">Piano Trainer</h1>
        <p className="text-gray-600">
          Learn to play scales using your computer keyboard
        </p>
      </div>

      <Button
        size="lg"
        onClick={initialize}
        className="gap-2 text-lg px-8 py-6"
      >
        <Volume2 className="w-6 h-6" />
        Enable Sound
      </Button>

      <div className="text-sm text-gray-500 max-w-md text-center">
        <p>
          Click to enable audio. Then use your keyboard to play:
        </p>
        <p className="mt-2 font-mono text-xs bg-gray-100 p-2 rounded">
          Z X C V B N M , . / → C C# D D# E F F# G G# A
        </p>
      </div>
    </div>
  )
}
