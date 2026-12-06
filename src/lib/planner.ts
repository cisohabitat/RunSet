import type { GameState } from "../engine/game";
import type { Meld } from "../engine/meld";
import type { Hint } from "../engine/coaching";
export function runPlanner(
  game: GameState,
  kind: "blocked",
  signal: AbortSignal,
): Promise<boolean>;
export function runPlanner(
  game: GameState,
  kind: "bot",
  signal: AbortSignal,
): Promise<Meld[]>;
export function runPlanner(
  game: GameState,
  kind: "hint",
  signal: AbortSignal,
): Promise<Hint>;
export function runPlanner(
  game: GameState,
  kind: "bot" | "hint" | "blocked",
  signal: AbortSignal,
): Promise<Meld[] | Hint | boolean> {
  return new Promise((resolve, reject) => {
    const fallback = game.pool.length ? "draw a tile" : "pass";
    if (signal.aborted) {
      reject(new Error("Cancelled"));
      return;
    }
    const worker = new Worker(
      new URL("../workers/planner.ts", import.meta.url),
      { type: "module" },
    );
    const finish = () => {
      worker.terminate();
      clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
    };
    const abort = () => {
      finish();
      reject(new Error("Cancelled"));
    };
    let ready = false;
    let timeout = setTimeout(() => {
      finish();
      reject(new Error(`The planner could not start. Try again or ${fallback}.`));
    }, 10000);
    signal.addEventListener("abort", abort, { once: true });
    worker.onerror = () => {
      finish();
      reject(new Error(`Planning is unavailable. You can still ${fallback}.`));
    };
    const safe = structuredClone(game);
    safe.history = [];
    safe.log = [];
    safe.players.forEach((p, i) => {
      if (kind !== "blocked" && i !== safe.current) p.rack = [];
    });
    worker.onmessage = (e) => {
      if (e.data?.ready === true && !ready) {
        ready = true;
        clearTimeout(timeout);
        timeout = setTimeout(() => {
          finish();
          reject(new Error(`Planning took too long. Try again or ${fallback}.`));
        }, 2500);
        worker.postMessage({ game: safe, kind });
        return;
      }
      if (!ready) return;
      finish();
      if (e.data.error) reject(new Error(e.data.error));
      else resolve(e.data.result);
    };
  });
}
