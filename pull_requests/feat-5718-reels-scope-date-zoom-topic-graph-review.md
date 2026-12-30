---
issue: 5718
branch: feat/5718-reels-scope-date-zoom-topic-graph
head_sha: 1f587b54a6b23b0349b9219dc0340d78b2284f21
title: "feat(reels): Scope + Date Zoom, Focus-and-Context Topic Graph v2, and 1-tap Share (#5718)"
author: jcbowyer
reviewed_at: 2026-12-30
reviewer: independent subagent review (Pass 1 request-changes, Pass 2 approve)
verdict: approve
---

# Independent Code Review: `feat/5718-reels-scope-date-zoom-topic-graph` (#5718)

- **HEAD SHA reviewed:** `1f587b54a6b23b0349b9219dc0340d78b2284f21`
- **Range reviewed:** `origin/main..HEAD` (`3307f437..1f587b54`)
- **Verdict:** `approve`

## Summary

Adds three coordinated Reels upgrades:
1. **3-way Scope + reversible Date Zoom** (`This meeting | This town | All towns` and `This meeting → ±30 days → ±90 days → ±180 days → All dates`) persisted across `Map`, `Officials`, `Topics`, and `Timeline`, backed by optional `from_date` / `to_date` on `GET /api/reels` and optional `place` / `from_date` / `to_date` on `GET /api/reels/overview`.
2. **Focus-and-Context Topic Graph v2** (`TopicMindMap` + `topicMindMap.ts`): real observed same-meeting co-occurrence edges (`cooccurrences` from `/api/reels/overview`, solid lines with exact shared meeting counts) clearly separated from canonical `DECISION_TOPICS` civic subject-family suggestions (dashed lines, never claiming shared meetings), wrapped in `ChartFrame` with conditional legend, split node actions (tap to filter, `Expand +` with `← Back` / `Current topic` stack), Subject Families zoom-out, and inline topic search.
3. **1-tap Share button** beside `Details` on `ReelStage` (`>= 44px` touch target, Web Share API with clipboard fallback copying `/reels?reel=<id>`).

Pass 1 returned `request-changes` with one blocking cache-key finding (`useReels.ts` `choiceFeed()` omitted `inPlace`/`fromDate`/`toDate` from its TanStack Query `queryKey`, risking `#5103` stale counts across scope/date switches) plus six should-fix items (`44px` clear-search target, `ChartFrame` + conditional legend, `TopicMindMap` scope/date key in `AllTowns`, single-meeting `TopicsTab` count labeling & empty-state honesty, `360px` mobile action-bar spacing, and filtered SQL parity + unit tests) and seven minor nits. All were resolved in `1f587b54` and verified in Pass 2 (`verdict: approve`, zero remaining findings).

## Mandatory Rubric Scans

- **Secrets:** Clean
- **Fabricated data:** Clean
- **Personal data:** Clean
- **Privacy & data ethics (#1080):** Clean
- **Nonprofit & neutrality (#4310, #4493, #4570):** Clean
- **Content safety (#4997):** Clean (`_SAFE` on every SQL leg + `is_unsafe()` on `themes` and `cooccurrences` + automated tests)
- **Destructive / bulky data:** Clean
- **Docs with the change:** Updated `web_docs/docs/development/reels-design.md`
- **Repo rules:** Pass (Conventional Commits + `Co-Authored-By`, `Closes #5718`, `#5103` count parity tested across SQL and `choiceFeed` `queryKey`, `ChartFrame` `#1409`, OpenTelemetry spans & `loguru`, `api.types.ts` aligned)

## Verification

- `python3 -m py_compile` + `ruff check` on `api/routes/reels.py`, `api/routes/reel_map.py`, `tests/test_api_reel_map_5525.py`, `tests/test_api_reels_choice_5589.py`: passed (0 errors).
- `npx eslint --max-warnings 0` on all 17 touched TS/TSX files: passed (0 errors, 0 warnings).
- `npx tsc --noEmit`: passed (0 errors).
- `npx vitest run` across all 10 Reels test suites: 10/10 files, 162/162 tests passed.
- Backend `pytest`: skipped in VM (lacks `asyncpg`); verified by GitHub Actions CI Backend Tests on PR.
