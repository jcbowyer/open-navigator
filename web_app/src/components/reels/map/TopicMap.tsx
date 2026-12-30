// The Topic map of Reels (#5525, #5718): this meeting's clips by place, official, topic and time, plus reversible
// 3-way geographic scope (This meeting | This town | All towns) and Date Zoom (±30d / ±90d / ±180d / All dates)
// persisted across tabs. A moment pressed here plays in Reels, and "Play all" makes a topic, place, state, or meeting
// the list it plays (#5589). From 1,024 px the timeline stays in view on the left for one meeting.
import { useEffect, useId, useRef, useState } from 'react'
import { ChevronLeft, Minus, Plus } from 'lucide-react'
import { useMediaQuery } from '../../../hooks/useMediaQuery'
import { formatDateOnly } from '../../../lib/dates'
import { formatTimestamp } from '../../../lib/timestamp'
import { numbered } from '../../../utils/meetingTrack'
import { CLIP_DATE, REELS_WIDE, reelFromClip, type Reel } from '../../../utils/reels'
import { reelKey, type ReelChoice } from '../../../utils/reelChoice'
import {
  DATE_ZOOM_LABEL,
  DATE_ZOOM_STEPS,
  dateWindow,
  describeDateWindow,
  isIsoDate,
  narrowDateZoom,
  widenDateZoom,
  type DateZoom,
  type MapScope,
} from '../../../utils/reelDateZoom'
import { MAP_TAB_LABEL, MAP_TABS, moments, type MapTab } from '../../../utils/reelMap'
import NeutralLineNote from '../../NeutralLineNote'
import LoadError from '../../loading/LoadError'
import PanelSkeleton from '../../loading/PanelSkeleton'
import MeetingTrack from '../MeetingTrack'
import PlayAll from '../PlayAll'
import { useMeetingMap } from '../useMeetingMap'
import { useSheet } from '../useSheet'
import AllTowns from './AllTowns'
import { DARK_LOADING } from './mapColors'
import OfficialsTab from './OfficialsTab'
import PlacesTab from './PlacesTab'
import { TAB_ICON } from './tabIcons'
import TimelineTab from './TimelineTab'
import TopicsTab from './TopicsTab'

const scopeBtn = (on: boolean) =>
  `min-h-[44px] flex-1 rounded-full px-3 text-sm font-bold transition-colors motion-reduce:transition-none ${
    on ? 'bg-[#0f766e] text-white' : 'text-stone-200 hover:bg-[#1d2b29]'
  }`

export default function TopicMap({ reel, tab, onTab, onClose, onPlay, onChoose, choice = null, startAll = false }: {
  /** The clip the reader was on. */
  reel: Reel
  tab: MapTab
  onTab: (tab: MapTab) => void
  onClose: () => void
  onPlay: (reel: Reel) => void
  /** "Play all": this becomes the list Reels plays. */
  onChoose: (choice: ReelChoice) => void
  /** What Reels plays now. */
  choice?: ReelChoice | null
  /** Opens on All towns, where another topic, place or state is chosen. */
  startAll?: boolean
}) {
  const titleId = useId()
  const wide = useMediaQuery(REELS_WIDE)
  const { panel } = useSheet(onClose)
  // M closes the map as it opened it. The sheet keeps its keys from the page, so this listens beside it.
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (reelKey(e) === 'map') close.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])
  // The page under the map doesn't scroll, so its light scrollbar isn't beside the dark sheet (#5623).
  useEffect(() => {
    const page = document.documentElement.style
    const before = page.overflow
    page.overflow = 'hidden'
    return () => {
      page.overflow = before
    }
  }, [])

  const [scope, setScope] = useState<MapScope>(startAll ? 'all' : 'meeting')
  const [dateZoom, setDateZoom] = useState<DateZoom>(startAll ? 'all' : 'meeting')
  const [meetingId, setMeetingId] = useState(reel.meetingId)
  const { data, isPending, isError, refetch } = useMeetingMap(meetingId)
  const body = useRef<HTMLDivElement>(null)
  // A new tab, meeting, scope, or date zoom starts at its top.
  useEffect(() => {
    body.current?.scrollTo?.({ top: 0 })
  }, [tab, scope, dateZoom, meetingId])

  const head = data ? reelFromClip(data.moments[0]!) : null
  const town = head?.townName || reel.townName || 'this place'
  const townId = data?.meeting.jurisdiction_id ?? reel.jurisdictionId ?? null
  const anchorDate = data?.meeting.meeting_date ?? reel.date ?? null
  const hasAnchorDate = isIsoDate(anchorDate)

  const selectScope = (next: MapScope) => {
    setScope(next)
    if (next === 'meeting') {
      setDateZoom('meeting')
    } else if (dateZoom === 'meeting') {
      setDateZoom(hasAnchorDate ? '90d' : 'all')
    }
  }

  const selectDateZoom = (next: DateZoom) => {
    setDateZoom(next)
    if (next === 'meeting') {
      setScope('meeting')
    } else if (scope === 'meeting') {
      setScope(townId ? 'town' : 'all')
    }
  }

  const isSingleMeeting = scope === 'meeting'
  const windowBounds = dateWindow(anchorDate, dateZoom)
  const windowDesc = describeDateWindow(anchorDate, dateZoom)

  // Beside the timeline, the Timeline tab has nothing more to show: the map takes its place.
  const split = wide && isSingleMeeting
  const open = split && tab === 'timeline' ? 'map' : tab
  const tabs = MAP_TABS.filter((t) => !(split && t === 'timeline'))
  const jump = numbered(data?.moments ?? [])
  const row = { currentId: reel.id, onPlay }
  // The line of marks and its times, where the timeline isn't in view. A short phone has the line at the end of the tab, so
  // the tab keeps its room.
  const jumps = !split && isSingleMeeting && open !== 'timeline' && jump.length > 1
  const low = useMediaQuery('(max-height: 740px)')
  // The picture of officials needs the room too, on any phone (#5623).
  const short = low || open === 'officials'
  const track = jumps && <MeetingTrack moments={jump} currentId={reel.id} onPlay={onPlay} touch lead="Jump to a moment" current="The clip you were on" className={short ? 'mt-6' : undefined} />

  let shown: React.ReactNode
  if (!isSingleMeeting) {
    shown = (
      <AllTowns
        tab={open}
        scope={scope}
        townId={townId}
        townLabel={town}
        fromDate={windowBounds.from_date}
        toDate={windowBounds.to_date}
        windowLabel={windowDesc}
        onTown={(id) => {
          setMeetingId(id)
          setScope('meeting')
          setDateZoom('meeting')
          // The row pressed goes with its list: the keyboard stays in the map.
          panel.current?.focus()
        }}
        onChoose={onChoose}
        choice={choice}
        {...row}
      />
    )
  } else if (isPending) shown = <PanelSkeleton className={DARK_LOADING} what="this meeting" minHeight={320} />
  else if (isError) shown = <LoadError className="!text-stone-200" what="this meeting’s clips" onRetry={() => void refetch()} />
  else if (!data) shown = <p className="text-[15px] text-stone-200">There are no clips from this meeting.</p>
  else if (open === 'officials') shown = <OfficialsTab key={meetingId} data={data} town={town} {...row} />
  else if (open === 'topics') shown = <TopicsTab key={meetingId} data={data} onChoose={onChoose} {...row} />
  else if (open === 'timeline') shown = <TimelineTab data={data} {...row} />
  else shown = <PlacesTab key={meetingId} data={data} town={town} listed={split} {...row} />

  return (
    <div className="fixed inset-0 z-[70] flex justify-center bg-black/70 md:items-center md:p-6" onClick={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-testid="topic-map"
        onClick={(e) => e.stopPropagation()}
        className={`flex h-[100dvh] w-full flex-col bg-[#0f1716] text-white [color-scheme:dark] [scrollbar-color:#4b5f5b_transparent] focus:outline-none md:h-[min(860px,calc(100dvh-48px))] md:rounded-2xl md:shadow-2xl ${split ? 'max-w-[1000px] xl:max-w-[1240px]' : 'max-w-[680px]'}`}
      >
        <div className="shrink-0 border-b border-[#2c3a38] px-4 pb-3 pt-2">
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="-ml-2 inline-flex min-h-[44px] items-center gap-1 rounded-full px-2 text-[15px] font-bold text-teal-200 hover:bg-[#1d2b29]">
              <ChevronLeft size={20} aria-hidden="true" />Back to Reels
            </button>
            <h2 id={titleId} className="ml-auto text-lg font-bold">Topic map</h2>
          </div>

          {/* 3-way geographic scope (#5718) */}
          <div role="group" aria-label="Which clips" className="mt-1 flex gap-1 rounded-full bg-[#16211f] p-1 md:max-w-md" data-testid="map-scope-group">
            <button type="button" aria-pressed={scope === 'meeting'} onClick={() => selectScope('meeting')} data-testid="scope-meeting" className={scopeBtn(scope === 'meeting')}>
              This meeting
            </button>
            {townId && (
              <button type="button" aria-pressed={scope === 'town'} onClick={() => selectScope('town')} data-testid="scope-town" className={scopeBtn(scope === 'town')}>
                This town
              </button>
            )}
            <button type="button" aria-pressed={scope === 'all'} onClick={() => selectScope('all')} data-testid="scope-all" className={scopeBtn(scope === 'all')}>
              All towns
            </button>
          </div>

          {/* Reversible Date Zoom centered on current meeting date (#5718) */}
          {hasAnchorDate && (
            <div role="group" aria-label="Date range" className="mt-2 flex flex-wrap items-center gap-1.5" data-testid="map-date-zoom">
              <button
                type="button"
                onClick={() => selectDateZoom(narrowDateZoom(dateZoom))}
                disabled={dateZoom === 'meeting'}
                aria-label="Narrow date range"
                data-testid="date-zoom-narrow"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[#3a4b48] bg-[#16211f] px-3 text-xs font-bold text-teal-200 hover:bg-[#1d2b29] disabled:cursor-default disabled:opacity-45"
              >
                <Plus size={14} aria-hidden="true" />
                Narrow
              </button>
              <button
                type="button"
                onClick={() => selectDateZoom(widenDateZoom(dateZoom))}
                disabled={dateZoom === 'all'}
                aria-label="Widen date range"
                data-testid="date-zoom-widen"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[#3a4b48] bg-[#16211f] px-3 text-xs font-bold text-teal-200 hover:bg-[#1d2b29] disabled:cursor-default disabled:opacity-45"
              >
                <Minus size={14} aria-hidden="true" />
                Wider
              </button>
              <div className="flex flex-1 gap-1 overflow-x-auto py-0.5 [scrollbar-width:none]">
                {DATE_ZOOM_STEPS.map((step) => {
                  const active = dateZoom === step
                  return (
                    <button
                      key={step}
                      type="button"
                      aria-pressed={active}
                      onClick={() => selectDateZoom(step)}
                      data-testid={`date-zoom-${step}`}
                      className={`min-h-[44px] shrink-0 rounded-full px-2.5 text-xs font-bold transition-colors motion-reduce:transition-none ${
                        active ? 'bg-[#134e4a] text-white' : 'bg-[#16211f] text-stone-300 hover:bg-[#1d2b29]'
                      }`}
                    >
                      {DATE_ZOOM_LABEL[step]}
                    </button>
                  )
                })}
              </div>
              <span className="w-full text-xs text-stone-300" data-testid="date-zoom-summary">{windowDesc}</span>
            </div>
          )}

          {isSingleMeeting && data && (
            <div className="mt-2 flex items-center gap-2">
              <select
                aria-label="Meeting"
                value={meetingId}
                onChange={(e) => setMeetingId(Number(e.target.value))}
                data-testid="map-meeting"
                className="min-h-[44px] w-full min-w-0 rounded-lg border border-[#44524f] bg-[#16211f] px-3 text-[15px] font-semibold text-white"
              >
                {!data.town_meetings.some((m) => m.event_meeting_id === meetingId) && (
                  <option value={meetingId}>{[head?.place, formatDateOnly(data.meeting.meeting_date, CLIP_DATE)].filter(Boolean).join(' · ')}</option>
                )}
                {data.town_meetings.map((m) => (
                  <option key={m.event_meeting_id} value={m.event_meeting_id}>
                    {[head?.place, formatDateOnly(m.meeting_date, CLIP_DATE) ?? 'No date', m.body_name, moments(m.moments)].filter(Boolean).join(' · ')}
                  </option>
                ))}
              </select>
              <PlayAll count={data.moments.length} of="this meeting, in order" onPress={() => onChoose({ kind: 'meeting', value: String(meetingId) })} />
            </div>
          )}

          <nav aria-label="Topic map" className="mt-2 grid auto-cols-fr grid-flow-col gap-1">
            {tabs.map((t) => {
              const Icon = TAB_ICON[t]
              const on = t === open
              return (
                <button key={t} type="button" onClick={() => onTab(t)} aria-current={on ? 'true' : undefined} className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-lg text-[13px] font-bold ${on ? 'bg-[#134e4a] text-white' : 'text-stone-300 hover:bg-[#1d2b29]'}`}>
                  <Icon size={18} aria-hidden="true" />{MAP_TAB_LABEL[t]}
                </button>
              )
            })}
          </nav>
        </div>
        <div className="flex min-h-0 flex-1">
          {split && data && (
            <section aria-label="Meeting timeline" className="w-[400px] shrink-0 overflow-y-auto overscroll-contain border-r border-[#2c3a38] p-4" tabIndex={0}>
              <TimelineTab data={data} {...row} />
            </section>
          )}
          <div ref={body} className="min-w-0 flex-1 overflow-y-auto overscroll-contain p-4" data-testid="map-body" tabIndex={0} role="region" aria-label={MAP_TAB_LABEL[open]}>
            {shown}
            {short && track}
            <NeutralLineNote className="mt-6 text-xs leading-snug text-stone-400" />
          </div>
        </div>
        {jumps && open !== 'officials' && (
          <div className="shrink-0 border-t border-[#2c3a38] px-4 [@media(max-height:620px)]:hidden pb-[max(8px,env(safe-area-inset-bottom))] pt-2">
            {!short && track}
            <ul aria-label="Jump to a moment" className="m-0 mt-1.5 flex list-none gap-2 overflow-x-auto p-0 pb-1 [scrollbar-width:thin]">
              {jump.map(({ n, reel: r }) => {
                const on = r.id === reel.id
                return (
                  <li key={r.id} className="shrink-0">
                    <button type="button" onClick={() => onPlay(r)} aria-current={on ? 'true' : undefined} aria-label={`${formatTimestamp(r.start)}: ${r.headline}`} className={`min-h-[44px] rounded-full px-4 text-[15px] font-bold tabular-nums ${on ? 'bg-[#fcd34d] text-stone-900' : 'bg-[#1d2b29] text-teal-200 hover:bg-[#29403c]'}`}>
                      <span className={`mr-2 ${on ? '' : 'text-stone-300'}`}>{n}</span>
                      {formatTimestamp(r.start)}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
