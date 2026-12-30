// Pure helpers for meeting agendas, minutes, and jurisdiction reference documents (#5712).
import { formatDateOnly } from '../lib/dates'

export interface MeetingDocument {
  document_type: string
  document_url: string
  source?: string | null
  doc_date?: string | null
  body_name?: string | null
}

export interface MeetingDocumentGroup {
  doc_date?: string | null
  body_name: string | null
  event_meeting_id: string | number | null
  documents: MeetingDocument[]
}

export interface MeetingDocumentsResponse {
  jurisdiction_id: string
  jurisdiction_name?: string | null
  meeting_count: number
  document_count: number
  meetings: MeetingDocumentGroup[]
}

export interface JurisdictionReferenceDocument {
  jurisdiction_document_id: string
  jurisdiction_id: string
  document_type: string
  title?: string | null
  document_url: string
  adopted_date?: string | null
  source?: string | null
}

export type DocTypeFilter = 'all' | 'agenda' | 'minutes'

const DOC_TYPE_LABELS: Record<string, string> = {
  agenda: 'Agenda',
  minutes: 'Minutes',
  comprehensive_plan: 'Comprehensive plan',
  zoning_ordinance: 'Zoning ordinance',
  ordinance_code: 'Ordinance code',
  zoning_map: 'Zoning map',
  budget: 'Budget',
  capital_plan: 'Capital plan',
}

/** Human-readable label for a meeting or jurisdiction document type. */
export function documentTypeLabel(raw: string | null | undefined): string {
  const key = (raw ?? '').trim().toLowerCase()
  if (!key) return 'Document'
  if (DOC_TYPE_LABELS[key]) return DOC_TYPE_LABELS[key]
  const spaced = key.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : 'Document'
}

/** Allow only well-formed http(s) URLs with a hostname so malformed or non-web schemes are never linked. */
export function safeDocUrl(url: string | null | undefined): string | null {
  const trimmed = (url ?? '').trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname) ? trimmed : null
  } catch {
    return null
  }
}

/** Derive the 4-digit calendar year from an ISO date string, or "Undated". */
export function yearOfDoc(docDate: string | null | undefined): string {
  const match = /^(\d{4})/.exec((docDate ?? '').trim())
  return match ? match[1]! : 'Undated'
}

/** Count total documents, agendas, and minutes across all meeting groups. */
export function countDocumentsByType(meetings: readonly MeetingDocumentGroup[]): {
  total: number
  agendas: number
  minutes: number
} {
  let total = 0
  let agendas = 0
  let minutes = 0
  for (const group of meetings) {
    for (const doc of group.documents) {
      if (!safeDocUrl(doc.document_url)) continue
      total += 1
      const kind = doc.document_type.toLowerCase()
      if (kind === 'agenda') agendas += 1
      else if (kind === 'minutes') minutes += 1
    }
  }
  return { total, agendas, minutes }
}

/** Filter meeting document groups by document type and optional text query (board, date, or type). */
export function filterMeetingDocuments(
  meetings: readonly MeetingDocumentGroup[],
  filter: DocTypeFilter,
  query: string,
): MeetingDocumentGroup[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const out: MeetingDocumentGroup[] = []
  for (const group of meetings) {
    const docs = group.documents.filter((doc) => {
      if (!safeDocUrl(doc.document_url)) return false
      if (filter === 'all') return true
      return doc.document_type.toLowerCase() === filter
    })
    if (docs.length === 0) continue
    if (tokens.length > 0) {
      const prettyDate = formatDateOnly(group.doc_date, { year: 'numeric', month: 'long', day: 'numeric' }) ?? ''
      const haystack = [
        group.body_name ?? '',
        group.doc_date ?? '',
        prettyDate,
        ...docs.map((d) => documentTypeLabel(d.document_type)),
      ]
        .join(' ')
        .toLowerCase()
      if (!tokens.every((tok) => haystack.includes(tok))) continue
    }
    out.push({ ...group, documents: docs })
  }
  return out
}

/** Group pre-ordered meeting document rows by calendar year, preserving newest-first order. */
export function groupMeetingsByYear(
  meetings: readonly MeetingDocumentGroup[],
): { year: string; meetings: MeetingDocumentGroup[] }[] {
  const years: { year: string; meetings: MeetingDocumentGroup[] }[] = []
  const index = new Map<string, MeetingDocumentGroup[]>()
  for (const meeting of meetings) {
    const year = yearOfDoc(meeting.doc_date)
    let bucket = index.get(year)
    if (!bucket) {
      bucket = []
      index.set(year, bucket)
      years.push({ year, meetings: bucket })
    }
    bucket.push(meeting)
  }
  return years
}

/** Pick up to `limit` newest meetings that have at least one valid http(s) document URL. */
export function pickRecentDocuments(
  meetings: readonly MeetingDocumentGroup[],
  limit = 4,
): MeetingDocumentGroup[] {
  return filterMeetingDocuments(meetings, 'all', '').slice(0, Math.max(0, limit))
}
