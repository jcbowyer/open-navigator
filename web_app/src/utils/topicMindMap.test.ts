// @vitest-environment node
// Every record here is a test stand-in.
import { describe, expect, it } from 'vitest'
import type { Moment } from '../api/reelMap'
import { byTheme } from './reelMap'
import { buildMindMap, rankRelatedThemes, topicFamily, type OverviewTheme } from './topicMindMap'

const moment = (id: string, theme: string): Moment => ({
  event_decision_id: id,
  event_meeting_id: 42,
  video_id: 'abcdefghijk',
  start_seconds: 10,
  end_seconds: 45,
  headline: `Test moment ${id}`,
  jurisdiction_name: 'Testville city',
  state_code: 'AL',
  meeting_date: '2026-02-01',
  theme,
  officials: [],
})

const overviewSample: OverviewTheme[] = [
  { theme: 'Zoning', moments: 180 },
  { theme: 'Affordable Housing', moments: 95 },
  { theme: 'Traffic Safety', moments: 120 },
  { theme: 'Water and Sewer', moments: 88 },
  { theme: 'Property Taxes', moments: 210 },
  { theme: 'Data Centers', moments: 75 },
  { theme: 'Parks and Recreation', moments: 150 },
  { theme: 'School Curriculum', moments: 64 },
  { theme: 'Public Safety', moments: 140 },
  { theme: 'Climate Resilience', moments: 52 },
  { theme: 'Economic Development', moments: 110 },
  { theme: 'Public Health', moments: 47 },
  { theme: 'Animal Shelter', moments: 30 },
  { theme: 'Library Hours', moments: 19 },
]

describe('topicFamily', () => {
  it('classifies standard local government topics into civic families', () => {
    expect(topicFamily('Zoning')).toBe('housing-and-zoning')
    expect(topicFamily('Affordable Housing')).toBe('housing-and-zoning')
    expect(topicFamily('Traffic Safety')).toBe('streets-and-transit')
    expect(topicFamily('Water and Sewer')).toBe('public-works-and-utilities')
    expect(topicFamily('Data Centers')).toBe('technology')
    expect(topicFamily('Broadband')).toBe('technology')
    expect(topicFamily('Road Maintenance')).toBe('streets-and-transit')
    expect(topicFamily('Property Taxes')).toBe('taxes-and-spending')
    expect(topicFamily('Parks and Recreation')).toBe('parks-and-recreation')
    expect(topicFamily('Municipal Elections')).toBe('how-government-runs')
    expect(topicFamily('')).toBeNull()
    expect(topicFamily('Animal Shelter')).toBeNull()
  })
})

describe('rankRelatedThemes', () => {
  it('ranks same-family themes first, then related civic families, excluding current meeting themes', () => {
    const meeting = byTheme([moment('1', 'Zoning')])
    const ranked = rankRelatedThemes(meeting, overviewSample, 'Zoning')

    expect(ranked.some((r) => r.theme === 'Zoning')).toBe(false)
    expect(ranked[0]?.theme).toBe('Affordable Housing')
    expect(ranked[0]?.relation).toBe('same-family')
    expect(ranked[0]?.anchor).toBe('Zoning')

    // Next should be related civic families (streets-and-transit, public-works-and-utilities, etc.) before uncategorized themes
    const relatedIdx = ranked.findIndex((r) => r.theme === 'Traffic Safety')
    const otherIdx = ranked.findIndex((r) => r.theme === 'Animal Shelter')
    expect(relatedIdx).toBeGreaterThan(0)
    expect(otherIdx).toBeGreaterThan(relatedIdx)
    expect(ranked[otherIdx]?.relation).toBe('other')
  })

  it('skips zero-count, empty, and __unthemed__ overview themes', () => {
    const meeting = byTheme([moment('1', 'Zoning')])
    const ranked = rankRelatedThemes(meeting, [
      { theme: '__unthemed__', moments: 999 },
      { theme: '   ', moments: 50 },
      { theme: 'Empty Topic', moments: 0 },
      { theme: 'Affordable Housing', moments: 12 },
    ])
    expect(ranked.map((r) => r.theme)).toEqual(['Affordable Housing'])
  })
})

describe('buildMindMap', () => {
  it('starts on this meeting at zoom 1 with real counts and >=44px circles', () => {
    const meeting = byTheme([moment('1', 'Zoning'), moment('2', 'Zoning'), moment('3', 'Parks and Recreation')])
    const layout = buildMindMap(meeting, overviewSample, 1)

    expect(layout.zoom).toBe(1)
    expect(layout.nodes).toHaveLength(2)
    expect(layout.nodes.every((n) => n.ring === 'meeting')).toBe(true)
    expect(layout.nodes.every((n) => n.size >= 44)).toBe(true)
    expect(layout.nodes.every((n) => n.x >= 0 && n.x <= 100 && n.y >= 0 && n.y <= 100)).toBe(true)

    const zoning = layout.nodes.find((n) => n.theme === 'Zoning')!
    expect(zoning.count).toBe(2)
    expect(zoning.meetingCount).toBe(2)
    expect(zoning.allCount).toBe(180)
    expect(layout.fanoutAvailable).toBe(overviewSample.length - 2)
  })

  it('fans out to related topics in other meetings at zoom 2 with branch edges', () => {
    const meeting = byTheme([moment('1', 'Zoning')])
    const layout = buildMindMap(meeting, overviewSample, 2, 'Zoning')

    const meetingNodes = layout.nodes.filter((n) => n.ring === 'meeting')
    const relatedNodes = layout.nodes.filter((n) => n.ring === 'related')
    expect(meetingNodes).toHaveLength(1)
    expect(relatedNodes).toHaveLength(6)
    expect(layout.edges.filter((e) => e.from === 'Zoning')).toHaveLength(6)
    expect(relatedNodes[0]?.theme).toBe('Affordable Housing')
    expect(relatedNodes[0]?.count).toBe(95)
    expect(relatedNodes[0]?.meetingCount).toBe(0)
    expect(relatedNodes.every((n) => n.size >= 44)).toBe(true)
  })

  it('zooms out to outer ring at zoom 3 and reports exact hiddenCount', () => {
    const meeting = byTheme([moment('1', 'Zoning')])
    const layout = buildMindMap(meeting, overviewSample, 3, 'Zoning')

    const meetingNodes = layout.nodes.filter((n) => n.ring === 'meeting')
    const relatedNodes = layout.nodes.filter((n) => n.ring === 'related')
    const otherNodes = layout.nodes.filter((n) => n.ring === 'other')

    expect(meetingNodes).toHaveLength(1)
    expect(relatedNodes).toHaveLength(6)
    expect(otherNodes).toHaveLength(6)
    // overviewSample has 14 themes: 1 in meeting + 6 related + 6 other = 13 shown, 1 remaining
    expect(layout.hiddenCount).toBe(1)
    expect(layout.nodes.every((n) => n.size >= 44)).toBe(true)
    expect(layout.nodes.every((n) => n.x >= 0 && n.x <= 100 && n.y >= 0 && n.y <= 100)).toBe(true)
  })

  it('handles meetings with zero tagged topics gracefully when zoomed out', () => {
    const layout = buildMindMap([], overviewSample, 2)
    expect(layout.nodes).toHaveLength(6)
    expect(layout.nodes.every((n) => n.ring === 'related')).toBe(true)
    expect(layout.edges).toHaveLength(0)
  })
})
