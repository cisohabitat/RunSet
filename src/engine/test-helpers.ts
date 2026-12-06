import { expect } from "vitest";
import { newGame, type GameState } from "./game";
import { tiles } from "./tiles";
import type { Meld } from "./meld";
export function fixture(
  rack: number[],
  table: Meld[] = [],
  melded = false,
): GameState {
  const s = newGame("You", 1, "normal", 42);
  s.current = s.players.findIndex((p) => p.bot === null);
  s.players[s.current].rack = rack;
  s.players[s.current].melded = melded;
  s.table = structuredClone(table);
  s.turnStart = { rack: [...rack], table: structuredClone(table) };
  const used = new Set([...rack, ...table.flatMap((m) => m.tiles)]),
    rest = tiles.map((t) => t.id).filter((id) => !used.has(id));
  s.players[1 - s.current].rack = rest.splice(0, 14);
  s.pool = rest;
  return s;
}
export function conserved(s: GameState) {
  const ids = [
    ...s.pool,
    ...s.players.flatMap((p) => p.rack),
    ...s.table.flatMap((m) => m.tiles),
  ];
  expect(ids).toHaveLength(106);
  expect(new Set(ids).size).toBe(106);
}
/** Synthetic rule-state: both sub-30 one-tile racks are unopened. */
export function blockedFixture(): GameState {
  const table = Array.from({length:8},(_,i)=>({id:`blocked-${i}`,tiles:Array.from({length:13},(_,n)=>i===0&&n===4?104:i===0&&n===11?105:i*13+n)}));
  const s = fixture([4],table);
  s.players.forEach(p => p.melded = false);
  s.players[1-s.current].rack.push(...s.pool.splice(0));
  return s;
}
