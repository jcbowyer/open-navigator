// @vitest-environment node
// Every record here is a test stand-in.
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { MeetingMap, Moment, ReelsOverview } from '../../../api/reelMap'
import { reelFromClip } from '../../../utils/reels'
import ReelStage from '../ReelStage'
import AllTowns from './AllTowns'
import TopicMap from './TopicMap'
import TopicMindMap from './TopicMindMap'

vi.mock('../../../api/reels', () => ({ fetchReels: vi.fn() }))
vi.mock('../../../api/reelMap', () => ({ fetchMeetingMap: vi.fn(), fetchReelsOverview: vi.fn() }))
vi.mock('../../../hooks/useMediaQuery', () => ({ useMediaQuery: () => false }))

const m = (id: string, start: number, over: Partial<Moment> = {}): Moment => ({
  event_decision_id: id,
  event_meeting_id: 5,
  video_id: 'abcdefghijk',
  start_seconds: start,
  end_seconds: start + 40,
  headline: `Test item ${id}`,
  jurisdiction_id: 'testville_0100001',
  jurisdiction_name: 'Testville city',
  state_code: 'AL',
  meeting_date: '2026-01-15',
  theme: 'Zoning and Land Use',
  officials: [],
  ...over,
})

const mapData: MeetingMap = {
  meeting: {
    event_meeting_id: 5,
    video_id: 'abcdefghijk',
    jurisdiction_id: 'testville_0100001',
    jurisdiction_name: 'Testville city',
    state_code: 'AL',
    meeting_date: '2026-01-15',
  },
  moments: [m('a', 10), m('b', 75, { theme: 'Transportation and Mobility' })],
  roster: [],
  town_meetings: [{ event_meeting_id: 5, meeting_date: '2026-01-15', body_name: 'City Council', moments: 2 }],
}

const overview: ReelsOverview = {
  total: 42,
  themes: [
    { theme: 'Zoning and Land Use', moments: 20 },
    { theme: 'Transportation and Mobility', moments: 12 },
    { theme: 'Housing Affordability', moments: 10 },
  ],
  towns: [
    {
      jurisdiction_id: 'testville_0100001',
      jurisdiction_name: 'Testville',
      state_code: 'AL',
      state: 'Alabama',
      moments: 42,
      meetings: 6,
      latest_meeting_id: 5,
      latest_date: '2026-01-15',
    },
  ],
  cooccurrences: [
    { a: 'Transportation and Mobility', b: 'Zoning and Land Use', meetings: 3 },
  ],
}

const wrap = (node: React.ReactNode, qc = new QueryClient()) =>
  renderToStaticMarkup(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>,
  )

describe('Reels Scope + Date Zoom, Topic Graph v2, and 1-tap Share (#5718)', () => {
  it('renders 3-way geographic scope and reversible Date Zoom controls in TopicMap', () => {
    const qc = new QueryClient()
    qc.setQueryData(['reels', 'meeting-map', 5], mapData)
    qc.setQueryData(['reels', 'overview'], overview)
    const reel = reelFromClip(mapData.moments[0]!)!

    const html = wrap(
      <TopicMap
        reel={reel}
        tab="topics"
        onTab={() => {}}
        onClose={() => {}}
        onPlay={() => {}}
        onChoose={() => {}}
      />,
      qc,
    )

    expect(html).toContain('data-testid="map-scope-group"')
    expect(html).toContain('This meeting')
    expect(html).toContain('This town')
    expect(html).toContain('All towns')
    expect(html).toContain('data-testid="map-date-zoom"')
    expect(html).toContain('data-testid="date-zoom-narrow"')
    expect(html).toContain('data-testid="date-zoom-widen"')
    expect(html).toContain('±30 days')
    expect(html).toContain('±90 days')
    expect(html).toContain('±180 days')
    expect(html).toContain('All dates')
  })

  it('renders Focus-and-Context TopicMindMap v2 with solid co-occurrence vs dashed family edges, Expand +, and search', () => {
    const html = wrap(
      <TopicMindMap
        meetingThemes={[]}
        scopeThemes={overview.themes}
        cooccurrences={overview.cooccurrences ?? []}
        scopeLabel="Testville · ±90 days"
        initialFocus="Zoning and Land Use"
        pickedTheme="Zoning and Land Use"
        onPickTheme={() => {}}
        onChooseTheme={() => {}}
      />,
    )

    expect(html).toContain('data-testid="topic-mind-map"')
    expect(html).toContain('data-testid="topic-view-graph"')
    expect(html).toContain('data-testid="topic-view-families"')
    expect(html).toContain('data-testid="topic-graph-search"')
    expect(html).toContain('data-testid="topic-graph-legend"')
    expect(html).toContain('Solid line: appeared in the same meeting')
    expect(html).toContain('Dashed line: related civic subject')
    expect(html).toContain('3 shared meetings')
    expect(html).toContain('Related civic subject')
    expect(html).toContain('data-testid="expand-Transportation and Mobility"')
  })

  it('renders town-scoped and date-windowed AllTowns views honestly', () => {
    const qc = new QueryClient()
    qc.setQueryData(['reels', 'overview', 'testville_0100001', '2025-10-17', '2026-04-15'], overview)

    const html = wrap(
      <AllTowns
        tab="timeline"
        scope="town"
        townId="testville_0100001"
        townLabel="Testville"
        fromDate="2025-10-17"
        toDate="2026-04-15"
        windowLabel="Oct 17, 2025 – Apr 15, 2026 (±90 days)"
        onTown={() => {}}
        onChoose={() => {}}
        currentId="a"
        onPlay={() => {}}
      />,
      qc,
    )

    expect(html).toContain('Testville · 42 moments')
    expect(html).toContain('Play all 42')
    expect(html).toContain('±90 days')
  })

  it('renders a 1-tap Share button beside Details on ReelStage with >=44px touch target', () => {
    const reel = reelFromClip(mapData.moments[0]!)!
    const html = wrap(
      <ReelStage
        reel={reel}
        playing={false}
        following={false}
        onPlay={() => {}}
        onAction={() => {}}
        onMap={() => {}}
      />,
    )
    expect(html).toContain('data-testid="reel-share"')
    expect(html).toContain('aria-label="Share this clip"')
    expect(html).toContain('min-h-[44px]')
    expect(html).toContain('min-w-[44px]')
  })
})
