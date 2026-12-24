# Tabletop 6 release checks

## What to try

1. In Free layout, drag a loose rack tile to the felt. Drop a compatible tile just beside it. Look for a pair preview, then add a third tile and Undo. End turn still validates all groups, the opening and joker rules.
2. In Focus, hide the rack and rotate to portrait. The rack returns in portrait. Rotate back to landscape and use Show rack. Exit Focus and check the same tiles are still in place.
3. Select a combination, pin it in More, group the remaining tiles and unpin. Pinning is a display preference. One group can be pinned at a time.
4. Double-tap empty felt to fit and again to restore zoom. Double-tapping a tile magnifies it. Two fingers together pan scrollable content. A stationary two-finger tap on bare felt undoes one edit.
5. Choose Extra assistance and open What should I do? Inspect the current step and practice copy. The optional quiet prompt is for untimed turns.
6. Check the ringed joker in Midnight and its assigned value during play. High Clarity keeps plain faces. Last move offers a before-and-after replay when a completed public turn was observed in this session.

## Automated coverage

- The full-inventory case in e2e-compat/tabletop.spec.ts exercises a Simplified Chinese game with 104 public tiles, one joker on each rack and an empty pool. It verifies Focus folding, orientation, saved bytes, Free layout overlap, reachability and reload.
- e2e/tabletop.spec.ts covers mouse and touch, rack pinning, opening drafts, guide steps, practice, replay privacy and five-theme accessibility checks. The landing tests seed language and save data before startup.
- The CI workflow checks storage, Classic rules, bots, joker moves, security headers, offline and upgrade recovery, extended sessions and accessibility. The throttled performance case keeps the original one-second maximum for ten samples. Timing varies across hosts. Local runs during development exceeded this threshold, including a 1.28 second sample. Check the final commit in GitHub Actions for release results.

## Device follow-up

Emulated viewports and WebKit do not certify iPhone or iPad hardware. Check gesture comfort, Chinese readability, speaker levels and extended battery use on a physical device. Confirm that a player unfamiliar with the rules can finish an opening and use Undo without coaching from another person.
