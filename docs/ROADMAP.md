# RunSet improvement roadmap

For a short English or Simplified Chinese walkthrough, open More → How to use the tabletop. Comfortable reading enlarges the numerals while preserving colour and shape cues.

More → Two-row rack splits the rack into two lines. Drag within the rack to place a tile before another, using Free layout for touch. The saved rack order is independent of scored moves.

Full screen includes opponent names, rack counts, the active seat and the remaining pool on a compact rail. Only public information is displayed.

Valid melds sit directly on felt. The magnifying glass opens the tile inspector. Selecting tiles brings out placement controls. Invalid groups keep their warning panels.

Immersive landscape play groups the turn and opponent information above the felt. Use Full screen for maximum space. Coaching and comfortable reading remain available.

Tabletop acceptance covers English and Simplified Chinese, switching views, screen rotation, zoom, saved moves and keyboard positioning. Chromium also exercises a touch drag and Undo. Browser profiles simulate mobile layouts and do not certify physical hardware.

More → Board zoom offers compact spacing or enlarged board tiles. In Free layout, tap Move meld then empty felt, or use the arrow keys on the handle. Changing the table sort returns to automatic arrangement.

Visible opponent plays briefly travel from their seat to the table. Reduced motion skips flights. The short tile clack follows the existing sound preference and uses no downloaded audio.

In Tabletop, choose Free layout to drag tiles onto felt or another meld. Drag the dotted grip to position a whole meld. Positions snap and avoid overlaps. Auto arrange restores the flowing layout. Manual positions are remembered on this device for the current deal. Auto arrange clears them. A dashed footprint previews the drop area and dragging near the edges scrolls the table or rack.

Tabletop uses emerald felt, an ivory tile finish and a walnut rack. High contrast and forced colours retain their accessible palettes.

Tabletop mode is the default for landscape play from 960 × 600. More → Find and arrange tiles switches to Classic view. Full screen and Table only remain available from View. Seat backs are decorative and reveal no private tiles.

## Current status

Development and preview servers bind to localhost. Use the committed lockfile with npm ci and audit development dependencies as well as production dependencies.

Vercel blocks framing and restricts scripts, workers and connections to the game origin. Inline CSS supports the game layout. Camera, microphone, location, payment and USB access are disabled.

GitHub Actions use pinned commits, read-only repository access and temporary checkout credentials. CI audits the lockfile before installation in the quality job. Dependabot checks npm and action versions weekly.

Backups and profiles use a 2 MiB UTF-8 limit. Saved layouts reject empty meld containers. Older open tabs can retrieve assets only from RunSet caches containing an app shell.

Run `node scripts/check-security.mjs` to verify repository settings. Add `--live` to check production headers and content types for HTML, JavaScript and the service worker.

The current requested fix aligns gameplay with the publisher’s 2025 Classic
rules: joker manipulation, valid ambiguous openings, blocked-game scoring and
standard timed penalties. See [CLASSIC_RULES](CLASSIC_RULES.md). Implementation
requires its own complete twelve-job CI and matching hosted gate. The current
[Classic follow-up](CLASSIC_FOLLOWUP.md) covers proved blocked endings, explicit
joker/timeout interpretation and standard fixed-length series. Its expected gate
is 258 units, 944 browser cases and 128 matching live checks.

The [reliability/accessibility cycle](RELIABILITY_ACCESSIBILITY_ROADMAP.md)
completed at ca8c113 with all twelve CI jobs in 41188642845 and 96 matching
hosted checks in 41190022745 passed, plus matching READY production.

The preceding [decision-clarity cycle](DECISION_CLARITY_ROADMAP.md) completed
at `b63af0a`, with full CI and 56 matching hosted checks passed. The
[visual/ease cycle](VISUAL_EASE_ROADMAP.md) completed at `aa83616`. The
[release ledger](RELEASE_STATUS.md) records observed results and the publication
procedure. Older implementation-time gate notes are historical.

Implemented work includes bilingual guided lessons and focused exercises,
readable phone/iPad/desktop layouts, safe delete/replace and backup recovery,
Undo/Reset, hints, offline updates, historical-save upgrades, matches and timers.
New games default to one Easy opponent, guidance on and one-minute turns.
Gentle defaults explicitly select relaxed untimed play. See README
for player-facing controls and the linked phase records for detailed findings.

The four reliability/accessibility phases are complete. The requested Classic
rule correction is the current scope. Physical
iPhone/iPad Safari, older Chinese-speaking beginner sessions and native Mandarin
listening remain paused. Multiplayer remains deferred. Browser profiles and
logical timing are not evidence of those studies.

## Historical roadmap and acceptance criteria

The sections below preserve the original product plan and acceptance targets.
Their phase numbers and release-time counts are historical. The current cycle
and release procedure above take precedence over older next-step instructions.
The premium cycle implemented focused exercises and recorded bilingual guidance;
its human acceptance phase remains paused. This supersedes the old partly-complete
Phase 6 summary without claiming a human pronunciation review occurred.

## Original older-player roadmap

Phase 1 is paused at the user’s request. Phases 2–5 are implemented;
Phase 6 implementation is complete: the bot review, reliability follow-up and
focused exercises shipped in the subsequent premium cycle. Each implementation
phase is published separately,
and GitHub CI for its exact commit must pass before the next phase begins.

| Phase | Status | Work |
| --- | --- | --- |
| 1 | Paused | Observe 3–5 older Chinese-speaking beginners; physical iPhone/iPad checks |
| 2 | Implemented | Comfortable reading, larger tiles/controls, selected check marks, unified Settings; see [READING_MODE.md](READING_MODE.md) |
| 3 | Implemented | Dynamic next actions, opening progress, End explanations, safe destination outlines and action definitions; see [FIRST_GAME_GUIDANCE.md](FIRST_GAME_GUIDANCE.md) |
| 4 | Implemented | Ending and tie-break explanations, actual score arithmetic, same-settings replay and editable current options; see [RESULTS_AND_REPLAY.md](RESULTS_AND_REPLAY.md) |
| 5 | Implemented | Optional replayable Mandarin/English device-voice lessons and reminders, text retained; see [READ_ALOUD.md](READ_ALOUD.md) |
| 6 | Implemented | [Bot difficulty review](DIFFICULTY_REVIEW.md), [planner reliability follow-up](PREMIUM_BOTS.md) and [focused exercises](PREMIUM_EXERCISES.md); human acceptance remains paused |

English/Simplified Chinese support is already implemented; multiplayer stays
deferred. The release history and original acceptance criteria follow below.

## Board-space follow-up

The reported cramped phone/iPad meld area is fixed in a separate release after
Phase 4. Expand table is now a real viewport workspace, its controls remain
outside optional context, comfortable boards scale with the viewport, and
smaller-device practice gets a full-sized table. See [BOARD_SPACE.md](BOARD_SPACE.md).
This is a layout follow-up. Phase 5 adds optional audio separately. Phase 6
now includes the completed bot review; Phase 1 remains paused.

## iPad landscape follow-up

Standard tablet landscape play now uses smaller tiles and a shorter header,
with game information and actions arranged across the available width. Explicit
larger display choices remain available. See [IPAD_LANDSCAPE.md](IPAD_LANDSCAPE.md).
This layout release does not change the bots identified in the difficulty review.

## iPhone tile-density follow-up

Standard phone play now uses shorter tiles and tighter meld/rack gaps while
retaining 44 px tap widths and 25 px numbers. Larger display choices stay intact;
see [PHONE_TILES.md](PHONE_TILES.md) for measured gains and verification limits.

## More table space on demand

Expanded table now offers temporary Hide/Show rack to inspect or rearrange melds
with more visible space. Primary actions remain available; selection and saves
are preserved and the rack returns at the next turn, view exit or reload. See
[TABLE_INSPECTION.md](TABLE_INSPECTION.md). This does not change tile sizes or rules.

## Earlier releases

Status: Releases 1–3 and the local expansion (multi-round matches and optional
turn timers) are implemented. Each implementation phase is published separately
to `main`. Automated coverage includes guided learning, isolated saves,
delete/replace, hints, penalty warnings, undo, crowded layouts, matches, timeout
handling, offline reload, and explicit updates. Real-device Safari and the
five-person usability study remain unverified. Online multiplayer is deferred at
the user’s request and excluded from active completion criteria. The historical
proposal is archived in [MULTIPLAYER.md](MULTIPLAYER.md).

## Product goal

A person who has never played tile-rummy should be able to learn, finish a first
turn, and return to their game comfortably on desktop, iPad, or iPhone.

Preserve the existing classic rules, static hosting, local-only saves, and shared
human/bot validator. Improve the experience before adding more game modes.

## Starting baseline (before these phases)

The starting release included five screens, an illustrated rules reference,
responsive CSS, mouse dragging and tap selection, bots, and autosave. It lacked an interactive tutorial, dedicated device layouts, and a delete-game
control; those are now implemented. Chromium viewport checks have passed; real iPhone/iPad Safari testing
has not yet been established.

## Release 1: a welcoming game on every device

These three workstreams are the highest priority and should ship together.

### 1. Teach the goal and the first turn

Replace the assumption of prior knowledge with a clear entry choice:

- **Learn to play** starts a short, guided practice game.
- **New game** starts a regular round.
- **Continue game** appears when an unfinished round exists.

Start with: “Be the first to play all the tiles from your rack. Make groups of
matching numbers in different colours, or runs of consecutive numbers in one
colour.” Define “rack”, “table”, “pool”, and “meld” when first introduced; use
“group or run” in the main instructions instead of unexplained terminology.

The practice sequence uses a fixed deal and teaches one action at a time:

1. Select three matching numbers in different colours and place a group.
2. Select consecutive numbers in one colour and place a run.
3. Make an opening play worth 30 points; show the addition explicitly.
4. End a valid turn and watch a narrated opponent move.
5. Draw when no play is available, explaining that drawing ends the turn.
6. Try a deliberately invalid arrangement, explain why it fails, then reset it.
   Explain the regular game's three-tile penalty without surprising the learner.

Finish with an invitation to play against one Easy opponent. Keep jokers and
table rearranging in optional follow-up lessons so the first lesson stays short.
The rules reference remains available during every regular game.

Acceptance criteria:

- A new visitor can identify the objective and start practice without opening a
  long rules page. Experienced players can skip practice immediately.
- Each instruction describes the next concrete action and highlights its target.
  Instructions adapt to mouse, keyboard, or touch without relying on hover.
- Practice uses the real rules engine with valid scripted states. Demonstrating
  a penalty is separate from applying it in a normal game.
- Practice never replaces a saved regular game. Tutorial progress and completion
  are stored separately, with graceful behavior if storage is unavailable.
- Players can exit, restart, or replay practice. Completion does not hide help.
- In a small first-time-player usability check, at least four of five participants
  complete the opening turn without verbal coaching. Treat this as a release
  target, not a result already achieved.

### 2. Let players delete an existing game

Show a saved-game summary on Home: player name, opponents, difficulty, and whose
turn it is, with **Continue game** and **Delete saved game**. Provide the same
delete action in an in-game menu. Completed saved rounds can also be cleared.

Use a confirmation dialog: “Delete this saved game? Your progress will be lost
on this browser.” Offer **Keep game** and **Delete game**, with initial focus on
the safe choice. Starting a new game while another exists gets a separate
replace-game confirmation instead of silently overwriting progress.

Acceptance criteria:

- Cancel preserves the exact saved and in-memory state, including an unfinished
  turn; confirm removes both and returns to Home.
- Confirmed deletion cancels scheduled bot work and prevents autosave from
  recreating the deleted game. Reloading does not show Continue.
- Only RunSet's game data is removed. Sound settings and learning preferences
  remain intact; never use `localStorage.clear()`.
- If removal fails, show an honest error and do not claim the saved game is gone.
- The dialog supports keyboard navigation, Escape, focus containment, and focus
  restoration. Buttons remain easy to distinguish and activate on touch.
- Automated coverage includes cancel, confirm, reload, deleting during a bot turn,
  replacement of a save, and storage failure.

### 3. Design explicit desktop, iPad, and iPhone views

Use one responsive application and shared game state. Layout responds to usable
space and input capabilities, rather than browser/device-name detection. Allow
manual access to touch-friendly controls on tablets with keyboards or trackpads.

| View    | Layout and interaction                                                                                                                                                                                                  |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desktop | Opponents above a broad table; visible rack and action bar; mouse dragging plus click selection; keyboard controls and optional concise shortcuts.                                                                      |
| iPad    | Touch-sized tiles and destinations; a wrapping rack; spacious table in landscape and a stacked layout in portrait; tap selection is fully sufficient. Trackpad dragging remains optional.                               |
| iPhone  | Compact opponent summary; table can scroll independently; a persistent rack and primary actions that respect screen safe areas; clear selection count, Place, and Deselect controls. All actions work without dragging. |

On smaller screens, do not shrink tile targets indefinitely. Prefer controlled
rack scrolling, wrapping, or an expandable rack when many tiles accumulate.
Scrolling a table or rack must not accidentally select or move tiles. Clearly
show when additional table content exists outside the visible area.

Acceptance criteria:

- Complete setup, practice, play, reset, draw, delete, and results on each view.
- Interactive touch targets are at least 44 × 44 CSS px, including small controls.
  Tile colours retain shape cues; selection and invalid states have non-colour cues.
- No unintended horizontal page scrolling. Deliberate rack/table scrolling is
  contained and visibly indicated. Focused tiles and destinations can be brought
  into view without losing selection.
- The table, rack, and primary actions remain reachable with 14, 30, and 50 rack
  tiles, a crowded table, long names, and one to three opponents.
- Rotation, iPad Split View resizing, browser toolbar changes, and opening the
  name keyboard preserve game state and do not obscure the required controls.
- Keyboard play, text enlargement, reduced motion, and both themes still work.

Required verification matrix (CSS pixel sizes are representative test viewports):

| Platform              | Coverage                                                                                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------- |
| Desktop               | 1280 × 800 and 1440 × 900; current Chrome, Firefox, and macOS Safari; keyboard and mouse.                |
| iPad                  | 768 × 1024 and 820 × 1180, portrait and landscape; narrow Split View; actual iPad Safari with touch.     |
| iPhone                | 375 × 667, 390 × 844, and 430 × 932; portrait and landscape; actual iPhone Safari, including safe areas. |
| Small-screen baseline | Retain the existing 360 px width support.                                                                |

Viewport automation is a regression check, not evidence of real-device Safari
compatibility. Record which physical-device checks were completed before release.

## Release 2: help players understand their choices

Build on the learning experience and device layouts from Release 1.

- Add contextual explanations: “This group repeats blue” or “This run is missing
  a 6”, with a suggested correction. Show an opening-point breakdown.
- Add **Show a possible move**, first as an explanation/highlight, then an explicit
  optional placement. Never auto-play a hint or silently change the table.
- Offer optional narrated bot moves: explain the group, run, or extension just
  played. Preserve pacing controls and reduced-motion preferences.
- Add optional lessons for jokers, their represented values, exact replacement,
  and splitting or merging table melds.
- In learning mode, explain the penalty and offer **Keep editing**, **Reset turn**,
  or explicit confirmation before completing an invalid turn. Keep classic
  penalties intact and make the mode's assistance clear.

Acceptance: every explanation and hint agrees with the engine; hints work during
unfinished turns without losing edits; hidden bot racks remain private; hints
and bot planning keep the UI responsive on iPhone and iPad.

## Release 3: make regular play more comfortable

- Undo one move within the current turn, in addition to full Reset turn.
- Improve crowded-table navigation and provide an optional larger-tile view.
- Add restart/rematch controls with explicit saved-game replacement behavior.
- Add installable offline support with an update flow that preserves active games.
- Review Hard-bot planning on real mobile hardware; move search into a worker if
  measurements show input or animation stalls. Retain bounded searches and the
  shared legality validator.

Acceptance: undo cannot reverse a completed turn, reveal future pool tiles, or
break tile conservation; offline/update tests preserve valid saved games.

## Local expansion shipped; online multiplayer deferred

Multi-round matches to 100/200/500 points and optional 60/120-second turn timers
are implemented. Timers remain off by default for learners. Online multiplayer
is outside the current scope; no backend setup or workspace access is required.
Focus remaining validation on Apple devices and first-time-player usability.

## Implementation order and release gates

1. Capture current UI flows and create fixtures for onboarding, saved turns,
   crowded tables, and large racks.
2. Implement safe delete/replace behavior and its persistence regressions.
3. Build the desktop/tablet/phone layouts and reusable accessible dialog controls.
4. Add the guided first game using the responsive controls and isolated practice
   state, then run the first-time-player usability check.
5. Ship Release 1 after its three workstreams pass; proceed to contextual coaching
   and hints, then convenience features.

For each release, run TypeScript checks, engine/persistence tests, bot legality
simulations, and the production build. Add browser regressions for the changed
flows and complete the relevant physical-device checks. Recheck the production
bundle budget of 100 kB gzipped when adding tutorial or offline code; defer-load
optional lessons where useful. Update README with shipped behavior and label
unimplemented work as planned. Use these acceptance criteria to assess readiness
rather than assigning dates before implementation and device testing.
