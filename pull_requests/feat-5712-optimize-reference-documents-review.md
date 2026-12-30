---
issue: 5712
branch: feat/5712-optimize-reference-documents
head_sha: f3afc7e59b19be061e6e3d081f72f415b94c7ec5
title: "feat(documents): surface agendas, minutes, and reference documents across town pages and Reels (#5712)"
author: jcbowyer
reviewed_at: 2026-12-30
reviewer: independent subagent review (Pass 1 request-changes, Pass 2 approve)
verdict: approve
---

# Independent Code Review: `feat/5712-optimize-reference-documents` (#5712)

- **HEAD SHA reviewed:** `f3afc7e59b19be061e6e3d081f72f415b94c7ec5`
- **Range reviewed:** `origin/main..HEAD` (`3307f437..f3afc7e5`)
- **Verdict:** `approve`

## Summary

Makes official meeting agendas, minutes, and jurisdiction reference documents (comprehensive plans, zoning ordinances, ordinance codes, zoning maps) immediately discoverable across Town Front Page (`RecentMeetingDocuments`), Town Meetings (`MeetingDocumentsByYear` promoted right below Highlights with newest documents visible immediately, type filter pills, multi-token board/date search, and folded year archive), Town Government (`ReferenceDocuments` wired to `GET /api/jurisdiction/{id}/documents`), Reels (`MeetingMap.documents` surfaced in `MeetingPanel` and `ReelDetails`), `MeetingDetail` and `DecisionDetail` archive fallback links, and 44 px touch targets in `DocumentViewer`.

Pass 1 returned `request-changes` with two blocking findings (allow-listing `jurisdiction_document` in `/api/document/proxy` so `ReferenceDocuments` inline viewing works without 404, and keeping subtitle counts aligned with filtered safe documents per `#5103`) plus five should-fix items (`useScrollToHash` on `#documents-heading`, nullable `doc_date` handling, 44 px detail archive fallback links + tests, backend unsafe `body_name` filtering and error-fallback tests, and governed doc updates in `your-town-pages.md` and `reels-design.md`). All were fixed in `f3afc7e` and verified in Pass 2 (`verdict: approve`, zero blocking or should-fix findings remaining).

## Mandatory Rubric Scans

- **Secrets:** Clean
- **Fabricated data:** Clean
- **Personal data:** Clean
- **Privacy & data ethics:** Clean
- **Nonprofit & neutrality:** Clean
- **Content safety:** Clean (`is_unsafe` filter on `MeetingMap.documents` + automated tests)
- **Destructive / bulky data:** Clean
- **Docs with the change:** Updated `web_docs/docs/development/your-town-pages.md` and `web_docs/docs/development/reels-design.md`
- **Repo rules:** Pass (Conventional Commits + `Co-Authored-By`, `Closes #5712`, `#5103` count parity tested, OpenTelemetry spans & `loguru`, `api.types.ts` aligned)

## Verification

- `python3 -m py_compile` + `ruff check` on `api/routes/documents.py`, `api/routes/reel_map.py`, `tests/test_document_proxy.py`, `tests/test_api_reel_map_5525.py`: passed (0 errors).
- `npx eslint --max-warnings 0` on all touched TS/TSX files: passed (0 errors, 0 warnings).
- `npx tsc --noEmit`: passed (0 errors).
- `npx vitest run` across 9 frontend suites: 9/9 files, 202/202 tests passed.
- Backend `pytest`: skipped in VM (lacks `asyncpg`); verified by GitHub Actions CI Backend Tests on PR.
