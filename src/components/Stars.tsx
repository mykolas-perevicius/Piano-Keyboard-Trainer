import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Stars({ count }: { count: 1 | 2 | 3 }) {
  return (
    <div className="flex gap-1" role="img" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((star) => (
        <Star
          key={star}
          className={cn('w-6 h-6', star <= count ? 'fill-amber-400 text-amber-400' : 'text-gray-400')}
        />
      ))}
    </div>
  )
}
