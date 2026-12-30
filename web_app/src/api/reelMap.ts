// The Topic map of Reels (#5525): one meeting's clips with their themes, places and officials, and every town's counts.
import api from '../lib/api'
import type { components } from '../lib/api.types'

export type MeetingMap = components['schemas']['MeetingMap']
export type Moment = components['schemas']['Moment']
export type MapOfficial = components['schemas']['MapOfficial']
export type ThemePair = components['schemas']['ThemePair']
export type TownCount = components['schemas']['TownCount']
export type ReelsOverview = components['schemas']['ReelsOverview']

export interface OverviewQuery {
  place?: string
  from_date?: string
  to_date?: string
}

/** Null when the meeting has no clip that can be played (404); any other failure throws. */
export async function fetchMeetingMap(meetingId: number): Promise<MeetingMap | null> {
  try {
    const { data } = await api.get<MeetingMap>(`/reels/meetings/${meetingId}`)
    return data
  } catch (error) {
    if ((error as { response?: { status?: number } }).response?.status === 404) return null
    throw error
  }
}

export async function fetchReelsOverview(query?: OverviewQuery): Promise<ReelsOverview> {
  const params = query ? { place: query.place, from_date: query.from_date, to_date: query.to_date } : undefined
  const { data } = await api.get<ReelsOverview>('/reels/overview', params ? { params } : undefined)
  return data
}
