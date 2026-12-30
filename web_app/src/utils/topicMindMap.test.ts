// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Moment } from '../api/reelMap'
import { byTheme } from './reelMap'
import {
  buildFocusTopicGraph,
  filterTopicsByQuery,
  groupThemesByFamily,
  topicFamily,
} from './topicMindMap'

const m = (id: string, theme: string): Moment => ({
  event_decision_id: id,
  event_meeting_id: 10,
  video_id: 'abcdefghijk',
  start_seconds: 10,
  end_seconds: 50,
  headline: `Item ${id}`,
  theme,
  officials: [],
})

describe('topicMindMap v2 (#5718)', () => {
  it('classifies themes into canonical DECISION_TOPICS families', () => {
    expect(topicFamily('Zoning and Land Use')).toBe('housing-and-zoning')
    expect(topicFamily('Municipal Budget & Taxes')).toBe('taxes-and-spending')
    expect(topicFamily('Transportation and Mobility')).toBe('streets-and-transit')
    expect(topicFamily('Public Safety and Policing')).toBe('public-safety')
    expect(topicFamily('Water Utilities')).toBe('public-works-and-utilities')
    expect(topicFamily('')).toBeNull()
  })

  it('distinguishes real observed co-occurrences (solid) from civic family suggestions (dashed) without fabricating counts', () => {
    const meetingThemes = byTheme([m('d1', 'Zoning and Land Use')])
    const scopeThemes = [
      { theme: 'Zoning and Land Use', moments: 25 },
      { theme: 'Transportation and Mobility', moments: 18 },
      { theme: 'Housing Affordability', moments: 12 },
      { theme: 'Parks and Recreation', moments: 9 },
    ]
    const cooccurrences = [
      { a: 'Transportation and Mobility', b: 'Zoning and Land Use', meetings: 4 },
    ]

    const graph = buildFocusTopicGraph({
      focusTheme: 'Zoning and Land Use',
      meetingThemes,
      scopeThemes,
      cooccurrences,
    })

    expect(graph.center?.theme).toBe('Zoning and Land Use')
    expect(graph.observedCount).toBe(1)
    expect(graph.suggestedCount).toBeGreaterThanOrEqual(1)

    const observed = graph.nodes.find((n) => n.theme === 'Transportation and Mobility')
    expect(observed?.edgeKind).toBe('cooccurrence')
    expect(observed?.sharedMeetings).toBe(4)

    const suggested = graph.nodes.find((n) => n.theme === 'Housing Affordability')
    expect(suggested?.edgeKind).toBe('family')
    expect(suggested?.sharedMeetings).toBe(0)

    // Every node keeps >= 44px touch target size and coordinates within 0..100.
    for (const node of graph.nodes) {
      expect(node.size).toBeGreaterThanOrEqual(44)
      expect(node.x).toBeGreaterThan(0)
      expect(node.x).toBeLessThan(100)
      expect(node.y).toBeGreaterThan(0)
      expect(node.y).toBeLessThan(100)
    }
  })

  it('groups themes into canonical subject families with exact summed counts', () => {
    const groups = groupThemesByFamily(
      [
        { theme: 'Zoning and Land Use', moments: 20 },
        { theme: 'Residential Housing', moments: 10 },
        { theme: 'Parks', moments: 7 },
      ],
      [],
    )
    expect(groups[0]).toMatchObject({
      family: 'housing-and-zoning',
      label: 'Housing and zoning',
      totalClips: 30,
    })
    expect(groups[0]?.themes.map((t) => t.theme)).toEqual(['Zoning and Land Use', 'Residential Housing'])
    expect(groups[1]).toMatchObject({
      family: 'parks-and-recreation',
      totalClips: 7,
    })
  })

  it('filters topics by multi-token query matching either topic label or subject family', () => {
    const items = [
      { theme: 'Zoning and Land Use', label: 'Zoning and land use' },
      { theme: 'Water and Sewer', label: 'Water and sewer' },
      { theme: 'Parks', label: 'Parks' },
    ]
    expect(filterTopicsByQuery(items, 'housing zoning')).toHaveLength(1)
    expect(filterTopicsByQuery(items, 'utilities water').map((i) => i.theme)).toEqual(['Water and Sewer'])
    expect(filterTopicsByQuery(items, 'nonexistent')).toEqual([])
  })
})
