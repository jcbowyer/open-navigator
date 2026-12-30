// Focus-and-context Topic Graph v2 for Reels (#5718):
// - Radial focus graph inside ChartFrame (#1409) with real observed same-meeting co-occurrences (solid lines) vs.
//   civic subject-family suggestions (dashed lines), omitting legend entries for absent edge types ("No colour without data")
// - Split node actions: tap a topic to view/filter its clips; "Expand +" recenters the graph with a reversible "← Back" history stack
// - Subject-families zoom-out grouped by canonical DECISION_TOPICS categories with real summed clip counts
// - Inline multi-token topic search. Zero fabricated counts or edges.
import { useMemo, useState } from 'react'
import { ArrowLeft, Layers, Network, Plus, RotateCcw, Search, X } from 'lucide-react'
import type { ThemePair } from '../../../api/reelMap'
import { themeLabel } from '../../../lib/themeLabel'
import type { ThemeMoments } from '../../../utils/reelMap'
import {
  buildFocusTopicGraph,
  familyLabel,
  filterTopicsByQuery,
  groupThemesByFamily,
  type OverviewTheme,
  type TopicFamily,
} from '../../../utils/topicMindMap'
import ChartFrame from '../../chart/ChartFrame'
import PlayAll from '../PlayAll'
import { DARK_FRAME } from './mapColors'

const modeBtn = (on: boolean) =>
  `inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-bold transition-colors motion-reduce:transition-none ${
    on ? 'bg-[#0f766e] text-white' : 'text-stone-200 hover:bg-[#1d2b29]'
  }`

function GraphLegend({ observedCount, suggestedCount }: { observedCount: number; suggestedCount: number }) {
  if (observedCount === 0 && suggestedCount === 0) return null
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-300" data-testid="topic-graph-legend">
      {observedCount > 0 && (
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-5 bg-teal-300" aria-hidden="true" />
          Solid line: appeared in the same meeting
        </span>
      )}
      {suggestedCount > 0 && (
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-stone-400" aria-hidden="true" />
          Dashed line: related civic subject
        </span>
      )}
    </div>
  )
}

export default function TopicMindMap({
  meetingThemes,
  scopeThemes,
  cooccurrences,
  scopeLabel,
  initialFocus,
  pickedTheme,
  onPickTheme,
  onChooseTheme,
  loadingScope = false,
}: {
  meetingThemes: readonly ThemeMoments[]
  scopeThemes: readonly OverviewTheme[]
  cooccurrences: readonly ThemePair[]
  scopeLabel: string
  initialFocus: string | null
  pickedTheme: string | null
  onPickTheme: (theme: string) => void
  onChooseTheme?: (theme: string) => void
  loadingScope?: boolean
}) {
  const [view, setView] = useState<'graph' | 'families'>('graph')
  const [focusOverride, setFocusOverride] = useState<string | null>(null)
  const [history, setHistory] = useState<string[]>([])
  const [openFamily, setOpenFamily] = useState<TopicFamily | 'other' | null>(null)
  const [query, setQuery] = useState('')

  const effectiveFocus = focusOverride ?? initialFocus ?? pickedTheme ?? meetingThemes[0]?.theme ?? scopeThemes[0]?.theme ?? null

  const graph = useMemo(
    () =>
      buildFocusTopicGraph({
        focusTheme: effectiveFocus,
        meetingThemes,
        scopeThemes,
        cooccurrences,
      }),
    [effectiveFocus, meetingThemes, scopeThemes, cooccurrences],
  )

  const families = useMemo(
    () => groupThemesByFamily(scopeThemes, meetingThemes),
    [scopeThemes, meetingThemes],
  )

  const searchable = useMemo(() => {
    const merged = new Map<string, { theme: string; label: string; count: number }>()
    for (const t of scopeThemes) {
      const label = themeLabel(t.theme)
      if (label && t.moments > 0) merged.set(t.theme, { theme: t.theme, label, count: t.moments })
    }
    for (const t of meetingThemes) {
      if (!merged.has(t.theme)) merged.set(t.theme, { theme: t.theme, label: t.label, count: t.moments.length })
    }
    return [...merged.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
  }, [scopeThemes, meetingThemes])

  const searchMatches = useMemo(() => filterTopicsByQuery(searchable, query), [searchable, query])
  const searching = query.trim().length > 0

  const expandAround = (theme: string) => {
    const currentCenter = graph.center?.theme
    if (currentCenter && currentCenter !== theme) {
      setHistory((prev) => [...prev, currentCenter])
    }
    setFocusOverride(theme)
    setView('graph')
    setQuery('')
    onPickTheme(theme)
  }

  const goBack = () => {
    if (history.length === 0) return
    const prev = history[history.length - 1]!
    setHistory((h) => h.slice(0, -1))
    setFocusOverride(prev)
    onPickTheme(prev)
  }

  const resetFocus = () => {
    setHistory([])
    setFocusOverride(null)
    if (initialFocus) onPickTheme(initialFocus)
  }

  const neighbors = graph.nodes.filter((n) => !n.isCenter)

  return (
    <div data-testid="topic-mind-map" className="space-y-3">
      {/* View switcher + inline topic search */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div role="group" aria-label="Topic explorer view" className="flex gap-1 rounded-full bg-[#16211f] p-1 sm:w-auto">
          <button type="button" aria-pressed={view === 'graph'} onClick={() => setView('graph')} data-testid="topic-view-graph" className={modeBtn(view === 'graph')}>
            <Network size={16} aria-hidden="true" />
            Topic graph
          </button>
          <button type="button" aria-pressed={view === 'families'} onClick={() => setView('families')} data-testid="topic-view-families" className={modeBtn(view === 'families')}>
            <Layers size={16} aria-hidden="true" />
            Subject families
          </button>
        </div>
        <label className="relative flex-1">
          <span className="sr-only">Search topics</span>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a topic or subject…"
            data-testid="topic-graph-search"
            className="min-h-[44px] w-full rounded-full border border-[#3a4b48] bg-[#16211f] pl-9 pr-11 text-sm text-white placeholder:text-stone-400 focus:border-teal-300 focus:outline-none"
          />
          {searching && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear topic search"
              data-testid="topic-graph-search-clear"
              className="absolute right-0 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-stone-300 hover:bg-[#29403c]"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </label>
      </div>

      {/* Inline search results take priority when typing */}
      {searching ? (
        <div className="rounded-xl border border-[#2c3a38] bg-[#131e1c] p-3" data-testid="topic-search-results">
          {searchMatches.length === 0 ? (
            <p className="py-3 text-center text-sm text-stone-300">No topics match “{query.trim()}” in {scopeLabel.toLowerCase()}.</p>
          ) : (
            <ul aria-label="Matching topics" className="m-0 grid list-none gap-2 p-0">
              {searchMatches.slice(0, 12).map((item) => {
                const active = item.theme === pickedTheme
                return (
                  <li key={item.theme} className="flex items-center gap-2 rounded-lg border border-[#2c3a38] bg-[#16211f] p-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onPickTheme(item.theme)
                        setQuery('')
                      }}
                      aria-pressed={active}
                      className={`flex min-h-[44px] min-w-0 flex-1 items-center justify-between gap-2 rounded-md px-2.5 text-left transition-colors motion-reduce:transition-none ${
                        active ? 'bg-[#134e4a] text-white' : 'text-stone-100 hover:bg-[#1d2b29]'
                      }`}
                    >
                      <span className="min-w-0 truncate text-sm font-semibold">{item.label}</span>
                      <span className="shrink-0 text-xs font-bold tabular-nums text-teal-200">{item.count.toLocaleString()}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => expandAround(item.theme)}
                      aria-label={`Expand graph around ${item.label}`}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-md border border-[#3a4b48] px-2.5 text-xs font-bold text-teal-200 hover:bg-[#1d2b29]"
                    >
                      <Plus size={14} aria-hidden="true" />
                      Expand
                    </button>
                    {onChooseTheme && (
                      <PlayAll count={item.count} of={item.label} onPress={() => onChooseTheme(item.theme)} />
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      ) : view === 'families' ? (
        /* Subject-families zoom-out view (DECISION_TOPICS) */
        <div className="space-y-3" data-testid="topic-families-view">
          <p className="text-xs text-stone-300">
            Zoomed out to civic subject families in {scopeLabel}. Choose a family to inspect its topics.
          </p>
          {families.length === 0 ? (
            <p className="rounded-xl border border-[#2c3a38] bg-[#131e1c] p-4 text-sm text-stone-300">
              {loadingScope ? 'Loading topics…' : 'No topics on record in this window.'}
            </p>
          ) : (
            <ul aria-label="Civic subject families" className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
              {families.map((fam) => {
                const expanded = openFamily === fam.family
                return (
                  <li key={fam.family} className="rounded-xl border border-[#2c3a38] bg-[#16211f]">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setOpenFamily(expanded ? null : fam.family)}
                      data-testid={`family-${fam.family}`}
                      className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors motion-reduce:transition-none ${
                        expanded ? 'bg-[#134e4a] text-white' : 'text-white hover:bg-[#1d2b29]'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-bold">{fam.label}</span>
                        <span className="block text-xs text-stone-300">
                          {fam.themes.length} {fam.themes.length === 1 ? 'topic' : 'topics'} · {fam.totalClips.toLocaleString()} {fam.totalClips === 1 ? 'clip' : 'clips'}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-full bg-[#0f1716]/70 px-2.5 py-1 text-xs font-bold tabular-nums text-teal-200">
                        {fam.totalClips.toLocaleString()}
                      </span>
                    </button>
                    {expanded && (
                      <ul className="m-0 list-none space-y-1 border-t border-[#2c3a38] p-2">
                        {fam.themes.map((t) => {
                          const active = t.theme === pickedTheme
                          return (
                            <li key={t.theme} className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onPickTheme(t.theme)}
                                aria-pressed={active}
                                className={`flex min-h-[44px] min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs font-semibold ${
                                  active ? 'bg-[#0f766e] text-white' : 'text-stone-200 hover:bg-[#1d2b29]'
                                }`}
                              >
                                <span className="truncate">{t.label}</span>
                                <span className={`shrink-0 tabular-nums ${active ? 'text-white' : 'text-teal-200'}`}>
                                  {t.count.toLocaleString()}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => expandAround(t.theme)}
                                aria-label={`Expand graph around ${t.label}`}
                                className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-[#3a4b48] px-2 text-xs font-bold text-teal-200 hover:bg-[#1d2b29]"
                              >
                                <Plus size={13} aria-hidden="true" />
                                Expand
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      ) : (
        /* Focus-and-context radial topic graph wrapped in ChartFrame (#1409) */
        <div className="space-y-3">
          {/* History controls bar */}
          {graph.center && (history.length > 0 || (focusOverride && initialFocus && focusOverride !== initialFocus)) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2c3a38] bg-[#131e1c] px-3 py-2">
              <p className="min-w-0 truncate text-xs font-semibold text-stone-300" data-testid="topic-graph-center-label">
                Focused: <span className="font-bold text-white">{graph.center.label}</span> ({familyLabel(graph.center.family)})
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={goBack}
                    data-testid="topic-graph-back"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[#3a4b48] bg-[#16211f] px-3 text-xs font-bold text-teal-200 hover:bg-[#1d2b29]"
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                    Back
                  </button>
                )}
                {focusOverride && initialFocus && focusOverride !== initialFocus && (
                  <button
                    type="button"
                    onClick={resetFocus}
                    data-testid="topic-graph-reset"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[#3a4b48] bg-[#16211f] px-3 text-xs font-bold text-stone-200 hover:bg-[#1d2b29]"
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    Current topic
                  </button>
                )}
              </div>
            </div>
          )}

          {graph.center ? (
            <ChartFrame
              title={`${graph.center.label} · ${scopeLabel}`}
              titleAs="h3"
              legend={<GraphLegend observedCount={graph.observedCount} suggestedCount={graph.suggestedCount} />}
              {...DARK_FRAME}
            >
              <p className="mt-1 text-xs text-stone-300">
                {familyLabel(graph.center.family)} · {graph.center.count.toLocaleString()} {graph.center.count === 1 ? 'clip' : 'clips'}
              </p>
              <div className="relative mx-auto my-3 h-[290px] w-full max-w-[520px] overflow-hidden rounded-2xl border border-[#2c3a38] bg-[#0b1211]" data-testid="topic-graph-canvas">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
                  {graph.edges.map((edge) => {
                    const target = graph.nodes.find((n) => n.theme === edge.to)
                    if (!target || !graph.center) return null
                    const isObserved = edge.kind === 'cooccurrence'
                    const strokeWidth = isObserved ? Math.min(4, 1.5 + edge.sharedMeetings * 0.6) : 1.5
                    return (
                      <line
                        key={`${edge.from}->${edge.to}`}
                        x1={graph.center.x}
                        y1={graph.center.y}
                        x2={target.x}
                        y2={target.y}
                        vectorEffect="non-scaling-stroke"
                        stroke={isObserved ? '#2dd4bf' : '#78716c'}
                        strokeOpacity={isObserved ? 0.7 : 0.55}
                        strokeWidth={strokeWidth}
                        strokeDasharray={isObserved ? undefined : '5 5'}
                      />
                    )
                  })}
                </svg>

                {graph.nodes.map((node) => {
                  const selected = node.theme === pickedTheme
                  const cls = node.isCenter
                    ? 'border-2 border-amber-300 bg-[#134e4a] text-white shadow-lg'
                    : selected
                      ? 'border-2 border-teal-300 bg-[#0f766e] text-white shadow-md'
                      : node.edgeKind === 'cooccurrence'
                        ? 'border border-teal-300/70 bg-[#162725] text-teal-100 hover:bg-[#1e3734]'
                        : 'border border-dashed border-stone-400/70 bg-[#171d1c] text-stone-200 hover:bg-[#232c2a]'
                  return (
                    <button
                      key={node.theme}
                      type="button"
                      onClick={() => onPickTheme(node.theme)}
                      aria-pressed={selected}
                      aria-label={`${node.label}, ${node.count} ${node.count === 1 ? 'clip' : 'clips'}${
                        node.sharedMeetings > 0
                          ? `, ${node.sharedMeetings} shared ${node.sharedMeetings === 1 ? 'meeting' : 'meetings'}`
                          : node.edgeKind === 'family'
                            ? ', related civic subject'
                            : ''
                      }`}
                      style={{
                        left: `${node.x}%`,
                        top: `${node.y}%`,
                        width: `${node.size}px`,
                        height: `${node.size}px`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center rounded-full p-1 text-center leading-tight transition-transform motion-reduce:transition-none ${cls}`}
                    >
                      <span className="line-clamp-2 max-w-[92%] text-[11px] font-bold">{node.label}</span>
                      <span className="mt-0.5 text-[10px] font-bold tabular-nums opacity-90">{node.count.toLocaleString()}</span>
                    </button>
                  )
                })}
              </div>
            </ChartFrame>
          ) : (
            <p className="rounded-xl border border-[#2c3a38] bg-[#131e1c] p-4 text-sm text-stone-300">
              {loadingScope ? 'Loading topics…' : 'No topics on record in this window.'}
            </p>
          )}

          {/* Split-action connected topics list (tap topic to filter; Expand + to recenter graph) */}
          {neighbors.length > 0 && (
            <ul aria-label="Connected topics" className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2" data-testid="topic-graph-neighbors">
              {neighbors.map((node) => {
                const active = node.theme === pickedTheme
                const relation =
                  node.edgeKind === 'cooccurrence'
                    ? `${node.sharedMeetings} shared ${node.sharedMeetings === 1 ? 'meeting' : 'meetings'}`
                    : 'Related civic subject'
                return (
                  <li key={node.theme} className="flex items-center gap-1.5 rounded-xl border border-[#2c3a38] bg-[#16211f] p-1.5">
                    <button
                      type="button"
                      onClick={() => onPickTheme(node.theme)}
                      aria-pressed={active}
                      className={`flex min-h-[44px] min-w-0 flex-1 flex-col justify-center rounded-lg px-2.5 py-1.5 text-left transition-colors motion-reduce:transition-none ${
                        active ? 'bg-[#134e4a] text-white' : 'text-stone-100 hover:bg-[#1d2b29]'
                      }`}
                    >
                      <span className="truncate text-sm font-semibold">{node.label}</span>
                      <span className="text-xs text-stone-300">
                        {node.count.toLocaleString()} {node.count === 1 ? 'clip' : 'clips'} · {relation}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => expandAround(node.theme)}
                      aria-label={`Expand graph around ${node.label}`}
                      data-testid={`expand-${node.theme}`}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-[#3a4b48] bg-[#0f1716] px-2.5 text-xs font-bold text-teal-200 hover:bg-[#1d2b29]"
                    >
                      <Plus size={14} aria-hidden="true" />
                      Expand
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
