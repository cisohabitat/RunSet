# Tabletop 5 release checks

## Visual review

Local Chromium screenshots covered Classic Club, Midnight and High Clarity at 1024 × 768 with larger Simplified Chinese text, plus Imperial Jade and Tea House at 1440 × 900 in English. High Clarity used 20 melds and 30 rack tiles. The primary actions stayed visible. The first pass found a translucent tile background on four finishes. Repeating the captures after restoring opaque ivory faces showed legible rack and table tiles. The five-finish Playwright case now checks opaque, light backgrounds in both areas alongside the existing axe scan.

## Functional coverage

- Run `npx playwright test tabletop.spec.ts` for split previews, drag and undo, pinned pairs, opening batches, Focus, presets, rotation, language switching and room restoration.
- Run `npm test` for Classic opening, joker replacement and reuse, scoring, blocked turns, rack grouping, opponent choices, the Monday boundary, malformed or unavailable storage and shuffled seats. See [Classic coverage](TABLETOP_4_QA.md).
- The [mixed](TABLETOP_5_MIXED.json) and [paired](TABLETOP_5_PAIRS.json) reports record Phase 36 production-budget decisions on one seed with all seat orders. Phase 37 mapped Chinese names to the same preferences. A separate 20 ms smoke test had one stalled rotation. These samples cannot establish relative strength.
- Run `node scripts/check-security.mjs` and `npm run build` for header checks, offline asset generation and the 100,000-byte compressed initial payload limit. The local sound effects are cached with the build.
- Verify the exact release commit in GitHub Actions for Chromium, Firefox, WebKit, mobile layouts, all 106 tiles, extended sessions, Chromium heap checks, offline recovery and updates.

## Remaining device checks

Browser emulation cannot establish physical iPad Safari touch accuracy, sound levels, battery consumption or comfort for older players. On a device, try a long press, swipe, split, batch placement and Undo with large Chinese text. Verify that mute, reduced motion and Low power mode suit the player. Check that the profile and weekly goal are understandable after a reload.
