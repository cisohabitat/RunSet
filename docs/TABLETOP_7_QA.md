# Tabletop 7 release review

## Interaction checks

| Area | Expected result |
| --- | --- |
| Free layout | Automatically positioned groups stay anchored across turns. A new group can fill a vacancy. Tidy and restore keep the tile inventory unchanged. |
| Sweep select | Drag across a contiguous range in either direction, release, then drag the selected group. Cancellation removes all preview outlines. The switch is available in Free layout. |
| Focus | Collapse turn controls to inspect the board. The restore button stays visible. Tile selection restores the controls. Rack folding remains independent. |
| Assistance | Extra guidance shows possible completions for a two-tile draft. Recorded examples use the existing bilingual exercise clips. Live hint explanations use the available device voice. |
| Player setup | Relaxed starts without a timer. Classic and Advanced preserve the selected time limit. Restore a saved favourite by player name and pointer type. |
| Motion | Played tiles may show their public faces. Draws remain face down. Reduced motion and Low power skip the additional deal and victory animations. |

## Repeatable verification

- Run `npm test` and `npm run build` for Classic openings, joker and scoring cases, engine soak, save validation, type checks, offline cache and initial payload limits.
- Run `npx playwright test tabletop.spec.ts` for automatic placement, sweep selection, bilingual guidance, opponent privacy and accessibility. The Chinese touch case uses 20 melds, a cancelled sweep, a completed sweep and reload. Saved bytes must match throughout.
- See [Tabletop 6 checks](TABLETOP_6_QA.md) for full inventory, phone and tablet rotation. GitHub Actions also covers browser upgrades, offline recovery, long sessions, heap growth, keyboard navigation and throttled touch response.
- Run `node scripts/check-security.mjs` to verify the security configuration.
- [Mixed seats](TABLETOP_7_MIXED.json) and [paired seats](TABLETOP_7_PAIRS.json) record the final bot evaluation. Compare the fingerprints before reusing results. An earlier 20 ms run stalled. The 380 ms trials do not prove every deal can finish. Endgame tests protect the simple winning transfer against a partial two-meld choice.

## Remaining physical checks

Verify reachability of the folded toolbar and finger sweep accuracy on physical iPad Safari. Ask an older Mandarin speaker to try the opening example and a live hint at their preferred speech rate. Voice quality and available offline device voices vary. Browser emulation cannot measure physical battery use or listening comfort.
