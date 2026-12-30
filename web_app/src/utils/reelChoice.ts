// One choice at a time on Reels (#5589): a topic, a place, a state, a meeting or words. It lives in the address, so a reload
// and a shared link give the same clips and the same label. Pure, so it is tested.
import type { ReelQuery } from '../api/reels'
import { formatDateOnly } from '../lib/dates'
import { themeLabel } from '../lib/themeLabel'
import { isIsoDate } from './reelDateZoom'
import { CLIP_DATE, type PickedReel, type Reel } from './reels'
import { stateName } from './routeMeta'

export type ReelChoice = {
  kind: 'theme' | 'place' | 'state' | 'meeting' | 'q'
  value: string
  /** Optional town scope combined with a topic (`in_place` in URL, `place` in API) (#5718). */
  inPlace?: string
  /** Optional inclusive ISO date bounds (`from_date` / `to_date`) (#5718). */
  fromDate?: string
  toDate?: string
}

/** The shortest and longest words the API takes. */
export const SEARCH_MIN = 2
export const SEARCH_MAX = 80

/** The largest meeting id the API takes. */
const MEETING_MAX = 2_147_483_647

const VALID: Record<ReelChoice['kind'], (v: string) => boolean> = {
  q: (v) => v.length >= SEARCH_MIN && v.length <= SEARCH_MAX,
  meeting: (v) => /^[1-9]\d{0,9}$/.test(v) && Number(v) <= MEETING_MAX,
  place: (v) => v.length > 0 && v.length <= 120,
  state: (v) => /^[A-Z]{2}$/.test(v),
  theme: (v) => v.length > 0 && v.length <= 120,
}
const KINDS = Object.keys(VALID) as ReelChoice['kind'][]

/**
 * The choice in the address. Only one is on: with two in a hand-made link, the first of `KINDS`, and the label says which.
 * `?state=AL&city=…` is no choice: it is how a town picked in the header was written on this page before #5589.
 * Optional `from_date`, `to_date`, and `in_place` (with `theme`) narrow the chosen list while keeping `#5103` count parity.
 */
export function readChoice(params: URLSearchParams): ReelChoice | null {
  for (const kind of KINDS) {
    if (kind === 'state' && params.has('city')) continue
    const value = params.get(kind)?.trim() ?? ''
    if (!VALID[kind](value)) continue
    const out: ReelChoice = { kind, value }
    if (kind === 'theme') {
      const inPlace = params.get('in_place')?.trim() ?? ''
      if (VALID.place(inPlace)) out.inPlace = inPlace
    }
    const rawFrom = params.get('from_date')?.trim() ?? ''
    const rawTo = params.get('to_date')?.trim() ?? ''
    const validFrom = isIsoDate(rawFrom) ? rawFrom : undefined
    const validTo = isIsoDate(rawTo) ? rawTo : undefined
    if (validFrom && validTo && validFrom > validTo) {
      // Ignore inverted date ranges in hand-edited URLs rather than failing the API.
    } else {
      if (validFrom) out.fromDate = validFrom
      if (validTo) out.toDate = validTo
    }
    return out
  }
  return null
}

export const choiceKey = ({ kind, value, inPlace, fromDate, toDate }: ReelChoice): string =>
  [kind, value, inPlace ?? '', fromDate ?? '', toDate ?? ''].join(':')

/** URL search parameters representing a choice (preserving date zoom & town-scoped topic). */
export function choiceParams(choice: ReelChoice): URLSearchParams {
  const params = new URLSearchParams({ [choice.kind]: choice.value })
  if (choice.kind === 'theme' && choice.inPlace) params.set('in_place', choice.inPlace)
  if (choice.fromDate) params.set('from_date', choice.fromDate)
  if (choice.toDate) params.set('to_date', choice.toDate)
  return params
}

/** What the API is asked for. */
export function choiceQuery({ kind, value, inPlace, fromDate, toDate }: ReelChoice): ReelQuery {
  const query: ReelQuery = kind === 'meeting' ? { meeting: Number(value) } : { [kind]: value }
  if (kind === 'theme' && inPlace) query.place = inPlace
  if (fromDate) query.from_date = fromDate
  if (toDate) query.to_date = toDate
  return query
}

export const clipCount = (n: number): string => `${n.toLocaleString('en-US')} ${n === 1 ? 'clip' : 'clips'}`
export const playAllLabel = (n: number): string => `Play all ${n.toLocaleString('en-US')}`

const KIND_LABEL: Record<ReelChoice['kind'], string> = { theme: 'Topic', place: 'Place', state: 'State', meeting: 'Meeting', q: 'Search' }

/** What the bar says is on. A place and a meeting are named by their own clips, so `name` is null until one is here. */
export function choiceLabel({ kind, value, inPlace, fromDate, toDate }: ReelChoice, first: Pick<Reel, 'place' | 'date'> | undefined): { kind: string; name: string | null } {
  const baseName = {
    theme: () => {
      const label = themeLabel(value)
      return label && inPlace && first?.place ? `${label} · ${first.place}` : label
    },
    state: () => stateName(value) ?? value,
    q: () => `“${value}”`,
    place: () => first?.place || null,
    meeting: () => [first?.place, formatDateOnly(first?.date, CLIP_DATE)].filter(Boolean).join(' · ') || null,
  }[kind]()
  const fromFmt = formatDateOnly(fromDate, CLIP_DATE)
  const toFmt = formatDateOnly(toDate, CLIP_DATE)
  const range = fromFmt && toFmt ? `${fromFmt} – ${toFmt}` : fromFmt ? `from ${fromFmt}` : toFmt ? `through ${toFmt}` : null
  const name = baseName && range ? `${baseName} (${range})` : baseName
  return { kind: KIND_LABEL[kind], name }
}

/** Where the reader is in one list: the clip, its number in case that clip is skipped, and the moments chosen from it. */
export interface ListPlace {
  index: number
  id: string | null
  picked: PickedReel[]
}
export const LIST_START: ListPlace = { index: 0, id: null, picked: [] }

/** The number of the clip to show. A chosen list has an end after its last clip (`hasEnd`); a tab stays on its last clip. */
export function placeIn(shown: readonly Pick<Reel, 'id'>[], { index, id }: ListPlace, hasEnd: boolean): number {
  const at = id === null ? -1 : shown.findIndex((r) => r.id === id)
  return at >= 0 ? at : Math.min(index, hasEnd ? shown.length : shown.length - 1)
}

/**
 * `text` with `<mark>` around the searched words, for `highlightSnippet`. The API finds clips by the same rule
 * (`api/reel_search.py`): five letters or more anywhere, fewer where a word starts, one letter only on its own.
 */
export function markWords(text: string, q: string): string {
  const words = [...new Set(q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])].sort((a, b) => b.length - a.length)
  if (words.length === 0) return text
  const pattern = words.map((w) => (w.length >= 5 ? w : `(?<![\\p{L}\\p{N}])${w}${w.length === 1 ? '(?![\\p{L}\\p{N}])' : ''}`)).join('|')
  return text.replace(new RegExp(pattern, 'giu'), (found) => `<mark>${found}</mark>`)
}

type KeyPress = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'> & { target: unknown; repeat?: boolean }
const inside = (target: unknown, selector: string) => Boolean((target as Element | null)?.closest?.(selector))

/**
 * What a key does on Reels: the arrows change the clip, M opens or closes the Topic map (once, however long it is held),
 * Space plays. Nothing where the keyboard belongs to a field, and a button in focus keeps Space: it presses it.
 */
export function reelKey(e: KeyPress): 'next' | 'previous' | 'map' | 'play' | null {
  if (e.ctrlKey || e.metaKey || e.altKey || inside(e.target, 'input, textarea, select, [contenteditable="true"]')) return null
  if (e.key === 'ArrowDown') return 'next'
  if (e.key === 'ArrowUp') return 'previous'
  if (e.key.toLowerCase() === 'm') return e.repeat ? null : 'map'
  return e.key === ' ' && !inside(e.target, 'button, summary, [role="button"]') ? 'play' : null
}
