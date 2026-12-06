/// <reference lib="webworker" />
import { planBot } from "../engine/bot";
import { planHint } from "../engine/coaching";
import type { GameState } from "../engine/game";
import { isBlocked } from "../engine/blocked";
self.onmessage = (
  event: MessageEvent<{ kind: "bot" | "hint" | "blocked"; game: GameState }>,
) => {
  try {
    self.postMessage({
      result:
        event.data.kind === "blocked" ? isBlocked(event.data.game) : event.data.kind === "bot"
          ? planBot(event.data.game)
          : planHint(event.data.game),
    });
  } catch {
    self.postMessage({
      error: `The planner could not finish. Try again or ${event.data.game.pool.length ? "draw a tile" : "pass"}.`,
    });
  }
};

// Imports are complete. Startup latency must not consume the planning watchdog.
self.postMessage({ ready: true });
