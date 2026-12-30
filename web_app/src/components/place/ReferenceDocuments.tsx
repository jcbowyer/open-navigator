// Jurisdiction-level reference documents (comprehensive plans, zoning ordinances, ordinance codes, zoning maps)
// served by GET /api/jurisdiction/{id}/documents (#5712). Renders nothing when none are on file.
import { useQuery } from '@tanstack/react-query'
import { ArrowTopRightOnSquareIcon, BookOpenIcon } from '@heroicons/react/24/outline'
import api from '../../lib/api'
import { withSpan } from '../../instrumentation'
import { DocumentViewerProvider, useDocumentViewer } from '../DocumentViewerContext'
import { formatDate } from '../../pages/meetingDocumentsSummary'
import {
  documentTypeLabel,
  safeDocUrl,
  type JurisdictionReferenceDocument,
} from '../../utils/meetingDocuments'

function ReferenceDocItem({ doc }: { doc: JurisdictionReferenceDocument }) {
  const viewer = useDocumentViewer()
  const href = safeDocUrl(doc.document_url)
  if (!href) return null
  const typeText = documentTypeLabel(doc.document_type)
  const title = (doc.title ?? '').trim() || typeText
  const adopted = doc.adopted_date ? formatDate(doc.adopted_date) : ''
  const meta = [adopted ? `Adopted ${adopted}` : null, doc.source]
    .filter(Boolean)
    .join(' · ')

  return (
    <li className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <span className="inline-block rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-900">
          {typeText}
        </span>
        <p className="mt-1 font-semibold text-gray-900">{title}</p>
        {meta && <p className="text-xs text-gray-600">{meta}</p>}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {viewer && (
          <button
            type="button"
            onClick={() => viewer.openDocument({ url: href, label: title, caption: typeText })}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#1d6b5f]/40 bg-[#1d6b5f]/5 px-3 py-1.5 text-sm font-medium text-[#1d6b5f] transition-colors hover:bg-[#1d6b5f]/10"
          >
            <BookOpenIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            Read document
          </button>
        )}
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Open original
          <ArrowTopRightOnSquareIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
        </a>
      </div>
    </li>
  )
}

export default function ReferenceDocuments({
  jurisdictionId,
  placeName,
}: {
  jurisdictionId: string
  placeName: string
}) {
  const { data } = useQuery<JurisdictionReferenceDocument[]>({
    queryKey: ['jurisdiction-documents', jurisdictionId],
    queryFn: async () =>
      withSpan(
        'jurisdiction_documents.load',
        async () => {
          const response = await api.get<JurisdictionReferenceDocument[]>(
            `/jurisdiction/${encodeURIComponent(jurisdictionId)}/documents`,
          )
          return response.data
        },
        { 'jurisdiction.id': jurisdictionId },
      ),
    enabled: Boolean(jurisdictionId),
    staleTime: 30 * 60_000,
    retry: 1,
  })

  const docs = (data ?? []).filter((d) => Boolean(safeDocUrl(d.document_url)))
  if (docs.length === 0) return null

  return (
    <DocumentViewerProvider>
      <section className="mt-10" aria-labelledby="reference-documents-heading" data-testid="reference-documents">
        <h2 id="reference-documents-heading" className="text-2xl font-bold text-gray-900">
          Plans, codes &amp; reference documents
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          {docs.length.toLocaleString()} official {docs.length === 1 ? 'reference document' : 'reference documents'} on file for {placeName}.
        </p>
        <ul className="mt-3 divide-y divide-gray-100 overflow-hidden rounded-lg border border-gray-200 bg-white">
          {docs.map((doc) => (
            <ReferenceDocItem key={doc.jurisdiction_document_id} doc={doc} />
          ))}
        </ul>
      </section>
    </DocumentViewerProvider>
  )
}
