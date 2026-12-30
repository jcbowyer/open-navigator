// One choice at a time on Reels (#5589): a topic, a place, a state, a meeting or words. It lives in the address, so a reload
// and a shared link give the same clips and the same label. Pure, so it is tested.
import type { ReelQuery } from '../api/reels'
import { formatDateOnly } from '../lib/dates'
import { themeLabel } from '../lib/themeLabel'
import { CLIP_DATE, type PickedReel, type Reel } from './reels'
import { stateName } from './routeMeta'

export type ReelChoice = { kind: 'theme' | 'place' | 'state' | 'meeting' | 'q'; value: string }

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
 */
export function readChoice(params: URLSearchParams): ReelChoice | null {
  for (const kind of KINDS) {
    if (kind === 'state' && params.has('city')) continue
    const value = params.get(kind)?.trim() ?? ''
    if (VALID[kind](value)) return { kind, value }
  }
  return null
}

export const choiceKey = ({ kind, value }: ReelChoice): string => `${kind}:${value}`

/** What the API is asked for. */
export const choiceQuery = ({ kind, value }: ReelChoice): ReelQuery => (kind === 'meeting' ? { meeting: Number(value) } : { [kind]: value })

export const clipCount = (n: number): string => `${n.toLocaleString('en-US')} ${n === 1 ? 'clip' : 'clips'}`
export const playAllLabel = (n: number): string => `Play all ${n.toLocaleString('en-US')}`

const KIND_LABEL: Record<ReelChoice['kind'], string> = { theme: 'Topic', place: 'Place', state: 'State', meeting: 'Meeting', q: 'Search' }

/** What the bar says is on. A place and a meeting are named by their own clips, so `name` is null until one is here. */
export function choiceLabel({ kind, value }: ReelChoice, first: Pick<Reel, 'place' | 'date'> | undefined): { kind: string; name: string | null } {
  const name = {
    theme: () => themeLabel(value),
    state: () => stateName(value) ?? value,
    q: () => `“${value}”`,
    place: () => first?.place || null,
    meeting: () => [first?.place, formatDateOnly(first?.date, CLIP_DATE)].filter(Boolean).join(' · ') || null,
  }[kind]()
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
type WheelInput = Pick<WheelEvent, 'deltaX' | 'deltaY' | 'deltaMode' | 'ctrlKey' | 'metaKey'> & { target: unknown }
const inside = (target: unknown, selector: string) => Boolean((target as Element | null)?.closest?.(selector))

/** Vertical scroll distance (px) needed to step one clip, cooldown (ms), and continuous-inertia pause threshold (ms) (#5643). */
export const WHEEL_MIN_DELTA = 32
export const WHEEL_COOLDOWN_MS = 550
export const WHEEL_INERTIA_GAP_MS = 140

export interface WheelState {
  lastStepAt: number
  lastEventAt: number
  accum: number
  tail: boolean
}
export const WHEEL_START: WheelState = { lastStepAt: 0, lastEventAt: 0, accum: 0, tail: false }

const SCROLL_OWNERS =
  'input, textarea, select, [contenteditable="true"], header, [role="dialog"], [role="listbox"], [role="menu"], .sh-dd-menu, [data-testid="meeting-panel"], [data-testid="panel-list"]'
const KEY_SCROLL_OWNERS = '[data-testid="meeting-panel"], [data-testid="panel-list"], [role="listbox"], [role="menu"], .sh-dd-menu'

/**
 * What a key does on Reels: Up/Down arrows and Page Up/Page Down change the clip, M opens or closes the Topic map
 * (once, however long it is held), Space plays. Nothing where the keyboard belongs to a field or an open dropdown/panel
 * list, and a button in focus keeps Space: it presses it.
 */
export function reelKey(e: KeyPress): 'next' | 'previous' | 'map' | 'play' | null {
  if (e.ctrlKey || e.metaKey || e.altKey || inside(e.target, 'input, textarea, select, [contenteditable="true"]')) return null
  if (e.key.toLowerCase() === 'm') return e.repeat ? null : 'map'
  if (inside(e.target, KEY_SCROLL_OWNERS)) return null
  if (e.key === 'ArrowDown' || e.key === 'PageDown') return 'next'
  if (e.key === 'ArrowUp' || e.key === 'PageUp') return 'previous'
  return e.key === ' ' && !inside(e.target, 'button, summary, [role="button"]') ? 'play' : null
}

/**
 * Desktop wheel / trackpad scroll navigation (#5643):
 * - Returns `action: null` when the pointer is over a container that owns its own scroll (header dropdowns, search
 *   suggestions, MeetingPanel, dialogs, inputs) or during pinch-zoom / horizontal swipes so native scroll runs untouched.
 * - Returns `action: 'next' | 'previous'` once vertical delta reaches `WHEEL_MIN_DELTA`.
 * - Returns `action: 'absorb'` during cooldown, continuous trackpad inertia tails, or sub-threshold slow scrolls so the
 *   caller prevents page-scroll leaks into the footer without double-stepping.
 */
export function reelWheel(
  e: WheelInput,
  state: WheelState,
  now: number,
): { action: 'next' | 'previous' | 'absorb' | null; state: WheelState } {
  if (e.ctrlKey || e.metaKey || inside(e.target, SCROLL_OWNERS)) return { action: null, state }
  const scale = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 400 : 1
  const dy = e.deltaY * scale
  const dx = e.deltaX * scale
  if (dy === 0 || Math.abs(dx) > Math.abs(dy)) return { action: null, state }

  const sinceStep = now - state.lastStepAt
  const sinceEvent = now - state.lastEventAt
  if (state.tail && (sinceStep < WHEEL_COOLDOWN_MS || sinceEvent < WHEEL_INERTIA_GAP_MS)) {
    return { action: 'absorb', state: { ...state, lastEventAt: now, accum: 0, tail: true } }
  }

  // Accumulate slow trackpad frames within one gesture; reset after a pause or direction reversal.
  const sameGesture = !state.tail && state.lastEventAt > 0 && sinceEvent < WHEEL_INERTIA_GAP_MS && Math.sign(state.accum) === Math.sign(dy)
  const accum = (sameGesture ? state.accum : 0) + dy
  if (Math.abs(accum) < WHEEL_MIN_DELTA) {
    return { action: 'absorb', state: { ...state, lastEventAt: now, accum, tail: false } }
  }
  return {
    action: accum > 0 ? 'next' : 'previous',
    state: { lastStepAt: now, lastEventAt: now, accum: 0, tail: true },
  }
}
