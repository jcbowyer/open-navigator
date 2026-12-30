// Radial mind-map layout for Topics in Reels (#5640): starts on this meeting's topics at the center (zoom 1),
// fans out to related civic topics in other meetings (zoom 2), and zooms out to all topics across meetings (zoom 3).
// Every count comes strictly from the meeting's own clips and /reels/overview; nothing is fabricated.
import { themeLabel } from '../lib/themeLabel'
import { bubbleSize, type ThemeMoments } from './reelMap'

export type TopicZoom = 1 | 2 | 3

export type TopicFamily =
  | 'housing-and-zoning'
  | 'public-safety'
  | 'taxes-and-spending'
  | 'health'
  | 'schools'
  | 'streets-and-transit'
  | 'parks-and-recreation'
  | 'business-and-jobs'
  | 'technology'
  | 'public-works-and-utilities'
  | 'environment'
  | 'how-government-runs'

// Civic families aligned with api/decision_topics.py (#5566), ordered by precedence.
const FAMILY_RULES: readonly { family: TopicFamily; words: RegExp }[] = [
  {
    family: 'housing-and-zoning',
    words: /zoning|land use|land management|land subdivision|housing|residential|real (?:estate|property)|property rights|building codes|development review|^(?:urban |community |comprehensive )?planning\b|^urban development|^development$/i,
  },
  {
    family: 'public-safety',
    words: /public (?:safety|order)|emergency|police|criminal justice|disaster|fire protection|school safety/i,
  },
  {
    family: 'taxes-and-spending',
    words: /budget|financ|fiscal|tax(?:es|ation)?\b|revenue|procurement|pension|loan administration/i,
  },
  {
    family: 'health',
    words: /health|social services|human services|substance abuse|(?:public|child) welfare/i,
  },
  {
    family: 'schools',
    words: /^education|^school|curriculum|enrollment|student/i,
  },
  {
    family: 'streets-and-transit',
    words: /transport|traffic|transit\b|mobility|\bstreets?\b|\broads?\b/i,
  },
  {
    family: 'parks-and-recreation',
    words: /\bparks?\b|recreation|sports?\b|athletics/i,
  },
  {
    family: 'business-and-jobs',
    words: /economic|business|commercial|workforce development|alcohol|^licensing|tourism/i,
  },
  {
    family: 'technology',
    words: /technolog|telecommunications|data center|broadband/i,
  },
  {
    family: 'public-works-and-utilities',
    words: /infrastructure|public (?:works|buildings|facilities|utilities)|utilit|water|sewer|flood|energy|waste|^facilit|capital improvement|^construction/i,
  },
  {
    family: 'environment',
    words: /environment|conservation|climate|sustainability|coastal|wildlife|agriculture/i,
  },
  {
    family: 'how-government-runs',
    words: /govern|administrat|^legal|regulat|compliance|public policy|^policy|legislation|elections?\b|civic (?:engagement|leadership)|public engagement|community engagement|communications?$|personnel|human resources|labor relations|appointments|^operations$|municipal operations|intergovernmental/i,
  },
]

// Civic subjects that commonly intersect across local government meetings.
const RELATED_FAMILIES: Record<TopicFamily, readonly TopicFamily[]> = {
  'housing-and-zoning': ['streets-and-transit', 'public-works-and-utilities', 'taxes-and-spending', 'business-and-jobs', 'environment'],
  'public-safety': ['taxes-and-spending', 'health', 'streets-and-transit', 'schools', 'technology'],
  'taxes-and-spending': ['public-works-and-utilities', 'schools', 'public-safety', 'housing-and-zoning', 'how-government-runs'],
  health: ['public-safety', 'housing-and-zoning', 'schools', 'environment', 'taxes-and-spending'],
  schools: ['taxes-and-spending', 'public-safety', 'parks-and-recreation', 'health', 'streets-and-transit'],
  'streets-and-transit': ['public-works-and-utilities', 'housing-and-zoning', 'public-safety', 'parks-and-recreation', 'environment'],
  'parks-and-recreation': ['environment', 'public-works-and-utilities', 'schools', 'streets-and-transit', 'taxes-and-spending'],
  'business-and-jobs': ['housing-and-zoning', 'taxes-and-spending', 'technology', 'streets-and-transit', 'public-works-and-utilities'],
  technology: ['public-works-and-utilities', 'business-and-jobs', 'public-safety', 'environment', 'schools'],
  'public-works-and-utilities': ['housing-and-zoning', 'streets-and-transit', 'environment', 'taxes-and-spending', 'technology'],
  environment: ['public-works-and-utilities', 'parks-and-recreation', 'housing-and-zoning', 'health', 'technology'],
  'how-government-runs': ['taxes-and-spending', 'public-safety', 'housing-and-zoning', 'business-and-jobs', 'technology'],
}

export function topicFamily(theme: string | null | undefined): TopicFamily | null {
  const clean = (theme ?? '').replace(/[_-]+/g, ' ').trim()
  if (!clean) return null
  return FAMILY_RULES.find((r) => r.words.test(clean))?.family ?? null
}

export interface OverviewTheme {
  theme: string
  moments: number
}

export type MindMapRing = 'meeting' | 'related' | 'other'

export interface MindMapNode {
  theme: string
  label: string
  /** Number shown on the circle: this meeting's count at zoom 1, all-meetings count for fanned-out nodes. */
  count: number
  /** Clips in the current meeting. */
  meetingCount: number
  /** Total clips across all meetings from /reels/overview (null if overview is not loaded). */
  allCount: number | null
  ring: MindMapRing
  /** Percentage coordinate (0..100) inside the radial plot box. */
  x: number
  y: number
  /** Circle diameter in pixels (>= 44px for touch accessibility). */
  size: number
}

export interface MindMapEdge {
  key: string
  from: string
  to: string
  relation: 'same-family' | 'related-family' | 'other'
}

export interface MindMapLayout {
  zoom: TopicZoom
  nodes: MindMapNode[]
  edges: MindMapEdge[]
  /** Number of additional overview topics available beyond the drawn zoom-3 constellation. */
  hiddenCount: number
  /** Total other-meeting topics available to fan out into. */
  fanoutAvailable: number
}

export const MAX_RELATED = 6
export const MAX_OTHER = 6

/** Place `n` points evenly around a circle centered at (50, 50) with radius `r`, starting from top. */
function orbit(index: number, count: number, rx: number, ry: number, phase = -Math.PI / 2): { x: number; y: number } {
  if (count <= 1) return { x: 50, y: 50 }
  const angle = phase + (2 * Math.PI * index) / count
  return {
    x: Number((50 + rx * Math.cos(angle)).toFixed(2)),
    y: Number((50 + ry * Math.sin(angle)).toFixed(2)),
  }
}

/** Rank themes from other meetings by civic relatedness to `anchorThemes`, then by real clip count. */
export function rankRelatedThemes(
  meetingThemes: readonly ThemeMoments[],
  overviewThemes: readonly OverviewTheme[],
  focusTheme?: string | null,
): { theme: string; label: string; moments: number; relation: 'same-family' | 'related-family' | 'other'; anchor: string }[] {
  const inMeeting = new Set(meetingThemes.map((t) => t.theme))
  const orderedAnchors = focusTheme && inMeeting.has(focusTheme)
    ? [focusTheme, ...meetingThemes.map((t) => t.theme).filter((t) => t !== focusTheme)]
    : meetingThemes.map((t) => t.theme)
  const anchorFamilies = orderedAnchors.map((theme) => ({ theme, family: topicFamily(theme) }))

  const scored: {
    theme: string
    label: string
    moments: number
    relation: 'same-family' | 'related-family' | 'other'
    anchor: string
    rank: number
  }[] = []

  for (const item of overviewThemes) {
    if (inMeeting.has(item.theme) || item.moments <= 0) continue
    const label = themeLabel(item.theme)
    if (!label) continue
    const fam = topicFamily(item.theme)

    let relation: 'same-family' | 'related-family' | 'other' = 'other'
    let anchor = orderedAnchors[0] ?? ''
    let rank = 3

    if (fam) {
      const same = anchorFamilies.find((a) => a.family === fam)
      if (same) {
        relation = 'same-family'
        anchor = same.theme
        rank = 0
      } else {
        for (const a of anchorFamilies) {
          if (!a.family) continue
          const idx = RELATED_FAMILIES[a.family].indexOf(fam)
          if (idx !== -1) {
            relation = 'related-family'
            anchor = a.theme
            rank = 1 + idx * 0.1
            break
          }
        }
      }
    }
    scored.push({ theme: item.theme, label, moments: item.moments, relation, anchor, rank })
  }

  return scored.sort((a, b) => a.rank - b.rank || b.moments - a.moments || a.label.localeCompare(b.label))
}

/**
 * Build deterministic radial mind-map coordinates and branch edges for the requested zoom level.
 * - Zoom 1: This meeting's topics only, generously spaced in the center.
 * - Zoom 2: Meeting topics in the inner hub + up to 6 related topics from other meetings fanning out.
 * - Zoom 3: Full constellation adding top remaining topics from all meetings in an outer ring.
 */
export function buildMindMap(
  meetingThemes: readonly ThemeMoments[],
  overviewThemes: readonly OverviewTheme[],
  zoom: TopicZoom,
  focusTheme?: string | null,
): MindMapLayout {
  const overviewByTheme = new Map(overviewThemes.map((t) => [t.theme, t.moments]))
  const ranked = rankRelatedThemes(meetingThemes, overviewThemes, focusTheme)
  const related = zoom >= 2 ? ranked.slice(0, MAX_RELATED) : []
  const other = zoom === 3 ? ranked.slice(MAX_RELATED, MAX_RELATED + MAX_OTHER) : []
  const hiddenCount = zoom === 3 ? Math.max(0, ranked.length - related.length - other.length) : 0

  const nodes: MindMapNode[] = []
  const edges: MindMapEdge[] = []

  // Core ring: this meeting's topics
  const meetingMost = Math.max(1, ...meetingThemes.map((t) => t.moments.length))
  const coreRx = zoom === 1 ? (meetingThemes.length <= 2 ? 24 : 30) : meetingThemes.length === 1 ? 0 : 17
  const coreRy = zoom === 1 ? (meetingThemes.length <= 2 ? 18 : 28) : meetingThemes.length === 1 ? 0 : 16
  const coreMin = zoom === 1 ? 52 : 46
  const coreMax = zoom === 1 ? 82 : 60

  meetingThemes.forEach((t, i) => {
    const pos = meetingThemes.length === 1 ? { x: 50, y: 50 } : orbit(i, meetingThemes.length, coreRx, coreRy)
    const allCount = overviewByTheme.has(t.theme) ? overviewByTheme.get(t.theme)! : null
    nodes.push({
      theme: t.theme,
      label: t.label,
      count: t.moments.length,
      meetingCount: t.moments.length,
      allCount,
      ring: 'meeting',
      x: pos.x,
      y: pos.y,
      size: bubbleSize(t.moments.length, meetingMost, coreMin, coreMax),
    })
  })

  // Connect meeting topics together lightly when zoomed into a multi-topic meeting
  if (meetingThemes.length > 1) {
    for (let i = 0; i < meetingThemes.length; i++) {
      const a = meetingThemes[i]!
      const b = meetingThemes[(i + 1) % meetingThemes.length]!
      if (meetingThemes.length === 2 && i === 1) break
      edges.push({ key: `core:${a.theme}|${b.theme}`, from: a.theme, to: b.theme, relation: 'same-family' })
    }
  }

  // Middle orbit (zoom >= 2): related topics in other meetings fanning out from their anchor
  if (related.length > 0) {
    const relMost = Math.max(1, ...related.map((r) => r.moments))
    const relRx = zoom === 2 ? 38 : 32
    const relRy = zoom === 2 ? 37 : 30
    related.forEach((r, i) => {
      const pos = orbit(i, related.length, relRx, relRy, -Math.PI / 2 + Math.PI / related.length)
      nodes.push({
        theme: r.theme,
        label: r.label,
        count: r.moments,
        meetingCount: 0,
        allCount: r.moments,
        ring: 'related',
        x: pos.x,
        y: pos.y,
        size: bubbleSize(r.moments, relMost, 46, zoom === 2 ? 60 : 52),
      })
      if (r.anchor) {
        edges.push({ key: `fan:${r.anchor}|${r.theme}`, from: r.anchor, to: r.theme, relation: r.relation })
      }
    })
  }

  // Outer orbit (zoom === 3): remaining top topics across all meetings
  if (other.length > 0) {
    const othMost = Math.max(1, ...other.map((o) => o.moments))
    other.forEach((o, i) => {
      const pos = orbit(i, other.length, 45, 44, -Math.PI / 2)
      nodes.push({
        theme: o.theme,
        label: o.label,
        count: o.moments,
        meetingCount: 0,
        allCount: o.moments,
        ring: 'other',
        x: pos.x,
        y: pos.y,
        size: bubbleSize(o.moments, othMost, 44, 50),
      })
      if (o.anchor) {
        edges.push({ key: `out:${o.anchor}|${o.theme}`, from: o.anchor, to: o.theme, relation: o.relation })
      }
    })
  }

  return {
    zoom,
    nodes,
    edges,
    hiddenCount,
    fanoutAvailable: ranked.length,
  }
}
