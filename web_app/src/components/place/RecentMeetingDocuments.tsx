// Compact agendas & minutes preview for a town's front page (#5712). Shares the ['meeting-documents', jurisdictionId]
// query cache with MeetingDocumentsByYear so navigating to Meetings needs no second request.
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ClipboardDocumentListIcon, DocumentTextIcon } from '@heroicons/react/24/outline'
import api from '../../lib/api'
import { withSpan } from '../../instrumentation'
import { DocumentViewerProvider, useDocumentViewer } from '../DocumentViewerContext'
import { agendaOrMinutesSummary, formatDate } from '../../pages/meetingDocumentsSummary'
import { townPath } from '../../utils/townPaths'
import {
  countDocumentsByType,
  documentTypeLabel,
  pickRecentDocuments,
  safeDocUrl,
  type MeetingDocument,
  type MeetingDocumentsResponse,
} from '../../utils/meetingDocuments'

const PREVIEW_MEETINGS = 4

function PreviewDocButton({
  doc,
  caption,
  backHref,
}: {
  doc: MeetingDocument
  caption: string
  backHref?: string
}) {
  const viewer = useDocumentViewer()
  const href = safeDocUrl(doc.document_url)
  if (!href) return null
  const label = documentTypeLabel(doc.document_type)
  const isAgenda = doc.document_type.toLowerCase() === 'agenda'
  const Icon = isAgenda ? ClipboardDocumentListIcon : DocumentTextIcon
  const cls = `inline-flex min-h-[44px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
    isAgenda
      ? 'border-[#1d6b5f]/35 text-[#1d6b5f] hover:bg-[#1d6b5f]/5'
      : 'border-amber-300 text-amber-800 hover:bg-amber-50'
  }`

  if (viewer) {
    return (
      <button
        type="button"
        onClick={() => viewer.openDocument({ url: href, label, caption, backHref })}
        className={cls}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {label}
      </button>
    )
  }

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {label}
    </a>
  )
}

export default function RecentMeetingDocuments({
  jurisdictionId,
  placeName,
}: {
  jurisdictionId: string
  placeName: string
}) {
  const { data } = useQuery<MeetingDocumentsResponse>({
    queryKey: ['meeting-documents', jurisdictionId],
    queryFn: async () =>
      withSpan(
        'meeting_documents.load',
        async () => {
          const response = await api.get<MeetingDocumentsResponse>(
            `/jurisdiction/${encodeURIComponent(jurisdictionId)}/meeting-documents`,
          )
          return response.data
        },
        { 'jurisdiction.id': jurisdictionId },
      ),
    enabled: Boolean(jurisdictionId),
    staleTime: 10 * 60_000,
    retry: 1,
  })

  const meetings = data?.meetings ?? []
  const counts = countDocumentsByType(meetings)
  const recent = pickRecentDocuments(meetings, PREVIEW_MEETINGS)
  if (!data || counts.total === 0 || recent.length === 0) return null

  return (
    <DocumentViewerProvider>
      <section
        aria-labelledby="recent-meeting-docs"
        data-testid="recent-meeting-documents"
        className="rounded-xl border border-gray-200 bg-white p-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="recent-meeting-docs" className="text-lg font-bold text-gray-900">
              Agendas &amp; minutes
            </h2>
            <p className="mt-0.5 text-xs font-medium text-gray-600">
              {agendaOrMinutesSummary(counts.total)} for {placeName}
            </p>
          </div>
          <Link
            to={`${townPath(jurisdictionId, 'meetings')}#documents-heading`}
            className="inline-flex min-h-[44px] items-center text-sm font-semibold text-teal-800 hover:underline sm:min-h-0"
          >
            All agendas &amp; minutes →
          </Link>
        </div>

        <ul className="mt-3 divide-y divide-gray-100">
          {recent.map((group, idx) => {
            const body = group.body_name || 'Public meeting'
            const dateText = formatDate(group.doc_date)
            const caption = [body, dateText].filter(Boolean).join(' · ')
            const backHref = group.event_meeting_id
              ? `/meetings/${encodeURIComponent(String(group.event_meeting_id))}`
              : undefined
            return (
              <li
                key={`${group.doc_date ?? 'undated'}-${group.body_name ?? idx}`}
                className="flex flex-col gap-2 py-3 first:pt-1 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900">{body}</p>
                  {dateText && <p className="text-xs text-gray-600">{dateText}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {group.documents.map((doc, dIdx) => (
                    <PreviewDocButton
                      key={`${doc.document_type}-${dIdx}`}
                      doc={doc}
                      caption={caption}
                      backHref={backHref}
                    />
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </DocumentViewerProvider>
  )
}
