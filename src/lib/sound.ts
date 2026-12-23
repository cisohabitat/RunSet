import {level} from "./level";
import { results, type GameState } from "../engine/game";
export type Cue =
  | "select"
  | "clack"
  | "place"
  | "draw"
  | "invalid"
  | "turn"
  | "win"
  | "lose";
let context: AudioContext | undefined;
const sounding = new Set<OscillatorNode>();
/** Cancel sounding and future-scheduled notes without closing the gesture-primed context. */
export function stopSounds() {
  for (const osc of sounding) {
    try {
      osc.stop();
    } catch {
      /* A completed optional note may already be stopped. */
    }
  }
  sounding.clear();
}
/** Unlock from a real pointer/key gesture, without playing a note. */
export function primeAudio() {
  try {
    if (!context || context.state === "closed") context = new AudioContext();
    if (context.state !== "running") void context.resume().catch(() => {});
  } catch {
    /* Audio is optional. */
  }
}
export function transitionCue(
  before: GameState | null,
  after: GameState | null,
): Cue | null {
  if (
    !before ||
    !after ||
    before === after ||
    before.seed !== after.seed ||
    after.turn < before.turn
  )
    return null;
  if (before.phase !== "over" && after.phase === "over")
    return results(after).find((player) => player.winner)?.bot ? "lose" : "win";
  if (after.turn !== before.turn) {
    if (!before.players[before.current].bot)
      return after.pool.length < before.pool.length ? "draw" : "turn";
    return after.players[after.current].bot ? null : "turn";
  }
  if (JSON.stringify(before.table) !== JSON.stringify(after.table)) {
    const oldRack =
      before.players.find((player) => !player.bot)?.rack.length ?? 0;
    const newRack =
      after.players.find((player) => !player.bot)?.rack.length ?? 0;
    return newRack > oldRack ? "select" : "place";
  }
  return after.notice && after.notice !== before.notice ? "invalid" : null;
}
export function sound(cue: Cue, muted: boolean) {
  if (muted || !context || context.state !== "running" || document.hidden)
    return;
  try {
    const notes: Record<Cue, number[]> = {
      select: [840],
      clack: [980],
      place: [1170, 540],
      draw: [310, 183],
      invalid: [190, 150],
      turn: [440, 550, 660],
      win: [523, 659, 784, 1047],
      lose: [392, 330, 262],
    };
    const duration = cue === "clack" || cue === "select" ? 0.06 : cue === "place" ? 0.12 : 0.18;
    const scale=level("effects"); if(!scale) return;
    const volume = cue === "select" ? 0.015 : cue === "win" ? 0.04 : 0.028;
    notes[cue].forEach((freq, i) => {
      const osc = context!.createOscillator(),
        gain = context!.createGain(),
        t = context!.currentTime + i * 0.09;
      osc.connect(gain);
      gain.connect(context!.destination);
      osc.frequency.value = freq;
      osc.type = cue === "clack" || cue==="place" || cue==="select" ? "triangle" : "sine";
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(volume*scale, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      sounding.add(osc);
      osc.onended = () => {
        sounding.delete(osc);
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(t);
      osc.stop(t + duration + 0.01);
    });
  } catch {
    /* Sound is optional. */
  }
}
