// "Topics" in the Topic map (#5525, #5640): starts on this meeting's topics in a radial mind map, lets readers
// zoom/fan out to related topics in other meetings, browse those clips, or press "Play all" to filter Reels by topic.
import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ZoomOut } from 'lucide-react'
import { fetchReelsOverview, type MeetingMap } from '../../../api/reelMap'
import type { ReelChoice } from '../../../utils/reelChoice'
import { byTheme } from '../../../utils/reelMap'
import { buildMindMap, type TopicZoom } from '../../../utils/topicMindMap'
import PlayAll from '../PlayAll'
import { ClipPages } from './AllTowns'
import { MomentList, type RowProps } from './MomentRow'
import TopicMindMap from './TopicMindMap'

const STALE = 10 * 60_000
const fanoutBtn = 'mt-1 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-teal-300/70 bg-[#122624] px-4 text-[14px] font-bold text-teal-200 hover:bg-[#193532]'

export default function TopicsTab({ data, onChoose, ...row }: RowProps & {
  data: MeetingMap
  /** "Play all": filters Reels to every clip on this topic across meetings. */
  onChoose?: (choice: ReelChoice) => void
}) {
  const themes = byTheme(data.moments)
  const own = themes.find((t) => t.moments.some((m) => m.event_decision_id === row.currentId))
  const [zoom, setZoom] = useState<TopicZoom>(1)
  const [picked, setPicked] = useState<string | null>(null)
  const [showOtherMeetings, setShowOtherMeetings] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)

  const { data: overview } = useQuery({
    queryKey: ['reels', 'overview'],
    queryFn: fetchReelsOverview,
    staleTime: STALE,
    retry: 1,
  })

  const overviewThemes = overview?.themes ?? []
  const effectiveZoom: TopicZoom = themes.length === 0 && zoom === 1 && overviewThemes.length > 0 ? 2 : zoom
  const layout = buildMindMap(themes, overviewThemes, effectiveZoom, picked ?? own?.theme ?? themes[0]?.theme ?? null)

  if (layout.nodes.length === 0) {
    return <p className="text-[15px] text-stone-200">No topics are on record for this meeting’s clips.</p>
  }

  const selectedNode =
    layout.nodes.find((n) => n.theme === picked) ??
    (own ? layout.nodes.find((n) => n.theme === own.theme) : undefined) ??
    layout.nodes[0]!

  const meetingTheme = themes.find((t) => t.theme === selectedNode.theme) ?? null
  const totalAcrossMeetings = selectedNode.allCount ?? selectedNode.meetingCount
  const hasMoreInOtherMeetings = selectedNode.ring === 'meeting' && selectedNode.allCount !== null && selectedNode.allCount > selectedNode.meetingCount

  const handlePick = (theme: string) => {
    setPicked(theme)
    setShowOtherMeetings(false)
    requestAnimationFrame(() => headingRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
  }

  return (
    <>
      {themes.length === 0 && (
        <p className="mb-2 text-[14px] text-stone-300">
          No topics are tagged for this meeting’s clips yet. Showing topics from other meetings instead.
        </p>
      )}
      <TopicMindMap
        layout={layout}
        meetingMoments={data.moments.length}
        picked={selectedNode.theme}
        onPick={handlePick}
        onZoom={setZoom}
      />
      {effectiveZoom === 1 && layout.fanoutAvailable > 0 && (
        <button
          type="button"
          onClick={() => setZoom(2)}
          data-testid="mindmap-fanout-cta"
          className={fanoutBtn}
        >
          <ZoomOut size={16} aria-hidden="true" />
          Zoom out to related topics in other meetings (+{layout.fanoutAvailable.toLocaleString('en-US')})
        </button>
      )}
      {effectiveZoom === 3 && layout.hiddenCount > 0 && (
        <p className="mt-1 text-center text-[13px] text-stone-300">
          Showing top {layout.nodes.length} topics. Switch to All towns above to see all {(layout.nodes.length + layout.hiddenCount).toLocaleString('en-US')}.
        </p>
      )}

      <div className="mb-2 mt-5 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h4 ref={headingRef} className="scroll-mt-4 text-[15px] font-bold text-white">
            {selectedNode.ring === 'meeting' ? selectedNode.label : `${selectedNode.label}: other meetings`}
          </h4>
          {selectedNode.ring === 'meeting' && hasMoreInOtherMeetings && (
            <p className="text-[13px] text-stone-300">
              {selectedNode.meetingCount.toLocaleString('en-US')} in this meeting · {totalAcrossMeetings.toLocaleString('en-US')} across all meetings
            </p>
          )}
          {selectedNode.ring !== 'meeting' && (
            <p className="text-[13px] text-stone-300">
              {selectedNode.count.toLocaleString('en-US')} {selectedNode.count === 1 ? 'clip' : 'clips'} across meetings · newest first
            </p>
          )}
        </div>
        {onChoose && (
          <PlayAll
            count={totalAcrossMeetings}
            of={selectedNode.label}
            onPress={() => onChoose({ kind: 'theme', value: selectedNode.theme })}
          />
        )}
      </div>

      {meetingTheme ? (
        <>
          <MomentList clips={meetingTheme.moments} label={`Moments on ${selectedNode.label}`} note={null} {...row} />
          {hasMoreInOtherMeetings && !showOtherMeetings && (
            <button
              type="button"
              onClick={() => setShowOtherMeetings(true)}
              data-testid="show-other-meetings"
              className="mt-3 min-h-[44px] w-full rounded-full border border-teal-300 px-4 text-[14px] font-bold text-teal-200 hover:bg-[#16211f]"
            >
              Browse all {totalAcrossMeetings.toLocaleString('en-US')} clips on {selectedNode.label} across meetings
            </button>
          )}
          {hasMoreInOtherMeetings && showOtherMeetings && (
            <div className="mt-5">
              <h5 className="mb-2 text-[14px] font-bold text-stone-200">All meetings on {selectedNode.label}: newest first</h5>
              <ClipPages key={selectedNode.theme} theme={selectedNode.theme} label={`Clips on ${selectedNode.label} across meetings`} {...row} />
            </div>
          )}
        </>
      ) : (
        <ClipPages key={selectedNode.theme} theme={selectedNode.theme} label={`Clips on ${selectedNode.label}`} {...row} />
      )}
    </>
  )
}
