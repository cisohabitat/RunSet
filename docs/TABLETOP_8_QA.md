# Tabletop 8 release review

## Player checks

- On desktop and iPad, switch to Focus, drag a selection and check both the source and destination. Undo and redo before ending the turn. Rotate with a selection and verify that only the view changes.
- In Learn to play, open a before-and-after example, return to practice and select red 4 through 7. The heading must scroll clear of every target. Check English and Simplified Chinese.
- In Help me, enable turn tips with sound on. Check slower speech, one cue per stage each turn, muted play, switching apps and manual playback. Live speech depends on device voices. Recorded examples use the existing offline audio.
- Check a saved table against Home. Only public tiles belong in the preview. Cancel a favourite replacement, reload and verify the original save. Clear history and check that personal results disappear.

## Automated checks

The local unit run passed 270 tests covering Classic rules, jokers, scoring, save validation and simulation. The security configuration check passed. The production build measured 98,498 bytes of initial HTML and referenced compressed CSS and JavaScript. Home is loaded separately. This figure excludes subsequent requests.

The iPad WebKit job sometimes exceeded the 180-second limit during extended sessions. The four long sessions now run in a separate job with one worker. Test discovery confirmed 155 regular and four extended cases. Keep all 120 untimed edits, rotation, 106 unique tiles, recovery and memory checks. Runner contention is a hypothesis. Physical iPad and iPhone audio, touch and battery checks remain outstanding.

## Bot samples

Seed 1 completed three rotations at each of 20 and 380 ms. An earlier intermittent short-budget stall did not recur in this run. An unproved blocked position must remain unfinished and unscored.

With personalities enabled, seed 9389 completed six [mixed](TABLETOP_8_MIXED.json) and six [paired](TABLETOP_8_PAIRS.json) orders at a requested 380 ms. No submitted plans were rejected. Maximum measured planning time was 242.76 ms. A single deal cannot establish difficulty balance or rule out other stalls.

```sh
npm test
node scripts/check-security.mjs
npm run build
npm run benchmark -- --seeds=1 --budget=20 --out=/tmp/short.json
npm run benchmark -- --seeds=1 --budget=380 --out=/tmp/production.json
node scripts/review-difficulty.mjs --mode=mixed --seeds=1 --first-seed=9389 --personalities=true --budget=380 --out=/tmp/mixed.json
node scripts/review-difficulty.mjs --mode=pairs --seeds=1 --first-seed=9389 --personalities=true --budget=380 --out=/tmp/pairs.json
```
