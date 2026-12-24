# Tabletop 4 checks

## Classic rules

The review used the project's [Classic interpretation](CLASSIC_FOLLOWUP.md), the game reducer, meld validator and existing engine tests. The new tabletop controls use the same reducer as ordinary play.

| Area | Expected behaviour and regression coverage |
| --- | --- |
| Opening | A batch of rack-only melds totalling exactly 30 qualifies. A sub-30 batch or a batch changing an existing public meld is rejected. Individual groups may still be staged while building the opening. |
| Physical inventory | No duplicates, omitted public tiles or tiles outside the rack and board may enter a plan. A legal batch adds a single Undo entry. |
| Rearrangement | Only valid final runs and sets can finish. At least one rack tile must be played. Splitting and extending preserve public inventory. |
| Jokers | Existing Classic cases cover joker openings, valid replacements, reuse and rejection of incomplete sets. Ambiguous assignments use the game's highest scoring legal reading. |
| Expiry and scoring | Existing tests cover valid and invalid timed edits, blocked scores and historical results. The optional pause between opponents applies only without a deadline. |
| Adjudication | The blocked-game checker must establish inability for every player. Incomplete searches continue play. |

The game uses a random starter and the shared series tie convention described in the Classic follow-up. This review checks the implemented rules and does not certify every possible tile arrangement.

## Repeatable checks

- Run `npm test` for the engine, storage and guidance checks. The inventory case in `src/engine/classic.test.ts` cycles 120 edits through a 100-entry Undo limit, serializes, reloads, undoes and resets.
- Run `npx playwright test tabletop.spec.ts` for touch gestures, accessibility, private planning, Focus and profile restoration.
- Run `npm run test:compat -- e2e-compat/tabletop.spec.ts` with the configured browsers installed. The stress case uses 104 natural tiles on the table and one joker in each rack. It checks tile counts, containment, overlap and saved bytes across orientation changes and reload. Screenshots are diagnostic. Geometry assertions provide the automated visual checks.
- CI also runs the extended-session, offline recovery, update and compatibility suites. Browser simulation leaves physical iPad touch, battery consumption and thermal behaviour for device testing.
