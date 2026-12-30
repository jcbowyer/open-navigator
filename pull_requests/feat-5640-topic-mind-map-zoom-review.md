---
pr: pending
branch: feat/5640-topic-mind-map-zoom
title: "feat(reels): add zoomable topic mind map with cross-meeting fan-out (#5640)"
author: jcbowyer
reviewed_at: 2026-12-30
reviewer: subagent and coordinator
head_sha: 19cc9a7f637ef356b4b31d9e6cb6b1c09aa0f34b
verdict: approve
---

# Review of `feat/5640-topic-mind-map-zoom` (`a0698d85..19cc9a7f`)

## Summary

Adds a zoomable radial civic topic mind map (`TopicMindMap`) inside the Reels Topic map (`TopicsTab`) so readers start on the current meeting's topics (`This meeting`, zoom 1) and can zoom/fan out to related civic topics in other meetings (`Related topics`, zoom 2) or broader topics across meetings (`All topics`, zoom 3), browse clips from other meetings via `ClipPages`, or press **Play all** to filter Reels directly (`?theme=<topic>`).

## Independent Review Passes

1. **Pass 1 (`a0698d8..234a488`) — `request-changes`:**
   - Caught 6 should-fix items: unanchored `roads?` regex in `streets-and-transit` shadowing `broadband` (plus missing 12th family `how-government-runs` from `api/decision_topics.py`), `PlayAll` falling back to single-meeting count before `overview` resolves (#5103), WCAG AA contrast on meeting circle gradient vs `BUBBLE` legend swatch, untagged meeting clips inflating `titleFor` moment count (#5103), top inner-ring label drop on multi-topic meetings, and missing `web_docs/docs/development/reels-design.md` update.
2. **Pass 2 (`a0698d8..19cc9a7`) — `approve`:**
   - Verified all 6 should-fix items and minor nits fixed with regression tests in `topicMindMap.test.ts` and `topicMap.test.tsx`.

## Mandatory Rubric Scans

| Scan | Status | Evidence |
|---|---|---|
| Secrets | PASS | No API keys, tokens, `.env`, cookies, or credentials in diff. |
| Fabricated data | PASS | Every node and count derives strictly from `MeetingMap.moments` and `/reels/overview`; `__unthemed__` and zero-count entries are excluded. |
| Personal data | PASS | No resident PII, addresses, emails, or locations stored or served. |
| Privacy & data ethics (`AGENTS.md` #1080) | PASS | Public meeting themes and aggregate counts only. |
| Nonprofit & neutrality (`AGENTS.md` #4310, #4493, #4570) | PASS | Plain, neutral labels; `NeutralLineNote` remains visible on `TopicMap`. |
| Content safety (`AGENTS.md` #4997) | PASS | Uses existing filtered `/reels/meetings/{id}`, `/reels/overview`, and `/reels` endpoints; no `dangerouslySetInnerHTML`. |
| Destructive / bulky data changes | PASS | Frontend + docs diff only; no cache or warehouse files touched. |
| Docs with the change | PASS | Updated `web_docs/docs/development/reels-design.md` lines 153 and 198. |
| Accessibility & touch targets | PASS | `>= 44px` real `<button>` targets, WCAG AA `#0f766e` (`5.38:1`) meeting circles matching legend swatch, dynamic zoom `aria-label`s, `motion-reduce:transition-none`. |

## Contract Note (2026-12-30)

- Exported pure helpers in `web_app/src/utils/topicMindMap.ts` are named `topicFamily`, `rankRelatedThemes`, and `buildMindMap` (superseding the draft names `relatedThemes` / `buildMindMapLayout` in #5640).
- Persistent `?theme=` Reels filtering via `onChoose({ kind: 'theme', value })` and `PlayAll` had already landed on `main` in #5589, so `ReelsPage.tsx` and `useReels.ts` did not require changes; `TopicMap.tsx` now passes `onChoose` into `TopicsTab.tsx`.

## Local Verification

- `npx eslint --max-warnings 0` on all 7 added/modified TypeScript files: **PASS** (0 errors, 0 warnings)
- `npx tsc --noEmit`: **PASS**
- `npx vitest run src/utils/topicMindMap.test.ts src/components/reels/ src/pages/ReelsPage.actions.test.tsx`: **PASS** (6 files, 89/89 tests)
- `npm run build` (`tsc && vite build`): **PASS**

## Non-blocking Notes

- On 390px phones at zoom 2/3, meetings with 6+ distinct tagged topics sit snugly on the inner orbit (matching the known dense-ring tradeoff noted in `pr-5634-review.md`).
- Once the PR is opened on `getcommunityone/open-navigator`, rename this file to `pull_requests/pr-<n>-review.md` with `pr: <n>`.
