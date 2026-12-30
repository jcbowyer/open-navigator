// @vitest-environment node
// Every record here is a test stand-in.
import { describe, expect, it } from 'vitest'
import {
  countDocumentsByType,
  documentTypeLabel,
  filterMeetingDocuments,
  groupMeetingsByYear,
  pickRecentDocuments,
  safeDocUrl,
  yearOfDoc,
  type MeetingDocumentGroup,
} from './meetingDocuments'

const sampleMeetings: MeetingDocumentGroup[] = [
  {
    doc_date: '2026-12-15',
    body_name: 'City Council',
    event_meeting_id: 101,
    documents: [
      { document_type: 'agenda', document_url: 'https://example.gov/cc-2026-12-15-agenda.pdf', source: 'suiteone' },
      { document_type: 'minutes', document_url: 'https://example.gov/cc-2026-12-15-minutes.pdf', source: 'suiteone' },
    ],
  },
  {
    doc_date: '2026-11-04',
    body_name: 'Planning Commission',
    event_meeting_id: null,
    documents: [
      { document_type: 'agenda', document_url: 'https://example.gov/pc-2026-11-04-agenda.pdf', source: 'suiteone' },
      { document_type: 'minutes', document_url: 'javascript:alert(1)', source: 'bad' },
    ],
  },
  {
    doc_date: '2025-09-20',
    body_name: 'Zoning Board',
    event_meeting_id: null,
    documents: [
      { document_type: 'minutes', document_url: 'https://example.gov/zb-2025-09-20-minutes.pdf', source: 'civicplus' },
    ],
  },
]

describe('meetingDocuments helpers (#5712)', () => {
  it('formats meeting and jurisdiction document type labels clearly', () => {
    expect(documentTypeLabel('agenda')).toBe('Agenda')
    expect(documentTypeLabel('minutes')).toBe('Minutes')
    expect(documentTypeLabel('comprehensive_plan')).toBe('Comprehensive plan')
    expect(documentTypeLabel('zoning_ordinance')).toBe('Zoning ordinance')
    expect(documentTypeLabel('ordinance_code')).toBe('Ordinance code')
    expect(documentTypeLabel('zoning_map')).toBe('Zoning map')
    expect(documentTypeLabel('special_report')).toBe('Special report')
    expect(documentTypeLabel('')).toBe('Document')
  })

  it('allows only http(s) URLs with valid hosts and rejects unsafe schemes', () => {
    expect(safeDocUrl('https://example.gov/agenda.pdf')).toBe('https://example.gov/agenda.pdf')
    expect(safeDocUrl('http://example.gov/minutes.pdf')).toBe('http://example.gov/minutes.pdf')
    expect(safeDocUrl('javascript:alert(1)')).toBeNull()
    expect(safeDocUrl('data:text/html,hi')).toBeNull()
    expect(safeDocUrl('https://')).toBeNull()
    expect(safeDocUrl('http://')).toBeNull()
    expect(safeDocUrl('')).toBeNull()
  })

  it('counts only safe documents by type', () => {
    expect(countDocumentsByType(sampleMeetings)).toEqual({ total: 4, agendas: 2, minutes: 2 })
  })

  it('filters by document type and board/date query while stripping unsafe URLs', () => {
    const agendasOnly = filterMeetingDocuments(sampleMeetings, 'agenda', '')
    expect(agendasOnly).toHaveLength(2)
    expect(agendasOnly.every((g) => g.documents.every((d) => d.document_type === 'agenda'))).toBe(true)

    const minutesOnly = filterMeetingDocuments(sampleMeetings, 'minutes', '')
    expect(minutesOnly.map((g) => g.body_name)).toEqual(['City Council', 'Zoning Board'])

    const byBoard = filterMeetingDocuments(sampleMeetings, 'all', 'planning')
    expect(byBoard).toHaveLength(1)
    expect(byBoard[0]?.documents).toHaveLength(1)

    const byMonth = filterMeetingDocuments(sampleMeetings, 'all', 'september 2025')
    expect(byMonth.map((g) => g.body_name)).toEqual(['Zoning Board'])
  })

  it('groups newest-first by year and picks top recent valid meetings including undated rows', () => {
    expect(yearOfDoc('2026-12-15')).toBe('2026')
    expect(yearOfDoc('')).toBe('Undated')
    expect(yearOfDoc(null)).toBe('Undated')

    const years = groupMeetingsByYear(sampleMeetings)
    expect(years.map((y) => [y.year, y.meetings.length])).toEqual([
      ['2026', 2],
      ['2025', 1],
    ])

    expect(pickRecentDocuments(sampleMeetings, 2).map((m) => m.body_name)).toEqual([
      'City Council',
      'Planning Commission',
    ])
  })
})
