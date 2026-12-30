import { useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  DocumentTextIcon,
  ClipboardDocumentListIcon,
  ArrowsRightLeftIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline'
import api from '../lib/api'
import { withSpan } from '../instrumentation'
import { useScrollToHash } from '../hooks/useScrollToHash'
import {
  DocumentViewerProvider,
  useDocumentViewer,
} from '../components/DocumentViewerContext'
import PanelSkeleton from '../components/loading/PanelSkeleton'
import {
  countDocumentsByType,
  documentTypeLabel,
  filterMeetingDocuments,
  groupMeetingsByYear,
  safeDocUrl,
  type DocTypeFilter,
  type MeetingDocument,
  type MeetingDocumentGroup,
  type MeetingDocumentsResponse,
} from '../utils/meetingDocuments'
import { agendaOrMinutesSummary, formatDate } from './meetingDocumentsSummary'

// eslint-disable-next-line react-refresh/only-export-components
export { agendaOrMinutesSummary }

/**
 * Jurisdiction-scoped "Meeting Documents" browser (#4204, #5712).
 *
 * Lists a jurisdiction's scraped agenda/minutes documents fetched from
 *   GET /api/jurisdiction/{jurisdiction_id}/meeting-documents
 * with newest agendas & minutes visible immediately, All/Agendas/Minutes filter
 * pills, instant board/date search, and a folded year-by-year archive below.
 */

const NEWEST_SHOWN = 6

/**
 * A clickable document chip. Opens the document in the shared inline viewer when a
 * DocumentViewerProvider is mounted; otherwise degrades to opening the original in
 * a new tab. Mirrors DecisionDetail's DocLinkChip.
 */
function DocumentChip({
  document,
  caption,
  backHref,
}: {
  document: MeetingDocument
  caption?: string
  backHref?: string
}) {
  const viewer = useDocumentViewer()
  const href = safeDocUrl(document.document_url)
  if (!href) return null
  const label = documentTypeLabel(document.document_type)
  const isAgenda = document.document_type.toLowerCase() === 'agenda'
  const Icon = isAgenda ? ClipboardDocumentListIcon : DocumentTextIcon
  const base =
    'inline-flex min-h-[44px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors'
  const style = isAgenda
    ? 'border-[#1d6b5f]/35 text-[#1d6b5f] hover:bg-[#1d6b5f]/5'
    : 'border-amber-300 text-amber-800 hover:bg-amber-50'

  if (viewer) {
    return (
      <button
        type="button"
        onClick={() => {
          withSpan('meeting_documents.open_document', () => {}, {
            'document.type': document.document_type,
            'document.source': document.source ?? '',
          })
          viewer.openDocument({ url: href, label, caption, backHref })
        }}
        className={`${base} ${style}`}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {label}
      </button>
    )
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() =>
        withSpan('meeting_documents.open_document', () => {}, {
          'document.type': document.document_type,
          'document.source': document.source ?? '',
        })
      }
      className={`${base} ${style}`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {label}
    </a>
  )
}

function MeetingRow({
  group,
  jurisdictionId,
}: {
  group: MeetingDocumentGroup
  jurisdictionId: string
}) {
  const body = group.body_name || 'Public meeting'
  const dateText = formatDate(group.doc_date)
  const caption = [body, dateText].filter(Boolean).join(' • ')
  // Only meetings matched to an AI summary have a detail page to link back to.
  const backHref = group.event_meeting_id
    ? `/meetings/${encodeURIComponent(String(group.event_meeting_id))}`
    : undefined
  return (
    <div className="flex flex-col gap-3 border-b border-gray-100 px-4 py-3.5 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-medium text-gray-900">{body}</p>
        {dateText && <p className="text-sm text-gray-600">{dateText}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {group.documents.map((doc, idx) => (
          <DocumentChip
            key={`${doc.document_type}-${idx}`}
            document={doc}
            caption={caption}
            backHref={backHref}
          />
        ))}
        {/* Only meetings matched to an AI summary can be compared. */}
        {group.event_meeting_id && (
          <Link
            to={`/jurisdiction/${encodeURIComponent(jurisdictionId)}/meetings/${encodeURIComponent(String(group.event_meeting_id))}/compare`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#1d6b5f] bg-[#1d6b5f]/5 px-3 py-1.5 text-sm font-medium text-[#1d6b5f] transition-colors hover:bg-[#1d6b5f]/10"
          >
            <ArrowsRightLeftIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            Compare with summary
          </Link>
        )}
      </div>
    </div>
  )
}

/**
 * One line per year, opened by the reader (#4204). A city can have a thousand of these; drawn in full they ran to more than a
 * hundred screens and pushed everything after them out of reach.
 */
export function DocumentYears({ years, jurisdictionId }: { years: { year: string; meetings: MeetingDocumentGroup[] }[]; jurisdictionId: string }) {
  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white" data-testid="document-years">
      {years.map(({ year, meetings }) => (
        <details key={year} className="border-b border-gray-200 last:border-b-0">
          <summary className="cursor-pointer px-4 py-3 text-lg font-bold text-gray-900 hover:bg-gray-50">
            {year}{' '}
            <span className="text-sm font-normal text-gray-600">
              {meetings.length.toLocaleString()} meeting{meetings.length === 1 ? '' : 's'}
            </span>
          </summary>
          <div className="border-t border-gray-100">
            {meetings.map((group, idx) => (
              <MeetingRow key={`${group.doc_date ?? 'undated'}-${group.body_name ?? idx}`} group={group} jurisdictionId={jurisdictionId} />
            ))}
          </div>
        </details>
      ))}
    </div>
  )
}

/** A place's agendas and minutes: newest immediately visible, filterable by type/query, with folded year archive (#4204, #5712). */
export default function MeetingDocumentsByYear({ jurisdictionId }: { jurisdictionId: string }) {
  const { hash } = useLocation()
  const [filter, setFilter] = useState<DocTypeFilter>('all')
  const [query, setQuery] = useState('')
  const [showAllMatches, setShowAllMatches] = useState(false)

  const { data, isLoading, isError } = useQuery<MeetingDocumentsResponse>({
    queryKey: ['meeting-documents', jurisdictionId],
    queryFn: async () => {
      return withSpan(
        'meeting_documents.load',
        async () => {
          const response = await api.get<MeetingDocumentsResponse>(
            `/jurisdiction/${encodeURIComponent(jurisdictionId)}/meeting-documents`,
          )
          return response.data
        },
        { 'jurisdiction.id': jurisdictionId },
      )
    },
    enabled: Boolean(jurisdictionId),
    staleTime: 10 * 60_000,
  })

  // Scroll to #documents-heading on SPA navigation from TownFrontPage / MeetingDetail / DecisionDetail (#5712).
  useScrollToHash(hash === '#documents-heading' && !isLoading)

  const meetings = useMemo(() => data?.meetings ?? [], [data])
  const counts = useMemo(() => countDocumentsByType(meetings), [meetings])
  const filtered = useMemo(() => filterMeetingDocuments(meetings, filter, query), [meetings, filter, query])
  const grouped = useMemo(() => groupMeetingsByYear(filtered), [filtered])
  const isFiltered = filter !== 'all' || query.trim().length > 0
  const visibleNewest = showAllMatches ? filtered : filtered.slice(0, NEWEST_SHOWN)
  const hasMultipleTypes =
    (counts.agendas > 0 && counts.minutes > 0) ||
    ((counts.agendas > 0 || counts.minutes > 0) && counts.agendas + counts.minutes < counts.total)

  const pill = (active: boolean) =>
    `inline-flex min-h-[44px] items-center rounded-full border px-3.5 text-sm font-semibold transition-colors ${
      active
        ? 'border-[#0f766e] bg-[#0f766e] text-white'
        : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50'
    }`

  // Provider mounted here so the inline document viewer popout is available to the chips (same pattern as DecisionDetail).
  return (
    <DocumentViewerProvider>
      <section aria-labelledby="documents-heading" id="documents-heading-section" className="mt-8 scroll-mt-6" data-testid="meeting-documents-section">
        <h2 id="documents-heading" className="scroll-mt-6 text-2xl font-bold text-gray-900">
          Agendas and minutes
        </h2>
        {!isLoading && !isError && counts.total > 0 && (
          <p className="mb-4 mt-1 text-sm font-medium text-gray-600">
            {/* Use filtered counts.total so the subtitle always matches the displayed items and filter pills (#3558, #5103). */}
            {agendaOrMinutesSummary(counts.total)}
          </p>
        )}

        {isLoading && <PanelSkeleton what="the meeting documents" minHeight={160} />}

        {isError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center text-red-700">
            Couldn’t load meeting documents. Please try again.
          </div>
        )}

        {!isLoading && !isError && counts.total === 0 && (
          <div className="rounded-lg border border-gray-200 bg-white p-6 text-center text-gray-600">
            No agendas or minutes on file for this place yet.
          </div>
        )}

        {!isLoading && !isError && counts.total > 0 && (
          <>
            {/* Filter pills + search input */}
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {hasMultipleTypes ? (
                <div role="group" aria-label="Filter documents by type" className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={filter === 'all'}
                    onClick={() => {
                      setFilter('all')
                      setShowAllMatches(false)
                    }}
                    data-testid="docs-filter-all"
                    className={pill(filter === 'all')}
                  >
                    All ({counts.total.toLocaleString()})
                  </button>
                  {counts.agendas > 0 && (
                    <button
                      type="button"
                      aria-pressed={filter === 'agenda'}
                      onClick={() => {
                        setFilter('agenda')
                        setShowAllMatches(false)
                      }}
                      data-testid="docs-filter-agenda"
                      className={pill(filter === 'agenda')}
                    >
                      Agendas ({counts.agendas.toLocaleString()})
                    </button>
                  )}
                  {counts.minutes > 0 && (
                    <button
                      type="button"
                      aria-pressed={filter === 'minutes'}
                      onClick={() => {
                        setFilter('minutes')
                        setShowAllMatches(false)
                      }}
                      data-testid="docs-filter-minutes"
                      className={pill(filter === 'minutes')}
                    >
                      Minutes ({counts.minutes.toLocaleString()})
                    </button>
                  )}
                </div>
              ) : (
                <div />
              )}
              <label className="relative block sm:w-64">
                <span className="sr-only">Search agendas and minutes</span>
                <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setShowAllMatches(false)
                  }}
                  placeholder="Board, committee, or date"
                  data-testid="docs-search-input"
                  className="min-h-[44px] w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-500 focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20"
                />
              </label>
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-lg border border-gray-200 bg-white p-6 text-center text-gray-600">
                No matching agendas or minutes found.
              </div>
            ) : (
              <>
                <div className="overflow-hidden rounded-lg border border-gray-200 bg-white" data-testid="newest-meeting-documents">
                  <div className="border-b border-gray-100 bg-gray-50 px-4 py-2 text-xs font-bold uppercase tracking-wide text-gray-600">
                    {isFiltered
                      ? `${filtered.length.toLocaleString()} matching ${filtered.length === 1 ? 'meeting' : 'meetings'}`
                      : 'Newest on file'}
                  </div>
                  {visibleNewest.map((group, idx) => (
                    <MeetingRow
                      key={`recent-${group.doc_date}-${group.body_name ?? idx}`}
                      group={group}
                      jurisdictionId={jurisdictionId}
                    />
                  ))}
                  {isFiltered && filtered.length > visibleNewest.length && (
                    <div className="border-t border-gray-100 p-3 text-center">
                      <button
                        type="button"
                        onClick={() => setShowAllMatches(true)}
                        className="inline-flex min-h-[44px] items-center rounded-full border border-[#0f766e] px-4 text-sm font-semibold text-[#0f766e] hover:bg-[#0f766e]/5"
                      >
                        Show all {filtered.length.toLocaleString()} matching meetings
                      </button>
                    </div>
                  )}
                </div>

                {!isFiltered && filtered.length > NEWEST_SHOWN && grouped.length > 0 && (
                  <div className="mt-4">
                    <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-gray-600">
                      Browse archive by year
                    </h3>
                    <DocumentYears years={grouped} jurisdictionId={jurisdictionId} />
                  </div>
                )}
              </>
            )}
          </>
        )}
      </section>
    </DocumentViewerProvider>
  )
}
