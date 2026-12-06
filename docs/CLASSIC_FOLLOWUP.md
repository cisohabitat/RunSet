# Classic rule review follow-up

This correction follows the review of `4f93162fa9b8595986b000f53f9143ebc970382d`
against the publisher's [2025 Classic rulebook](https://rummikub.com/wp-content/uploads/2025/06/4600-0236-0013-EN-_rummikub-Classic.pdf).
It supersedes the final-set-only joker policy, universal draft rollback at expiry,
and all-pass ending described in earlier implementation records.

## Blocked games

Consecutive empty-pool passes request adjudication; they do not award a win.
The playing state remains saved while a cancellable Worker checks every seat.
The check enumerates legal physical-tile groups and runs, searches disjoint
rack-only opening combinations or covers every public tile with at least one
rack tile played, and applies the shared joker restrictions. Positive witnesses
stop the review. Only complete inability proofs for every seat end the game.
Candidate enumeration and recursive search both propagate an exhausted deadline
as unknown. The normal worker startup/work watchdogs remain 10 seconds/2.5 seconds;
a failure, cancellation or incomplete search must never become a blocked win.
Unknown checks explicitly continue play. They do not establish inability.

Both passes and unknown reviews can be strategy stalls: a bounded chooser may
miss a legal rearrangement. Ordinary play while a draw remains, hidden-hand
redaction for bots/hints, and all existing work budgets remain intact. The
empty-pool fallback described below is the explicit strategy exception.
The adjudicator alone receives all racks, returns only a boolean and never
offers a hidden-hand plan. State identity, seed/turn checks, cancellation and
disabled game inputs prevent stale results from completing a different position.
Adjudication time is outside a player's next turn; its deadline starts when the
review returns. Leaving play cancels review and preserves the pending save.

`blockedVerified: true` marks newly proved completed games. Old completed games
retain their actual scores and pass-based ending descriptions. No retroactive
proof is invented. Synthetic sub-30 unopened-rack fixtures exercise negative
proof and scoring; they are rule-state controls, not fully played random games.
The positive control has a real available 30-point opening and must continue.

## Jokers and time limits

The selected interpretation of “new set” rejects a retrieved joker merely added
to another intact turn-start set, including a renamed copy of that set. A set
which retains its original joker and companions may still extend. A retrieved
joker may form a new set with public tiles; the rack play may happen elsewhere.
Splitting, public replacements and either missing group colour remain legal.
Humans, practice, hints, bots and adjudication share this validator. Help names
the specific new-set obligation and offers Reset.

At expiry, an accepted-layout draft with at least one rack tile played stays on
the table; opening status and latest tiles are retained, one tile is drawn if
available, and the turn advances once. A legally emptied rack wins without an
overtime draw. Invalid drafts still restore and draw up to three penalty tiles.
Untouched turns draw one or pass. Explicit Draw still restores the draft. Native
late Reset tests hold interval delivery across the deadline and check exact
rack, table, pool and once-only advancement. Read-only Home and board clock
explanations match these cases in both languages.

## Classic series

Setup offers one, two or three Classic rounds. Each round contains one game per
player; a two-player one-round series therefore has two games. All game wins and
signed scores persist. After the agreed number of games, most wins ranks first,
then total points. Equal wins and points share the series victory; this final
tie convention is disclosed. There is no extra sudden-death game. Seats remain
stable and a Classic next game's starter is selected randomly; the digital
selection replaces the physical highest-tile draw. Existing optional score-target
matches keep their original continuation and starter behavior. Restart/settings
preserve the chosen format, and save validation rejects unknown formats,
inconsistent counts and impossible score histories.

## Evidence and gates

The preceding Classic release's entire CI
[47629982583](https://github.com/cisohabitat/RunSet/actions/runs/47629982583) passed
at `4f93162` after a complete 154-case phone WebKit rerun. Matching production
review [47633250439](https://github.com/cisohabitat/RunSet/actions/runs/47633250439)
passed 104 live checks. Neither verifies this follow-up commit.

This follow-up adds 17 unit controls and two bilingual native journeys to main,
all compatibility profiles and hosted acceptance. Expected gate: 254 units,
937 browser cases (359 main, 156 per compatibility profile, 70 offline,
40 historical upgrades), and 120 live checks (30/profile). All previous cases,
20-minute jobs, five-minute offline steps, native target/focus/board floors and
the 100,000-byte initial gzip budget remain required.

The 1,000/5,000-turn lifecycle simulations and all original bot simulation seeds
remain. When a deliberately limited strategy stalls with an unproved blocked
position, headless audits leave the game unfinished and unscored, then start the
next independent lifecycle sample. Reports distinguish started games from actual
finishes and record unscored stalls. Benchmark latency excludes adjudication;
stalled games have no winner and suppress sample win rates. Historical reports
are not rewritten. No omniscient assistance is used to make a lifecycle sample
finish. These checks do not establish bot strength.

Full-match testing exposed a real empty-pool stall: limited bots could keep
passing while public additions/rearrangements remained legal. When an opened
computer's usual chooser finds no rack play and the pool is empty, every level
now tries the existing extension/local-repair/repartition paths inside the same
original deadline. Normal play while a draw remains and the zero-budget fallback
are unchanged. Setup, rules and Opponent guide disclose this endgame exception.
No unseen rack is used. The native match's human may also request and place the
real hint when its simple new-meld chooser finds nothing; it retains the full 200-point target, four-game/
400-action/180-second bounds, independent scoring and actual backup recovery.
Initial local controls used 81004/81030 (superseded by the proved deals below): 81005's legal empty-rack
finishes no longer reached the target within the retained fixture limit. The
same-input conserved reducer audit completed 81030 in two games at 389 points;
that is discovery evidence, not native-browser acceptance or a strength sample.
The native test's own score/recovery gate remains required. The move-help helper waits for its
original native centre-hit condition after one reveal, without repeated scrolling
or forced input; the preceding release's phone trace exposed asynchronous scroll
settling before an immediate hit assertion.

Local verification passed 252 units, the 26 updated engine controls, type checking,
the benchmark smoke and the 99,888-byte initial gzip build (80 cached assets).
Eight selected built-Chromium first-use offline Classic/resume cases passed,
followed by both complete offline matches: 81004 finished two games in 72 turns
at 222 points; 81030 finished two games in 28 turns at 389 points. These are
observations on this host, not fixed expected AI outputs. The native match keeps
independent score and backup assertions and all original limits. New publication
still requires the exact commit's full CI and matching production/live gate.

The initial `9ceab57` publication passed quality, both offline shards and all
historical upgrades. Built-browser preflight passed all 28 cases in Firefox and
both WebKit profiles; Chromium passed 26 but both new timeout cases captured
the previous saved bytes before the draft write completed. The product retained
the correct new meld. The test now waits for the exact independent reducer
draft and Saved feedback, and waits for final series history before its reload
baseline. This is a checkpoint correction, with no runtime changes, omitted
cases, forced input or added timeouts. The corrected commit needs its own gate.
The final copy scan also replaced Classic next-game logs which incorrectly used
the optional score-target format's zero target. They now use the translated
Classic series label, with a regression assertion in the existing series test.
The final label build passed at 99,892 initial gzip bytes with 80 cached assets;
all 15 follow-up engine cases and both native bilingual journeys passed locally.

The first complete `7fef205` CI passed quality, offline, upgrades and iPad's
156-case compatibility suite. Main exposed one legacy result fixture still
expecting passes to end play and a recovery checkpoint confined to one placement
branch; phone WebKit exposed browser-dependent match scores exceeding the fixture
limit. The completed legacy fixture is now marked explicitly without pretending
that its large hand has no legal move. Native full matches use an exact,
current-rack-only opening control instead of a five-ms heuristic, then actual
Hint controls. Both literal and hinted placements perform the original backup,
reload, Undo and restore sequence, awaiting their full persisted rack/table
checkpoint. Targets, deals, bounds, production AI and all old assertions remain.
Complete matches now also run in all four release-review profiles: 120 total
live cases, retaining every former case. A fresh exact-commit gate is required.

The final bounded match controls use two distinct fresh deals, 107854/386592.
Each has a literal four-meld opening using all 14 genuinely dealt human tiles.
The actual first computer turns and their choices remain untouched. Independent
exhaustive rack-only enumeration proves their minimum remaining rack values
are [52,81,52] and [90,76,98]; no computer can empty its rack before the human.
After the unchanged first game's 102-point win, the fresh game therefore
guarantees at least 287/366 cumulative points, above the unchanged 200 target.
Both witnesses are submitted through native individual tile/destination input,
with the full backup/reload/Undo/restore checkpoint before legally ending play.
Two new unit cases check the real shuffle, every physical ID, both lower bounds,
legal acceptance, scores, save validity and no extra game. Expected units: 254.
These are deliberately rare lucky opening deals and a lifecycle conformance
control; they do not establish ordinary match duration or bot strength. Existing
1,000/5,000-turn and extended-session coverage remains separate and unchanged.
Local final checks passed all 254 units, both proved native matches and the
legacy results case, then both built first-use offline matches. Observed totals
were [288,-67,-101,-120] and [374,-108,-96,-170], each after two games with four
personal turns in the fresh game. These outcomes satisfy the independently
proved lower bounds; the production gate still needs all twelve CI jobs and
120 matching live checks for the new exact SHA.

Publish main, require its whole exact-SHA CI, matching READY production, all 120
live checks and a final main/production SHA recheck before reporting released.
Physical-device, older-player and native Mandarin studies remain paused.
