// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  applyDateZoomChange,
  applyScopeChange,
  DATE_ZOOM_STEPS,
  dateWindow,
  describeDateWindow,
  isIsoDate,
  narrowDateZoom,
  widenDateZoom,
} from './reelDateZoom'

describe('reelDateZoom (#5718)', () => {
  it('validates real ISO calendar dates and rejects malformed or impossible dates', () => {
    expect(isIsoDate('2026-12-01')).toBe(true)
    expect(isIsoDate('2024-02-29')).toBe(true)
    expect(isIsoDate('2026-02-29')).toBe(false)
    expect(isIsoDate('2026-13-01')).toBe(false)
    expect(isIsoDate('not-a-date')).toBe(false)
    expect(isIsoDate(null)).toBe(false)
  })

  it('computes centered inclusive UTC date windows without timezone drift', () => {
    expect(dateWindow('2026-03-15', 'meeting')).toEqual({ from_date: '2026-03-15', to_date: '2026-03-15' })
    expect(dateWindow('2026-03-15', '30d')).toEqual({ from_date: '2026-02-13', to_date: '2026-04-14' })
    expect(dateWindow('2026-03-15', '90d')).toEqual({ from_date: '2025-12-15', to_date: '2026-06-13' })
    expect(dateWindow('2026-03-15', '180d')).toEqual({ from_date: '2025-09-16', to_date: '2026-09-11' })
    expect(dateWindow('2026-03-15', 'all')).toEqual({})
    expect(dateWindow(null, '30d')).toEqual({})
  })

  it('steps reversibly across all zoom levels and clamps at ends', () => {
    expect(DATE_ZOOM_STEPS).toEqual(['meeting', '30d', '90d', '180d', 'all'])
    expect(widenDateZoom('meeting')).toBe('30d')
    expect(widenDateZoom('30d')).toBe('90d')
    expect(widenDateZoom('90d')).toBe('180d')
    expect(widenDateZoom('180d')).toBe('all')
    expect(widenDateZoom('all')).toBe('all')

    expect(narrowDateZoom('all')).toBe('180d')
    expect(narrowDateZoom('180d')).toBe('90d')
    expect(narrowDateZoom('90d')).toBe('30d')
    expect(narrowDateZoom('30d')).toBe('meeting')
    expect(narrowDateZoom('meeting')).toBe('meeting')
  })

  it('couples scope and date zoom reversibly when widening from or narrowing to one meeting', () => {
    expect(applyScopeChange('town', 'meeting', true)).toEqual({ scope: 'town', dateZoom: '90d' })
    expect(applyScopeChange('all', 'meeting', false)).toEqual({ scope: 'all', dateZoom: 'all' })
    expect(applyScopeChange('all', '30d', true)).toEqual({ scope: 'all', dateZoom: '30d' })
    expect(applyScopeChange('meeting', '90d', true)).toEqual({ scope: 'meeting', dateZoom: 'meeting' })

    expect(applyDateZoomChange('30d', 'meeting', true)).toEqual({ scope: 'town', dateZoom: '30d' })
    expect(applyDateZoomChange('30d', 'meeting', false)).toEqual({ scope: 'all', dateZoom: '30d' })
    expect(applyDateZoomChange('180d', 'all', true)).toEqual({ scope: 'all', dateZoom: '180d' })
    expect(applyDateZoomChange('meeting', 'town', true)).toEqual({ scope: 'meeting', dateZoom: 'meeting' })
  })

  it('describes active date windows clearly', () => {
    expect(describeDateWindow('2026-03-15', 'all')).toBe('All dates')
    expect(describeDateWindow(null, '90d')).toBe('All dates')
    expect(describeDateWindow('2026-03-15', 'meeting')).toContain('This meeting')
    expect(describeDateWindow('2026-03-15', '30d')).toContain('±30 days')
  })
})
