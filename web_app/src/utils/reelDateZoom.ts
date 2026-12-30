// Pure Scope + Date Zoom helpers for the Reels Topic Map (#5718).
// Steps reversibly around the current meeting date: This meeting -> ±30d -> ±90d -> ±180d -> All dates.
import { formatDateOnly } from '../lib/dates'
import { CLIP_DATE } from './reels'

export type MapScope = 'meeting' | 'town' | 'all'
export type DateZoom = 'meeting' | '30d' | '90d' | '180d' | 'all'

export const DATE_ZOOM_STEPS: readonly DateZoom[] = ['meeting', '30d', '90d', '180d', 'all']

export const DATE_ZOOM_LABEL: Record<DateZoom, string> = {
  meeting: 'This meeting',
  '30d': '±30 days',
  '90d': '±90 days',
  '180d': '±180 days',
  all: 'All dates',
}

const ZOOM_DAYS: Partial<Record<DateZoom, number>> = {
  '30d': 30,
  '90d': 90,
  '180d': 180,
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function isIsoDate(value: string | null | undefined): value is string {
  if (!value || !ISO_DATE.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const dt = new Date(Date.UTC(y!, m! - 1, d!))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays))
  const yyyy = String(dt.getUTCFullYear()).padStart(4, '0')
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(dt.getUTCDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

export interface DateWindow {
  from_date?: string
  to_date?: string
}

/** Compute inclusive ISO date bounds around `anchorDate` for the chosen zoom step. */
export function dateWindow(anchorDate: string | null | undefined, zoom: DateZoom): DateWindow {
  if (zoom === 'all' || !isIsoDate(anchorDate)) return {}
  if (zoom === 'meeting') return { from_date: anchorDate, to_date: anchorDate }
  const days = ZOOM_DAYS[zoom]
  if (!days) return {}
  return {
    from_date: shiftIsoDate(anchorDate, -days),
    to_date: shiftIsoDate(anchorDate, days),
  }
}

export function widenDateZoom(current: DateZoom): DateZoom {
  const idx = DATE_ZOOM_STEPS.indexOf(current)
  return idx >= 0 && idx < DATE_ZOOM_STEPS.length - 1 ? DATE_ZOOM_STEPS[idx + 1]! : current
}

export function narrowDateZoom(current: DateZoom): DateZoom {
  const idx = DATE_ZOOM_STEPS.indexOf(current)
  return idx > 0 ? DATE_ZOOM_STEPS[idx - 1]! : current
}

/** Transition (scope, dateZoom) when the reader picks a new geographic scope (#5718). */
export function applyScopeChange(
  nextScope: MapScope,
  currentZoom: DateZoom,
  hasAnchorDate: boolean,
): { scope: MapScope; dateZoom: DateZoom } {
  if (nextScope === 'meeting') return { scope: 'meeting', dateZoom: 'meeting' }
  return {
    scope: nextScope,
    dateZoom: currentZoom === 'meeting' ? (hasAnchorDate ? '90d' : 'all') : currentZoom,
  }
}

/** Transition (scope, dateZoom) when the reader widens or narrows Date Zoom (#5718). */
export function applyDateZoomChange(
  nextZoom: DateZoom,
  currentScope: MapScope,
  hasTown: boolean,
): { scope: MapScope; dateZoom: DateZoom } {
  if (nextZoom === 'meeting') return { scope: 'meeting', dateZoom: 'meeting' }
  return {
    scope: currentScope === 'meeting' ? (hasTown ? 'town' : 'all') : currentScope,
    dateZoom: nextZoom,
  }
}

/** Human-readable description of the active date window. */
export function describeDateWindow(anchorDate: string | null | undefined, zoom: DateZoom): string {
  if (zoom === 'all' || !isIsoDate(anchorDate)) return 'All dates'
  if (zoom === 'meeting') {
    const formatted = formatDateOnly(anchorDate, CLIP_DATE)
    return formatted ? `This meeting (${formatted})` : 'This meeting'
  }
  const { from_date, to_date } = dateWindow(anchorDate, zoom)
  const fromLabel = formatDateOnly(from_date, CLIP_DATE)
  const toLabel = formatDateOnly(to_date, CLIP_DATE)
  if (fromLabel && toLabel) return `${fromLabel} – ${toLabel} (${DATE_ZOOM_LABEL[zoom]})`
  return DATE_ZOOM_LABEL[zoom]
}
