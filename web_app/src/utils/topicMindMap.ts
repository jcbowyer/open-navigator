// Focus-and-context Topic Graph v2 for Reels (#5718):
// - Real observed same-meeting co-occurrence edges (solid lines, exact meeting counts from /api/reels/overview or current meeting)
// - Civic subject-family suggestions (dashed lines aligned with api/decision_topics.py, never claiming shared meetings)
// - Subject-family zoom-out grouping themes into canonical civic subjects with summed real clip counts
// - Inline multi-token topic search. Pure functions, fully unit-tested.
import type { ThemePair } from '../api/reelMap'
import { themeLabel } from '../lib/themeLabel'
import { bubbleSize, type ThemeMoments } from './reelMap'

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

export const FAMILY_LABELS: Record<TopicFamily, string> = {
  'housing-and-zoning': 'Housing and zoning',
  'public-safety': 'Public safety',
  'taxes-and-spending': 'Taxes and spending',
  health: 'Health and social services',
  schools: 'Schools and education',
  'streets-and-transit': 'Streets and transit',
  'parks-and-recreation': 'Parks and recreation',
  'business-and-jobs': 'Business and jobs',
  technology: 'Technology',
  'public-works-and-utilities': 'Public works and utilities',
  environment: 'Environment',
  'how-government-runs': 'How government runs',
}

// Canonical keyword rules aligned with api/decision_topics.py (#5566), ordered by precedence,
// with a small superset (streets/roads, data center/broadband) for common AI theme wordings.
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

export function familyLabel(family: TopicFamily | null): string {
  return family ? FAMILY_LABELS[family] : 'Other civic topics'
}

export interface OverviewTheme {
  theme: string
  moments: number
}

export type EdgeKind = 'cooccurrence' | 'family'

export interface TopicGraphNode {
  theme: string
  label: string
  family: TopicFamily | null
  count: number
  meetingCount: number
  scopeCount: number | null
  isCenter: boolean
  edgeKind: EdgeKind | null
  /** Real count of recorded meetings where this topic appeared with the center topic (0 for family suggestions). */
  sharedMeetings: number
  /** Percentage coordinates (0..100) inside the radial canvas. */
  x: number
  y: number
  /** Circle diameter in px (>= 44px for touch accessibility). */
  size: number
}

export interface TopicGraphEdge {
  from: string
  to: string
  kind: EdgeKind
  sharedMeetings: number
}

export interface TopicGraphLayout {
  center: TopicGraphNode | null
  nodes: TopicGraphNode[]
  edges: TopicGraphEdge[]
  observedCount: number
  suggestedCount: number
}

export interface TopicFamilyGroup {
  family: TopicFamily | 'other'
  label: string
  totalClips: number
  themes: { theme: string; label: string; count: number; meetingCount: number }[]
}

const MAX_NEIGHBORS = 8

/** Build an undirected lookup of real observed shared-meeting counts between themes. */
export function buildCooccurrenceMap(
  cooccurrences: readonly ThemePair[],
  meetingThemes: readonly ThemeMoments[],
): Map<string, Map<string, number>> {
  const map = new Map<string, Map<string, number>>()
  const add = (a: string, b: string, meetings: number) => {
    if (!a || !b || a === b || meetings <= 0) return
    if (!map.has(a)) map.set(a, new Map())
    if (!map.has(b)) map.set(b, new Map())
    const prevA = map.get(a)!.get(b) ?? 0
    if (meetings > prevA) map.get(a)!.set(b, meetings)
    const prevB = map.get(b)!.get(a) ?? 0
    if (meetings > prevB) map.get(b)!.set(a, meetings)
  }

  for (const pair of cooccurrences) {
    add(pair.a, pair.b, pair.meetings)
  }
  // If we have multiple themes in the current meeting and no larger count already exists,
  // they genuinely appeared together in at least this 1 recorded meeting.
  if (meetingThemes.length > 1) {
    for (let i = 0; i < meetingThemes.length; i++) {
      for (let j = i + 1; j < meetingThemes.length; j++) {
        add(meetingThemes[i]!.theme, meetingThemes[j]!.theme, 1)
      }
    }
  }
  return map
}

function ringPosition(index: number, total: number, radiusX: number, radiusY: number): { x: number; y: number } {
  if (total <= 0) return { x: 50, y: 50 }
  const angle = -Math.PI / 2 + (2 * Math.PI * index) / total
  return {
    x: Number((50 + radiusX * Math.cos(angle)).toFixed(2)),
    y: Number((50 + radiusY * Math.sin(angle)).toFixed(2)),
  }
}

/**
 * Build a deterministic focus-and-context topic graph centered on `focusTheme`.
 * Solid edges represent real observed same-meeting co-occurrences; dashed edges represent
 * civic subject-family suggestions (never claiming shared meetings).
 */
export function buildFocusTopicGraph({
  focusTheme,
  meetingThemes,
  scopeThemes,
  cooccurrences,
  maxNeighbors = MAX_NEIGHBORS,
}: {
  focusTheme: string | null
  meetingThemes: readonly ThemeMoments[]
  scopeThemes: readonly OverviewTheme[]
  cooccurrences: readonly ThemePair[]
  maxNeighbors?: number
}): TopicGraphLayout {
  const meetingCounts = new Map<string, number>()
  for (const t of meetingThemes) meetingCounts.set(t.theme, t.moments.length)

  const scopeCounts = new Map<string, number>()
  for (const t of scopeThemes) {
    if (themeLabel(t.theme)) scopeCounts.set(t.theme, t.moments)
  }

  const allThemes = new Set<string>([...meetingCounts.keys(), ...scopeCounts.keys()])
  const chosenCenter =
    (focusTheme && allThemes.has(focusTheme) ? focusTheme : null) ??
    meetingThemes[0]?.theme ??
    scopeThemes.find((t) => Boolean(themeLabel(t.theme)))?.theme ??
    null

  if (!chosenCenter) {
    return { center: null, nodes: [], edges: [], observedCount: 0, suggestedCount: 0 }
  }

  const centerLabel = themeLabel(chosenCenter) ?? chosenCenter
  const centerMeeting = meetingCounts.get(chosenCenter) ?? 0
  const centerScope = scopeCounts.get(chosenCenter) ?? null
  const centerCount = centerScope ?? centerMeeting
  const centerFamily = topicFamily(chosenCenter)
  const coocMap = buildCooccurrenceMap(cooccurrences, meetingThemes)
  const centerNeighbors = coocMap.get(chosenCenter) ?? new Map<string, number>()

  // 1. Real observed co-occurring topics first, ordered by shared meetings desc, then clips desc.
  const observed: { theme: string; label: string; sharedMeetings: number; count: number }[] = []
  for (const [neighbor, shared] of centerNeighbors.entries()) {
    const label = themeLabel(neighbor)
    if (!label || !allThemes.has(neighbor)) continue
    const count = scopeCounts.get(neighbor) ?? meetingCounts.get(neighbor) ?? 0
    if (count <= 0) continue
    observed.push({ theme: neighbor, label, sharedMeetings: shared, count })
  }
  observed.sort((a, b) => b.sharedMeetings - a.sharedMeetings || b.count - a.count || a.label.localeCompare(b.label))

  const seen = new Set<string>([chosenCenter])
  const selectedObserved = observed.slice(0, maxNeighbors)
  for (const o of selectedObserved) seen.add(o.theme)

  // 2. Fill remaining slots (if any) with civic subject-family suggestions (dashed lines, sharedMeetings = 0).
  const suggested: { theme: string; label: string; count: number; rank: number }[] = []
  const relatedFams = new Set<TopicFamily>(centerFamily ? [centerFamily, ...RELATED_FAMILIES[centerFamily]] : [])
  if (selectedObserved.length < maxNeighbors) {
    for (const theme of allThemes) {
      if (seen.has(theme)) continue
      const label = themeLabel(theme)
      if (!label) continue
      const count = scopeCounts.get(theme) ?? meetingCounts.get(theme) ?? 0
      if (count <= 0) continue
      const fam = topicFamily(theme)
      if (!fam || !relatedFams.has(fam)) continue
      const rank = fam === centerFamily ? 0 : 1
      suggested.push({ theme, label, count, rank })
    }
    suggested.sort((a, b) => a.rank - b.rank || b.count - a.count || a.label.localeCompare(b.label))
  }
  const selectedSuggested = suggested.slice(0, Math.max(0, maxNeighbors - selectedObserved.length))

  const maxCount = Math.max(
    centerCount,
    ...selectedObserved.map((n) => n.count),
    ...selectedSuggested.map((n) => n.count),
    1,
  )

  const centerNode: TopicGraphNode = {
    theme: chosenCenter,
    label: centerLabel,
    family: centerFamily,
    count: centerCount,
    meetingCount: centerMeeting,
    scopeCount: centerScope,
    isCenter: true,
    edgeKind: null,
    sharedMeetings: 0,
    x: 50,
    y: 50,
    size: Math.max(66, Math.round(bubbleSize(centerCount, maxCount) * 0.92)),
  }

  const ringItems: { theme: string; label: string; count: number; edgeKind: EdgeKind; sharedMeetings: number }[] = [
    ...selectedObserved.map((o) => ({ ...o, edgeKind: 'cooccurrence' as const })),
    ...selectedSuggested.map((s) => ({
      theme: s.theme,
      label: s.label,
      count: s.count,
      edgeKind: 'family' as const,
      sharedMeetings: 0,
    })),
  ]

  const neighborNodes: TopicGraphNode[] = ringItems.map((item, idx) => {
    const pos = ringPosition(idx, ringItems.length, 37, 36)
    return {
      theme: item.theme,
      label: item.label,
      family: topicFamily(item.theme),
      count: item.count,
      meetingCount: meetingCounts.get(item.theme) ?? 0,
      scopeCount: scopeCounts.get(item.theme) ?? null,
      isCenter: false,
      edgeKind: item.edgeKind,
      sharedMeetings: item.sharedMeetings,
      x: pos.x,
      y: pos.y,
      size: Math.max(46, Math.round(bubbleSize(item.count, maxCount) * 0.72)),
    }
  })

  const edges: TopicGraphEdge[] = neighborNodes.map((n) => ({
    from: chosenCenter,
    to: n.theme,
    kind: n.edgeKind!,
    sharedMeetings: n.sharedMeetings,
  }))

  return {
    center: centerNode,
    nodes: [centerNode, ...neighborNodes],
    edges,
    observedCount: selectedObserved.length,
    suggestedCount: selectedSuggested.length,
  }
}

/** Group available themes into canonical DECISION_TOPICS subject families with exact summed counts. */
export function groupThemesByFamily(
  scopeThemes: readonly OverviewTheme[],
  meetingThemes: readonly ThemeMoments[],
): TopicFamilyGroup[] {
  const meetingCounts = new Map<string, number>()
  for (const t of meetingThemes) meetingCounts.set(t.theme, t.moments.length)

  const merged = new Map<string, { theme: string; label: string; count: number; meetingCount: number }>()
  for (const t of scopeThemes) {
    const label = themeLabel(t.theme)
    if (!label || t.moments <= 0) continue
    merged.set(t.theme, {
      theme: t.theme,
      label,
      count: t.moments,
      meetingCount: meetingCounts.get(t.theme) ?? 0,
    })
  }
  for (const t of meetingThemes) {
    if (!merged.has(t.theme)) {
      const label = themeLabel(t.theme) ?? t.label
      merged.set(t.theme, {
        theme: t.theme,
        label,
        count: t.moments.length,
        meetingCount: t.moments.length,
      })
    }
  }

  const byFam = new Map<TopicFamily | 'other', TopicFamilyGroup>()
  for (const item of merged.values()) {
    const fam = topicFamily(item.theme) ?? 'other'
    const existing = byFam.get(fam)
    if (existing) {
      existing.totalClips += item.count
      existing.themes.push(item)
    } else {
      byFam.set(fam, {
        family: fam,
        label: fam === 'other' ? 'Other civic topics' : FAMILY_LABELS[fam],
        totalClips: item.count,
        themes: [item],
      })
    }
  }

  return [...byFam.values()]
    .map((g) => ({
      ...g,
      themes: [...g.themes].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    }))
    .sort((a, b) => b.totalClips - a.totalClips || a.label.localeCompare(b.label))
}

/** Multi-token search across topic labels and canonical subject family names. */
export function filterTopicsByQuery<T extends { theme: string; label: string }>(
  items: readonly T[],
  query: string,
): T[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return [...items]
  return items.filter((item) => {
    const fam = familyLabel(topicFamily(item.theme))
    const haystack = `${item.label} ${item.theme} ${fam}`.toLowerCase()
    return tokens.every((tok) => haystack.includes(tok))
  })
}
