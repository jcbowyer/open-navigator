// Desktop vertical Up/Down clip navigation rail (#5643): TikTok-style stacked circular chevron buttons beside the
// reel card on desktop viewports, paired with PageUp/PageDown, ArrowUp/ArrowDown, and wheel scroll.
import { ChevronDown, ChevronUp } from 'lucide-react'

const circle =
  'grid h-12 w-12 place-items-center rounded-full border border-white/25 bg-[#3a3634] text-white shadow-md transition hover:bg-[#524c49] active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f766e] lg:focus-visible:outline-amber-300 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-[#3a3634] disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100'

export default function ReelNavRail({
  canPrevious,
  canNext,
  onPrevious,
  onNext,
}: {
  canPrevious: boolean
  canNext: boolean
  onPrevious: () => void
  onNext: () => void
}) {
  return (
    <nav aria-label="Change clip" data-testid="reel-nav-rail" className="hidden shrink-0 flex-col items-center justify-center gap-3 self-center md:flex">
      <button
        type="button"
        onClick={onPrevious}
        disabled={!canPrevious}
        aria-label="Previous clip"
        title="Previous clip (↑ or Page Up)"
        data-testid="reel-nav-prev"
        className={circle}
      >
        <ChevronUp size={24} strokeWidth={2.25} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onNext}
        disabled={!canNext}
        aria-label="Next clip"
        title="Next clip (↓ or Page Down)"
        data-testid="reel-nav-next"
        className={circle}
      >
        <ChevronDown size={24} strokeWidth={2.25} aria-hidden="true" />
      </button>
    </nav>
  )
}
