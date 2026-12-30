---
pr: pending
branch: feat/5643-desktop-reels-tiktok-nav
title: "feat(reels): add TikTok-style desktop Up/Down rail, PageUp/PageDown, and wheel scroll (#5643)"
author: jcbowyer
reviewed_at: 2026-12-30
reviewer: subagent and coordinator
head_sha: 81c14043e6def14762b66940b3f1fbefb9c80470
verdict: approve
---

# Review of `feat/5643-desktop-reels-tiktok-nav` (`2a6c14c1..81c14043`)

## Summary

Adds TikTok-style desktop navigation to Reels (`/reels`):
- Vertical stacked circular Up/Down chevron rail (`ReelNavRail`, `48x48px`) beside the reel card on desktop (`md:` and wider), replacing duplicate horizontal Prev/Next buttons inside the card on desktop while keeping mobile unchanged.
- `PageUp` / `PageDown` keyboard shortcuts alongside `ArrowUp` / `ArrowDown` in `reelKey`, guarded against modal dialogs (`[role="dialog"][aria-modal="true"]`) and focused scrollable lists (`MeetingPanel`, header dropdowns, search listboxes).
- Pure wheel/trackpad navigation (`reelWheel` + `WheelState`) with cooldown and continuous inertia-tail absorption plus slow two-finger trackpad frame accumulation, leaving native scrolling inside `SiteHeader` menus, search listboxes, `MeetingPanel`, dialogs, and fields untouched.

## Independent Review Passes

1. **Pass 1 (`2a6c14c..2e6e574`) — `request-changes`:**
   - Caught 2 blocking findings: wheel hijacking `SiteHeader` dropdowns (`.sh-dd-menu`) and `HeaderSearch` suggestions (`[role="listbox"]`), and WCAG 1.4.11 focus-ring contrast on `md:` light ground (`#fcd34d` on `#fafaf9`).
   - Caught 3 should-fix findings: trackpad cooldown scroll leak / long inertia tail / slow-drag accumulation, modal (`[aria-modal="true"]`) vs inline `SignInToFollow` dialog guard + focused list keys, and missing handler/dialog/overlay test coverage.
   - Caught minor nits: loading layout shift spacer for `ReelNavRail`, `motion-reduce:active:scale-100`, `border-white/25` dark-ground edge contrast, and `reels-design.md` `Code:` list.
2. **Pass 2 (`2a6c14c..81c1404`) — `approve`:**
   - Verified all blocking, should-fix, and nit items fixed with clean tests and checks.

## Mandatory Rubric Scans

| Scan | Status | Evidence |
|---|---|---|
| Secrets | PASS | No API keys, tokens, `.env`, or credentials in diff. |
| Fabricated data | PASS | No made-up civic/numeric values in served paths. |
| Personal data | PASS | No resident PII, addresses, or locations stored or exposed. |
| Privacy & data ethics (`AGENTS.md` #1080) | PASS | UI navigation interaction only; no enrichment or tracking added. |
| Nonprofit & neutrality (`AGENTS.md` #4310, #4493) | PASS | Plain neutral labels; `NeutralLineNote` remains visible. |
| Content safety (`AGENTS.md` #4997) | PASS | No unfiltered content added or safety filter weakened. |
| Destructive / bulky data changes | PASS | Frontend + docs diff only. |
| Docs with the change | PASS | Updated `web_docs/docs/development/reels-design.md` (card controls, gesture table, and `Code:` list). |
| Accessibility & touch targets | PASS | `48x48px` (`>= 44px`) real `<button>` targets, WCAG AAA icon contrast (`11.9:1`), WCAG 1.4.11 focus ring (`5.2:1` on `md:` light ground, `13.7:1` on `lg:` dark ground), `motion-reduce:transition-none motion-reduce:active:scale-100`. |

## Local Verification

- `npx eslint --max-warnings 0` on all 7 touched TS/TSX files: **PASS**
- `npx tsc --noEmit`: **PASS**
- `npx vitest run` across all 9 Reels test files: **PASS** (**171/171** tests)

## Non-blocking Notes

- Once the PR is opened on `getcommunityone/open-navigator`, rename this file to `pull_requests/pr-<n>-review.md` with `pr: <n>`.
