// "Topics" in the Topic map (#5525, #5718): Focus-and-context Topic Graph v2 starting on this meeting's topics,
// showing real observed co-occurrences (solid lines), civic subject-family suggestions (dashed lines),
// Subject Families zoom-out, inline topic search, and direct jumping into other meetings' clips.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchReelsOverview, type MeetingMap } from '../../../api/reelMap'
import { fetchReels } from '../../../api/reels'
import { themeLabel } from '../../../lib/themeLabel'
import type { ReelChoice } from '../../../utils/reelChoice'
import { byTheme } from '../../../utils/reelMap'
import LoadError from '../../loading/LoadError'
import PanelSkeleton from '../../loading/PanelSkeleton'
import PlayAll from '../PlayAll'
import { DARK_LOADING } from './mapColors'
import { MomentList, type RowProps } from './MomentRow'
import TopicMindMap from './TopicMindMap'

const STALE = 10 * 60_000

function RelatedThemeClips({ theme, label, ...row }: RowProps & { theme: string; label: string }) {
  const q = useQuery({
    queryKey: ['reels', 'topic-jump', theme],
    queryFn: () => fetchReels({ theme, limit: 12, offset: 0 }),
    staleTime: STALE,
    retry: 1,
  })
  if (q.isPending) return <PanelSkeleton className={DARK_LOADING} what={`clips on ${label}`} minHeight={160} />
  if (!q.data) return <LoadError className="!text-stone-200" what={`clips on ${label}`} onRetry={() => void q.refetch()} />
  if (q.data.items.length === 0) return <p className="text-sm text-stone-300">No clips found for {label}.</p>
  return <MomentList clips={q.data.items} label={`Clips on ${label}`} showPlace still {...row} />
}

export default function TopicsTab({
  data,
  onChoose,
  ...row
}: RowProps & {
  data: MeetingMap
  onChoose?: (choice: ReelChoice) => void
}) {
  const themes = byTheme(data.moments)
  const own = themes.find((t) => t.moments.some((m) => m.event_decision_id === row.currentId))
  const initialFocus = own?.theme ?? themes[0]?.theme ?? null
  const [picked, setPicked] = useState<string | null>(null)

  const overviewQuery = useQuery({
    queryKey: ['reels', 'overview'],
    queryFn: () => fetchReelsOverview(),
    staleTime: STALE,
    retry: 1,
  })

  if (themes.length === 0 && (overviewQuery.data?.themes.length ?? 0) === 0) {
    return <p className="text-[15px] text-stone-200">No topics are on record for this meeting’s clips.</p>
  }

  const activeTheme = picked ?? initialFocus ?? overviewQuery.data?.themes[0]?.theme ?? null
  const inMeeting = activeTheme ? themes.find((t) => t.theme === activeTheme) : undefined
  const inOverview = activeTheme ? overviewQuery.data?.themes.find((t) => t.theme === activeTheme) : undefined
  const activeLabel = inMeeting?.label ?? (activeTheme ? themeLabel(activeTheme) ?? activeTheme : '')

  return (
    <>
      <TopicMindMap
        meetingThemes={themes}
        scopeThemes={overviewQuery.data?.themes ?? []}
        cooccurrences={overviewQuery.data?.cooccurrences ?? []}
        scopeLabel="This meeting & related topics"
        initialFocus={initialFocus}
        pickedTheme={activeTheme}
        onPickTheme={setPicked}
        onChooseTheme={onChoose ? (theme) => onChoose({ kind: 'theme', value: theme }) : undefined}
        loadingScope={overviewQuery.isPending}
      />

      {activeTheme && (
        <div className="mt-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-[15px] font-bold text-white">
              {inMeeting ? `${activeLabel} in this meeting` : `${activeLabel} across other meetings`}
            </h4>
            {onChoose && inOverview && inOverview.moments > 1 && (
              <PlayAll
                count={inOverview.moments}
                of={activeLabel}
                onPress={() => onChoose({ kind: 'theme', value: activeTheme })}
              />
            )}
          </div>
          {inMeeting ? (
            <MomentList clips={inMeeting.moments} label={`Moments on ${activeLabel}`} note={null} {...row} />
          ) : (
            <RelatedThemeClips key={activeTheme} theme={activeTheme} label={activeLabel} {...row} />
          )}
        </div>
      )}
    </>
  )
}
