// @vitest-environment node
// Every record here is a test stand-in.
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { MeetingMap } from '../../api/reelMap'
import { reelFromClip } from '../../utils/reels'
import MeetingDocumentsByYear from '../../pages/MeetingDocuments'
import MeetingPanel from '../reels/MeetingPanel'
import ReelDetails from '../reels/ReelDetails'
import RecentMeetingDocuments from './RecentMeetingDocuments'
import ReferenceDocuments from './ReferenceDocuments'

vi.mock('../DocumentViewer', () => ({ default: () => null }))
vi.mock('../../api/reelMap', () => ({ fetchMeetingMap: vi.fn(), fetchReelsOverview: vi.fn() }))

const wrap = (node: React.ReactNode, qc = new QueryClient()) =>
  renderToStaticMarkup(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>,
  )

const docGroups = Array.from({ length: 8 }, (_, i) => ({
  doc_date: `2026-0${Math.max(1, 9 - i)}-10`,
  body_name: i === 0 ? 'City Council' : `Committee ${i}`,
  event_meeting_id: i === 0 ? 55 : null,
  documents: [
    { document_type: 'agenda', document_url: `https://example.gov/a-${i}.pdf`, source: 'suiteone' },
    ...(i % 2 === 0
      ? [{ document_type: 'minutes', document_url: `https://example.gov/m-${i}.pdf`, source: 'suiteone' }]
      : []),
  ],
}))

describe('Reference document displays (#5712)', () => {
  it('RecentMeetingDocuments surfaces newest agendas & minutes on the Town front page and hides when empty', () => {
    const emptyQc = new QueryClient()
    emptyQc.setQueryData(['meeting-documents', 'empty_1'], {
      jurisdiction_id: 'empty_1',
      meeting_count: 0,
      document_count: 0,
      meetings: [],
    })
    expect(wrap(<RecentMeetingDocuments jurisdictionId="empty_1" placeName="Emptyville" />, emptyQc)).toBe('')

    const qc = new QueryClient()
    qc.setQueryData(['meeting-documents', 'testville_1'], {
      jurisdiction_id: 'testville_1',
      meeting_count: docGroups.length,
      document_count: 12,
      meetings: docGroups,
    })
    const html = wrap(<RecentMeetingDocuments jurisdictionId="testville_1" placeName="Testville" />, qc)
    expect(html).toContain('data-testid="recent-meeting-documents"')
    expect(html).toContain('12 agendas or minutes on file for Testville')
    expect(html).toContain('City Council')
    expect(html).toContain('>Agenda</button>')
    expect(html).toContain('>Minutes</button>')
    expect(html).toContain('/jurisdiction/testville_1/meetings#documents-heading')
  })

  it('MeetingDocumentsByYear renders newest agendas & minutes immediately with type filters, search, and folded archive', () => {
    const qc = new QueryClient()
    qc.setQueryData(['meeting-documents', 'testville_1'], {
      jurisdiction_id: 'testville_1',
      meeting_count: docGroups.length,
      document_count: 12,
      meetings: docGroups,
    })
    const html = wrap(<MeetingDocumentsByYear jurisdictionId="testville_1" />, qc)
    expect(html).toContain('data-testid="docs-filter-all"')
    expect(html).toContain('All (12)')
    expect(html).toContain('Agendas (8)')
    expect(html).toContain('Minutes (4)')
    expect(html).toContain('data-testid="docs-search-input"')
    expect(html).toContain('data-testid="newest-meeting-documents"')
    expect(html).toContain('Newest on file')
    expect(html).toContain('Browse archive by year')
    expect(html).toContain('data-testid="document-years"')
    expect(html).toContain('Compare with summary')
  })

  it('keeps subtitle counts aligned with filtered safe documents (#5103), hides single-type pills, and never renders literal null dates', () => {
    const qc = new QueryClient()
    qc.setQueryData(['meeting-documents', 'parity_1'], {
      jurisdiction_id: 'parity_1',
      meeting_count: 1,
      document_count: 5, // Inflated raw API count including unsafe URLs
      meetings: [
        {
          doc_date: null,
          body_name: 'City Council',
          event_meeting_id: null,
          documents: [
            { document_type: 'agenda', document_url: 'https://example.gov/only-safe.pdf', source: 'suiteone' },
            { document_type: 'minutes', document_url: 'javascript:alert(1)', source: 'bad' },
          ],
        },
      ],
    })
    const fullHtml = wrap(<MeetingDocumentsByYear jurisdictionId="parity_1" />, qc)
    expect(fullHtml).toContain('1 agenda or minutes on file')
    expect(fullHtml).not.toContain('5 agendas or minutes')
    expect(fullHtml).not.toContain('data-testid="docs-filter-all"')
    expect(fullHtml).not.toContain('>null<')

    const previewHtml = wrap(<RecentMeetingDocuments jurisdictionId="parity_1" placeName="Parityville" />, qc)
    expect(previewHtml).toContain('1 agenda or minutes on file for Parityville')
    expect(previewHtml).not.toContain('5 agendas or minutes')
    expect(previewHtml).not.toContain('>null<')

    const allUnsafeQc = new QueryClient()
    allUnsafeQc.setQueryData(['meeting-documents', 'unsafe_only'], {
      jurisdiction_id: 'unsafe_only',
      meeting_count: 1,
      document_count: 2,
      meetings: [
        {
          doc_date: '2026-01-01',
          body_name: 'City Council',
          event_meeting_id: null,
          documents: [{ document_type: 'agenda', document_url: 'javascript:void(0)', source: 'bad' }],
        },
      ],
    })
    const emptySafeHtml = wrap(<MeetingDocumentsByYear jurisdictionId="unsafe_only" />, allUnsafeQc)
    expect(emptySafeHtml).toContain('No agendas or minutes on file for this place yet.')
    expect(emptySafeHtml).not.toContain('2 agendas or minutes')
    expect(wrap(<RecentMeetingDocuments jurisdictionId="unsafe_only" placeName="Unsafeville" />, allUnsafeQc)).toBe('')
  })

  it('ReferenceDocuments surfaces jurisdiction plans and ordinances and hides when empty', () => {
    const emptyQc = new QueryClient()
    emptyQc.setQueryData(['jurisdiction-documents', 'empty_1'], [])
    expect(wrap(<ReferenceDocuments jurisdictionId="empty_1" placeName="Emptyville" />, emptyQc)).toBe('')

    const qc = new QueryClient()
    qc.setQueryData(['jurisdiction-documents', 'testville_1'], [
      {
        jurisdiction_document_id: 'doc-1',
        jurisdiction_id: 'testville_1',
        document_type: 'comprehensive_plan',
        title: 'Testville Framework 2040',
        document_url: 'https://example.gov/framework.pdf',
        adopted_date: '2025-04-12',
        source: 'City Clerk',
      },
      {
        jurisdiction_document_id: 'doc-bad',
        jurisdiction_id: 'testville_1',
        document_type: 'zoning_map',
        title: 'Bad link',
        document_url: 'javascript:void(0)',
      },
    ])
    const html = wrap(<ReferenceDocuments jurisdictionId="testville_1" placeName="Testville" />, qc)
    expect(html).toContain('data-testid="reference-documents"')
    expect(html).toContain('Comprehensive plan')
    expect(html).toContain('Testville Framework 2040')
    expect(html).toContain('Read document')
    expect(html).toContain('https://example.gov/framework.pdf')
    expect(html).not.toContain('Bad link')
  })

  it('Reels MeetingPanel and ReelDetails display official Agenda and Minutes links when present on MeetingMap', () => {
    const moment = {
      event_decision_id: 'd1',
      event_meeting_id: 5,
      video_id: 'abcdefghijk',
      start_seconds: 10,
      end_seconds: 50,
      headline: 'Approve park budget',
      jurisdiction_id: 'testville_1',
      jurisdiction_name: 'Testville city',
      state_code: 'AL',
      body_name: 'City Council',
      meeting_date: '2026-01-02',
      theme: 'Parks',
      officials: [],
    }
    const mapData: MeetingMap = {
      meeting: {
        event_meeting_id: 5,
        video_id: 'abcdefghijk',
        jurisdiction_name: 'Testville city',
        state_code: 'AL',
        meeting_date: '2026-01-02',
      },
      moments: [moment],
      roster: [],
      town_meetings: [{ event_meeting_id: 5, meeting_date: '2026-01-02', body_name: 'City Council', moments: 1 }],
      documents: [
        { document_type: 'agenda', document_url: 'https://example.gov/agenda-5.pdf', doc_date: '2026-01-02' },
        { document_type: 'minutes', document_url: 'https://example.gov/minutes-5.pdf', doc_date: '2026-01-02' },
      ],
    }
    const qc = new QueryClient()
    qc.setQueryData(['reels', 'meeting-map', 5], mapData)
    const reel = reelFromClip(moment)!

    const panelHtml = wrap(<MeetingPanel reel={reel} onPlay={() => {}} />, qc)
    expect(panelHtml).toContain('data-testid="meeting-panel-docs"')
    expect(panelHtml).toContain('https://example.gov/agenda-5.pdf')
    expect(panelHtml).toContain('https://example.gov/minutes-5.pdf')

    const detailsHtml = wrap(<ReelDetails reel={reel} onClose={() => {}} onSkip={() => {}} />, qc)
    expect(detailsHtml).toContain('data-testid="reel-details-doc"')
    expect(detailsHtml).toContain('Official agenda')
    expect(detailsHtml).toContain('Official minutes')
  })
})
