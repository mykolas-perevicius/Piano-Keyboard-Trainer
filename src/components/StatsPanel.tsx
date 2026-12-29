import { useLessonStats, usePersonalBest } from '@/store/lessonStore'
import { calculateAccuracy, getPerformanceRating } from '@/lessons/LessonEngine'

export function StatsPanel() {
  const stats = useLessonStats()
  const personalBest = usePersonalBest()
  const accuracy = calculateAccuracy(stats.correct, stats.wrong)
  const rating = getPerformanceRating(accuracy)

  return (
    <div className="grid grid-cols-2 gap-3 text-center">
      {/* Accuracy */}
      <div className="p-3 bg-gray-50 rounded-lg">
        <p className="text-2xl font-bold text-gray-900">{accuracy}%</p>
        <p className="text-xs text-gray-500">Accuracy</p>
      </div>

      {/* Streak */}
      <div className="p-3 bg-gray-50 rounded-lg">
        <p className="text-2xl font-bold text-gray-900">
          {stats.streak}
          <span className="text-sm text-gray-400 ml-1">/ {stats.bestStreak}</span>
        </p>
        <p className="text-xs text-gray-500">Streak / Best</p>
      </div>

      {/* Correct/Wrong */}
      <div className="p-3 bg-green-50 rounded-lg">
        <p className="text-2xl font-bold text-green-600">{stats.correct}</p>
        <p className="text-xs text-green-700">Correct</p>
      </div>

      <div className="p-3 bg-red-50 rounded-lg">
        <p className="text-2xl font-bold text-red-600">{stats.wrong}</p>
        <p className="text-xs text-red-700">Wrong</p>
      </div>

      {/* Rating */}
      {stats.correct + stats.wrong > 0 && (
        <div className="col-span-2 p-2 bg-blue-50 rounded-lg">
          <p className="text-sm font-medium text-blue-700">{rating}</p>
        </div>
      )}

      {/* Personal best for this scale and root, from completed lessons */}
      {personalBest && (
        <div className="col-span-2 p-2 bg-gray-50 rounded-lg">
          <p className="text-sm font-medium text-gray-900">
            {personalBest.accuracy}% accuracy, streak of {personalBest.bestStreak}
          </p>
          <p className="text-xs text-gray-500">Personal best for this scale</p>
        </div>
      )}
    </div>
  )
}
