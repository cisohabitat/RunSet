# Classic rules correction

Current policy is refined by [CLASSIC_FOLLOWUP](CLASSIC_FOLLOWUP.md): passes alone
cannot end a game, retrieved jokers must help form a new set, valid plays stay
at expiry, and Classic series are available. Earlier counts and implementation
notes below describe the preceding release, not the current gate.

Requested after the rule review of `84f0268ee1c5e10ac55aac56f65e89e1f4b2a43c`.
The reference is the publisher's [2025 English Classic rulebook](https://rummikub.com/wp-content/uploads/2025/06/4600-0236-0013-EN-_rummikub-Classic.pdf).
This user request supersedes the earlier RunSet house rules documented in
historical reviews. No historical release result verifies this change.

## Rules and implementation

Classic permits freeing jokers with rack or public tiles, either missing colour
in a three-tile group, and splitting sets. Every final set must be valid, all
public tiles remain public, and an accepted turn must play at least one rack
tile. The rack-only 30-point opening still precedes table manipulation.

Removed the exact-rack-replacement/previous-joker-colour restriction from the
shared validator. Humans, hints, all bots and practice use the same final-set
check. Incomplete or missing table jokers still produce targeted recovery help.
Existing replacement lessons remain valid examples rather than exclusive rules;
their recorded instructions and physical-tile objectives stay intact.

When two jokers permit a group or a run, inspectMeld chooses the higher-scoring
legal reading; ties retain the group. Thus red 9 + two jokers is displayed and
validated as 9–10–11 worth 30, rather than blocking a possible opening at 27.
Group extension no longer treats displayed joker colours as permanent identities.
The same interpretation is used by diagrams, hints, bots and the opening total.
Runs still fill internal gaps and extend high within 1–13; no wrapping or duplicate
natural colours/numbers is introduced.

Blocked scoring subtracts the lowest rack value from each other rack; losses
sum to the winner's gain. The explicit conserved 5-versus-12 witness scores
+7/−7. Ordinary empty-rack scoring is unchanged. The results screen shows actual
deductions and their equation in both languages. The publisher does not specify
a lowest-value tie procedure; RunSet retains its disclosed seat-order convention.

New UI deals default to one-minute turns. At expiry an invalid unfinished draft
is restored and draws up to three penalty tiles; otherwise expiry draws one or
passes. Empty pools advance pass accounting. The original deadline applies even
to a late Reset/End action. Board timers, resume summaries and setup explain the
same distinction. No-timer/two-minute choices are marked relaxed play. Gentle
defaults select no timer. Existing explicitly chosen timer settings remain.
Score-target matches remain a labelled optional series format; Classic scoring
applies within each game. Practice stays untimed.

## Saved games

The optional `rules: "classic-2025"` marker distinguishes current completed-game
scoring. New games and nextRound set it, and advance sets it when any continuing
game finishes. Unmarked completed saves retain their previous recorded results.
Historical match rounds/totals are not recomputed. A continued match adopts the
new rules for its next game, and unknown markers are rejected by validSave.
The existing version-1 storage keys, optimistic save protection and update
consent remain. The historical-upgrade suite must pass on every browser profile.

## Regression evidence and publication

Twelve additional unit cases cover ambiguous readings, hints/all bots, group and
table replacements, splitting, no-play/incomplete rejection, difference scoring,
legacy results, match continuation, deadline boundaries and translation.
Two bilingual native journeys exercise the three joker witnesses, the +7/−7
result and preserved +12/−12 legacy result, a late-action penalty, setup's standard
default and optional relaxed timing. They run in main and all compatibility and
hosted profiles, including a first-use offline visit. Cases use full 106-ID
inventory and strict native target bounds; no forced clicks or added timeouts.

Previous cases remain. Expectations tied to the old house rules change explicitly:
the former "joker-without-replacement" endgame is now a legal finish; the bot's
first-destination rejection fixture uses a genuine unfillable gap; ambiguous
meld points use the legal maximum; and an expired invalid penalty dialog draws
three for its original player while leaving the next player's rack untouched.
The independent match-score audit uses differences for current rules and retains
legacy completed-score arithmetic. Existing historical JSON reports are not
rewritten as measurements of this engine.

Expected full gate: **237 units, 929 browser cases, 104 hosted checks**. Browser
breakdown: 357 main, 154 per compatibility profile, 70 offline and 40 upgrades.
Hosted review is 26 per profile. Keep the original twelve CI jobs, 20-minute job
limits, five-minute offline shard limits, 100,000-byte initial gzip budget, all
native geometry/focus assertions and all prior live cases. Publish main, then
require the exact commit's entire CI, matching READY production, full hosted
acceptance and a final main/production SHA recheck before reporting released.

Local checks passed: 237 units, 33 affected native browser cases plus the corrected
deadline-dialog case, and 14 selected built-Chromium first-use offline cases.
The deadline-dialog check now holds the original two-second limit with a logical
clock until the real dialog opens, then advances past the deadline; this removes
a cold-compilation race without increasing its limit. The initial production build measured
99,111 initial gzip bytes with 80 precached files. Type checking, static/dynamic
translation checks, test discovery and documentation-link/diff checks pass.
The new exact-commit CI and hosted gates remain required at publication time.

The initial `b3f6c5d` publication's [CI 47624009896](https://github.com/cisohabitat/RunSet/actions/runs/47624009896)
passed quality and all four historical upgrades, but both offline shards exposed
old one-tile expiry expectations in move-help and turn-confidence. Those and the
matching session-comfort expectation now assert the exact restored rack plus the
first three pool tiles. No case, native action, validity or deadline assertion is
removed. The correction requires a fresh complete exact-commit gate.
All four affected offline cases and the timed-break case passed locally after
the correction, with unchanged timeouts and exact restored-rack/tile assertions.

The `d458101` [CI 47624783384](https://github.com/cisohabitat/RunSet/actions/runs/47624783384)
passed quality, all 70 offline checks and all 40 upgrades, then exposed additional
expectations in the extended-session and fresh-setup journeys. The session now
checks both the three physical drawn tiles and the remaining pool; fresh setup
expects 60 seconds. Complete-match deals 81001/81002 were selected for the old
rules; the new legal joker plays alter their scoring and duration. The native
journeys now use distinct 81004/81005 deals, which a conserved reducer simulation
completed in two games at the same 200-point target. The native journeys retain
their four-game/400-action/180-second bounds and independent score, backup,
recovery and real-worker checks. Historical reports retain their original seeds.

The longer Chinese penalty wording also caused a real comfortable-phone Full
screen regression: the timed toolbar wrapped, leaving less than the existing
300 px visible table floor. Its timed phone row gap is now zero with a 4 px bottom
margin. Fonts, tiles, controls, the selector width and complete penalty wording
stay unchanged. The original 300/450 px geometry assertions remain. The iPad job
reached its 20-minute limit while processing the old failing match/session cases;
that limit and every browser case remain unchanged in the fresh gate.

Physical Apple devices, older-player sessions and native Mandarin listening
remain paused. The original uploaded specification was unavailable during this
review; the user's request to follow standard rules selects the publisher's
rulebook above as the rule reference.

The toolbar/fixture correction passed all twelve affected local main-browser
cases and four selected built-Chromium offline cases. Both native complete
matches finished two games (81004: 65 actions, 81005: 68 actions), preserving
all score/recovery assertions. The final build measures 99,109 initial gzip
bytes with 80 precached files. Its own full CI/live gate is still required.

The `97975ff` [CI 47627217323](https://github.com/cisohabitat/RunSet/actions/runs/47627217323)
passed all 357 Chromium cases, both 154-case WebKit profiles, quality, offline and
upgrades. Firefox passed 153 cases but its new Chinese Classic case raced the
background expiry interval against preparation of the native late Reset click.
The game correctly advanced and disabled the old control before input arrived.
The test now pauses interval delivery while its original deadline is crossed,
performs the native late action, checks exact rack/pool/deadline and one advance,
then resumes the test clock before subsequent navigation. Production timing and
input handlers are unchanged. Local bundled Firefox could not create its profile
in this managed environment; configured GitHub Firefox remains required evidence.
Both local native Chromium cases and both built first-offline Classic cases
passed with the controlled deadline boundary. All case budgets remain unchanged.
