// Zoomable radial topic mind map (#5640): starts on this meeting's topics at the center (zoom 1) and lets readers
// zoom/fan out along civic branches to related topics in other meetings (zoom 2) or all topics across towns (zoom 3).
// Circles are real <button>s so every node is accessible by keyboard and touch, matching OfficialWeb.tsx.
import { ZoomIn, ZoomOut } from 'lucide-react'
import ChartFrame, { Swatch, type LegendItem } from '../../chart/ChartFrame'
import { MAX_RELATED, type MindMapLayout, type MindMapNode, type TopicZoom } from '../../../utils/topicMindMap'
import { BUBBLE, BUBBLE_ON, DARK_FRAME, TIE } from './mapColors'

const ZOOM_LABELS: Record<TopicZoom, string> = {
  1: 'This meeting',
  2: 'Related topics',
  3: 'All topics',
}

function canvasHeight(zoom: TopicZoom, meetingCount: number): number {
  const extra = meetingCount >= 5 ? 50 : 0
  if (zoom === 1) return (meetingCount >= 4 ? 300 : 250) + extra
  if (zoom === 2) return 390 + extra
  return 470 + extra
}

function titleFor(layout: MindMapLayout, meetingMoments: number): string {
  const meetingCount = layout.nodes.filter((n) => n.ring === 'meeting').length
  if (layout.zoom === 1) {
    if (meetingCount === 0) return 'No topics tagged in this meeting'
    return meetingCount === 1
      ? `1 topic in this meeting (${meetingMoments.toLocaleString('en-US')} ${meetingMoments === 1 ? 'moment' : 'moments'})`
      : `${meetingCount} topics in this meeting (${meetingMoments.toLocaleString('en-US')} moments)`
  }
  const fanned = layout.nodes.length - meetingCount
  if (layout.zoom === 2) {
    if (meetingCount === 0) return `${fanned} ${fanned === 1 ? 'topic' : 'topics'} in other meetings`
    return `This meeting + ${fanned} related ${fanned === 1 ? 'topic' : 'topics'} in other meetings`
  }
  return `Zoomed out: ${layout.nodes.length} topics across meetings`
}

function Legend({ zoom, meetingCount, hasSelection }: { zoom: TopicZoom; meetingCount: number; hasSelection: boolean }) {
  const items: LegendItem[] = [
    ...(meetingCount > 0 ? [{ key: 'meeting', label: 'In this meeting', color: BUBBLE, shape: 'dot' as const }] : []),
    ...(hasSelection ? [{ key: 'picked', label: 'Selected topic', color: BUBBLE_ON, shape: 'dot' as const }] : []),
  ]
  return (
    <ul aria-label="Legend" className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
      {items.map((it) => (
        <li key={it.key} className="inline-flex items-center gap-1.5">
          <Swatch item={it} />
          {it.label}
        </li>
      ))}
      {zoom >= 2 && (
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-[11px] w-[11px] shrink-0 rounded-full border-2 border-dashed" style={{ borderColor: TIE }} />
          Other meetings (tap to explore)
        </li>
      )}
    </ul>
  )
}

function nodeLabelAbove(node: MindMapNode, meetingCount: number): boolean {
  if (node.ring === 'meeting' && meetingCount > 1) return node.y < 45
  return node.y < 32
}

export default function TopicMindMap({
  layout,
  meetingMoments,
  picked,
  onPick,
  onZoom,
}: {
  layout: MindMapLayout
  meetingMoments: number
  picked: string | null
  onPick: (theme: string) => void
  onZoom: (zoom: TopicZoom) => void
}) {
  const { zoom, nodes, edges, fanoutAvailable } = layout
  const meetingCount = nodes.filter((n) => n.ring === 'meeting').length
  const hasOtherRing = nodes.some((n) => n.ring === 'other')
  const pos = new Map(nodes.map((n) => [n.theme, n]))
  const maxZoom: TopicZoom = fanoutAvailable > MAX_RELATED ? 3 : fanoutAvailable > 0 ? 2 : 1
  const minZoom: TopicZoom = meetingCount === 0 && fanoutAvailable > 0 ? 2 : 1
  const canZoomOut = zoom < maxZoom
  const canZoomIn = zoom > minZoom

  const zoomBtn = (active: boolean, disabled = false) =>
    `min-h-[44px] rounded-full px-3 text-[13px] font-bold transition motion-reduce:transition-none ${
      active
        ? 'bg-[#0f766e] text-white'
        : disabled
          ? 'cursor-not-allowed text-stone-500'
          : 'text-stone-200 hover:bg-[#1d2b29]'
    }`

  return (
    <ChartFrame
      title={titleFor(layout, meetingMoments)}
      titleAs="h3"
      legend={<Legend zoom={zoom} meetingCount={meetingCount} hasSelection={Boolean(picked)} />}
      {...DARK_FRAME}
    >
      {/* Tactile zoom bar: 3 zoom stages + Zoom in / Zoom out buttons */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Topic map zoom level" className="inline-flex flex-1 items-center gap-1 rounded-full bg-[#16211f] p-1">
          {([1, 2, 3] as const).map((level) => {
            const disabled =
              (level === 1 && meetingCount === 0) ||
              (level === 2 && fanoutAvailable === 0) ||
              (level === 3 && fanoutAvailable <= MAX_RELATED)
            return (
              <button
                key={level}
                type="button"
                disabled={disabled}
                aria-pressed={zoom === level}
                data-testid={`mindmap-zoom-${level}`}
                onClick={() => onZoom(level)}
                className={`flex-1 whitespace-nowrap ${zoomBtn(zoom === level, disabled)}`}
              >
                {ZOOM_LABELS[level]}
              </button>
            )
          })}
        </div>
        <div className="inline-flex items-center gap-1" role="group" aria-label="Zoom controls">
          <button
            type="button"
            disabled={!canZoomIn}
            onClick={() => onZoom((zoom - 1) as TopicZoom)}
            aria-label={canZoomIn ? `Zoom in to ${ZOOM_LABELS[(zoom - 1) as TopicZoom]}` : 'Zoom in'}
            data-testid="mindmap-zoom-in"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#2c3a38] bg-[#16211f] text-teal-200 hover:bg-[#1d2b29] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomIn size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!canZoomOut}
            onClick={() => onZoom((zoom + 1) as TopicZoom)}
            aria-label={canZoomOut ? `Zoom out to ${ZOOM_LABELS[(zoom + 1) as TopicZoom]}` : 'Zoom out'}
            data-testid="mindmap-zoom-out"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#2c3a38] bg-[#16211f] text-teal-200 hover:bg-[#1d2b29] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomOut size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Radial mind-map canvas */}
      <div
        data-testid="topic-mind-map"
        data-zoom={zoom}
        className="relative my-3 overflow-hidden rounded-2xl border border-[#2c3a38] bg-[radial-gradient(circle_at_50%_50%,#1b3b37_0%,#13211f_55%,#0f1a19_100%)] transition-[height] duration-300 motion-reduce:transition-none"
        style={{ height: canvasHeight(zoom, meetingCount) }}
      >
        <div className="absolute inset-x-[54px] inset-y-[58px] mx-auto max-w-[460px]">
          {/* Subtle orbital rings & mind-map connector branches */}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
            {zoom >= 2 && (
              <ellipse cx="50" cy="50" rx={zoom === 2 ? 38 : 32} ry={zoom === 2 ? 37 : 30} fill="none" stroke="#2c3a38" strokeWidth="1" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
            )}
            {zoom === 3 && hasOtherRing && (
              <ellipse cx="50" cy="50" rx="45" ry="44" fill="none" stroke="#23302e" strokeWidth="1" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
            )}
            {edges.map((e) => {
              const a = pos.get(e.from)
              const b = pos.get(e.to)
              if (!a || !b) return null
              const lit = picked === e.from || picked === e.to
              const mx = (a.x + b.x) / 2
              const my = (a.y + b.y) / 2
              // Gentle organic curve outward from center for mind-map feel
              const cx = mx + (mx - 50) * 0.12
              const cy = my + (my - 50) * 0.12
              return (
                <path
                  key={e.key}
                  d={`M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`}
                  fill="none"
                  stroke={lit ? TIE : '#41615c'}
                  strokeWidth={lit ? 2.4 : e.relation === 'same-family' ? 1.8 : 1.3}
                  strokeDasharray={e.relation === 'other' ? '3 3' : undefined}
                  strokeOpacity={lit ? 0.95 : picked ? 0.28 : 0.55}
                  vectorEffect="non-scaling-stroke"
                  className="transition-[stroke-opacity,stroke] duration-200 motion-reduce:transition-none"
                />
              )
            })}
          </svg>

          {/* Interactive topic nodes */}
          {nodes.map((node) => {
            const on = node.theme === picked
            const isMeeting = node.ring === 'meeting'
            const above = nodeLabelAbove(node, meetingCount)
            const ringStyle = on
              ? { background: BUBBLE_ON, borderColor: '#fef08a', color: '#1c1917' }
              : isMeeting
                ? { background: BUBBLE, borderColor: '#5eead4', color: '#ffffff' }
                : { background: '#122624', borderColor: TIE, color: '#ccfbf1' }

            return (
              <button
                key={node.theme}
                type="button"
                onClick={() => onPick(node.theme)}
                aria-pressed={on}
                aria-label={`${node.label}: ${node.count.toLocaleString('en-US')} ${node.count === 1 ? 'clip' : 'clips'}${isMeeting ? ' in this meeting' : ' across other meetings'}`}
                data-testid="mindmap-node"
                data-ring={node.ring}
                style={{ left: `${node.x}%`, top: `${node.y}%` }}
                className="group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer border-0 bg-transparent p-0 focus:outline-none"
              >
                <span
                  style={{ width: node.size, height: node.size, ...ringStyle }}
                  className={`grid place-items-center rounded-full border-2 text-sm font-extrabold tabular-nums shadow-md transition-transform duration-200 group-hover:scale-110 group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-amber-300 motion-reduce:transition-none ${
                    !isMeeting && !on ? 'border-dashed' : ''
                  }`}
                >
                  {node.count.toLocaleString('en-US')}
                </span>
                <span
                  className={`pointer-events-none absolute left-1/2 w-[98px] -translate-x-1/2 rounded bg-[#0f1a19]/85 px-1 py-0.5 text-center text-[11.5px] font-semibold leading-tight ${
                    above ? 'bottom-full mb-1' : 'top-full mt-1'
                  } ${on ? 'text-amber-300' : isMeeting ? 'text-white' : 'text-teal-100'}`}
                >
                  {node.label}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </ChartFrame>
  )
}
