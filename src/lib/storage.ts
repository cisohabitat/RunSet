import { inspectMeld } from "../engine/meld";
import { type GameState, results, matchWinner } from "../engine/game";
import { rackTotal, tiles } from "../engine/tiles";
const MAX_ROUND_SCORE = rackTotal(tiles.map((tile) => tile.id));
export const SAVE_KEY = "runset.save.v1";
export const BACKUP_KEY = "runset.backup.v1";
let expectedRaw: string | null | undefined;
let generation = 0;
let unreadable = false;
let pending: Promise<unknown> = Promise.resolve();
export type WriteResult =
  | { ok: true }
  | { ok: false; reason: "conflict" | "storage" | "invalid" };
function lockedWrite(change: () => void): Promise<WriteResult> {
  const scheduled = generation;
  const work = (): WriteResult => {
    try {
      if (unreadable || scheduled !== generation)
        return { ok: false, reason: "conflict" };
      const actual = localStorage.getItem(SAVE_KEY);
      if (expectedRaw === undefined) expectedRaw = actual;
      if (actual !== expectedRaw) return { ok: false, reason: "conflict" };
      change();
      expectedRaw = localStorage.getItem(SAVE_KEY);
      return { ok: true };
    } catch {
      return { ok: false, reason: "storage" };
    }
  };
  const run = () =>
    typeof navigator !== "undefined" && navigator.locks
      ? navigator.locks.request("runset-game-save", work)
      : Promise.resolve(work());
  const result: Promise<WriteResult> = pending
    .then(run, run)
    .catch(() => ({ ok: false, reason: "storage" }));
  pending = result;
  return result;
}
export function validSave(value: unknown): value is GameState {
  try {
    return validateSave(value);
  } catch {
    return false;
  }
}
function validateSave(value: unknown): value is GameState {
  if (!value || typeof value !== "object") return false;
  const s = value as GameState;
  if (s.coach !== undefined && typeof s.coach !== "boolean") return false;
  if (
    s.version !== 1 ||
    typeof s.notice !== "string" ||
    s.notice.length > 2000 ||
    !["playing", "over"].includes(s.phase) ||
    !Array.isArray(s.players) ||
    s.players.length < 2 ||
    s.players.length > 4 ||
    !Number.isInteger(s.current) ||
    !s.players[s.current] ||
    !Array.isArray(s.pool) ||
    !Array.isArray(s.table) || s.table.length > 106 ||
    !s.turnStart ||
    !Array.isArray(s.turnStart.table) || s.turnStart.table.length > 35 ||
    !Array.isArray(s.turnStart.rack) ||
    !Array.isArray(s.lastPlaced) ||
    !Array.isArray(s.log) ||
    s.log.length > 100 ||
    !Number.isInteger(s.turn) ||
    s.turn < 1 ||
    !Number.isFinite(s.seed) ||
    !Number.isInteger(s.passes) ||
    s.passes < 0 ||
    s.passes > s.players.length
  )
    return false;
  if (
    s.players.some(
      (p) =>
        typeof p.name !== "string" ||
        p.name.length < 1 ||
        p.name.length > 24 ||
        ![null, "easy", "normal", "hard"].includes(p.bot) ||
        typeof p.melded !== "boolean" ||
        !Array.isArray(p.rack),
    ) ||
    s.players.filter((p) => p.bot === null).length !== 1 ||
    s.table.some((m) => typeof m.id !== "string" || !Array.isArray(m.tiles) || !m.tiles.length)
  )
    return false;
  if (
    s.log.some((x) => typeof x !== "string" || x.length > 2000) ||
    s.lastPlaced.some((id) => !Number.isInteger(id) || id < 0 || id > 105) ||
    s.turnStart.table.some(
      (m) =>
        typeof m.id !== "string" ||
        !Array.isArray(m.tiles) ||
        m.tiles.some((id) => !Number.isInteger(id) || id < 0 || id > 105) ||
        !inspectMeld(m.tiles).valid,
    )
  )
    return false;
  const snapshot = [
    ...s.turnStart.rack,
    ...s.turnStart.table.flatMap((m) => m.tiles),
  ];
  const active = [
    ...s.players[s.current].rack,
    ...s.table.flatMap((m) => m.tiles),
  ];
  // Reuse membership across up to 100 Undo snapshots.
  const activeIds = new Set(active);
  if (
    new Set(snapshot).size !== snapshot.length ||
    snapshot.length !== active.length ||
    snapshot.some((id) => !activeIds.has(id))
  )
    return false;
  if (new Set(s.table.map((m) => m.id)).size !== s.table.length) return false;
  if (
    new Set(s.turnStart.table.map((m) => m.id)).size !==
    s.turnStart.table.length
  )
    return false;
  if (s.rules !== undefined && s.rules !== "classic-2025") return false;
  const pending = s.phase === "playing" && s.passes === s.players.length;
  if (s.blockedVerified !== undefined && (
    s.blockedVerified !== true || s.phase !== "over" ||
    s.rules !== "classic-2025" || s.passes !== s.players.length
  )) return false;
  // Adjudication starts and ends on the same untouched turn boundary.
  if ((pending || s.blockedVerified) && (
    s.history?.length || s.players.some(p => !p.rack.length) || s.pool.length ||
    JSON.stringify(s.table) !== JSON.stringify(s.turnStart.table) ||
    JSON.stringify(s.players[s.current].rack) !== JSON.stringify(s.turnStart.rack)
  )) return false;
  if (s.turnSeconds !== undefined && ![0, 60, 120].includes(s.turnSeconds))
    return false;
  if (s.turnSeconds && (!Number.isFinite(s.deadline) || s.deadline! < 0))
    return false;
  if (s.match) {
    const m = s.match;
    if (
      (m.classicRounds === undefined ? ![100, 200, 500].includes(m.target) : ![1, 2, 3].includes(m.classicRounds) || m.target !== 0 || m.round > m.classicRounds * s.players.length) ||
      !Number.isInteger(m.round) ||
      m.round < 1 ||
      !Array.isArray(m.totals) ||
      m.totals.length !== s.players.length ||
      m.totals.some((n) => !Number.isFinite(n)) ||
      !Array.isArray(m.rounds) ||
      m.rounds.length !== m.round - (s.phase === "playing" ? 1 : 0) ||
      m.rounds.some(
        (r) =>
          !r ||
          !Array.isArray(r.scores) ||
          r.scores.length !== s.players.length ||
          r.scores.some(
            (n) => !Number.isInteger(n) || Math.abs(n) > MAX_ROUND_SCORE,
          ) ||
          !Number.isInteger(r.winner) ||
          r.winner < 0 ||
          r.winner >= s.players.length ||
          r.scores.reduce((sum, n) => sum + n, 0) !== 0 ||
          r.scores.some((n, i) => (i === r.winner ? n < 0 : n > 0)),
      )
    )
      return false;
    if (s.phase === "over") {
      const expected = results(s),
        last = m.rounds.at(-1)!;
      if (
        last.winner !== expected.findIndex((p) => p.winner) ||
        last.scores.some((score, i) => score !== expected[i].score)
      )
        return false;
    }
    if (
      m.totals.some(
        (n, i) => n !== m.rounds.reduce((sum, r) => sum + r.scores[i], 0),
      )
    )
      return false;
  }
  if (s.match && s.phase === "playing" && matchWinner(s) !== null) return false;
  if (
    s.history !== undefined &&
    (!Array.isArray(s.history) ||
      s.history.length > 100 ||
      s.history.some((h) => {
        if (
          !h ||
          !Array.isArray(h.rack) ||
          !Array.isArray(h.table) || h.table.length > 106 ||
          h.table.some(
            (m) => !m || typeof m.id !== "string" || !Array.isArray(m.tiles) || !m.tiles.length,
          )
        )
          return true;
        const remaining=new Set(activeIds);
        for(const id of h.rack) if(!remaining.delete(id)) return true;
        for(const m of h.table)
          for(const id of m.tiles) if(!remaining.delete(id)) return true;
        return remaining.size!==0 || new Set(h.table.map(m=>m.id)).size!==h.table.length;
      }))
  )
    return false;
  const ids = [
    ...s.pool,
    ...s.players.flatMap((p) => p.rack),
    ...s.table.flatMap((m) => m.tiles),
  ];
  return (
    ids.length === 106 &&
    new Set(ids).size === 106 &&
    ids.every((id) => Number.isInteger(id) && id >= 0 && id < 106)
  );
}
export function loadGame(): {
  game: GameState | null;
  notice: string;
  unreadable?: boolean;
} {
  let raw: string | null;
  try {
    raw = localStorage.getItem(SAVE_KEY);
  } catch {
    // A read failure is not evidence of malformed data. Keep both saved copies
    // and invalidate queued work; an unseen existing save must not be replaced.
    expectedRaw = null;
    unreadable = true;
    generation++;
    return {
      game: null,
      notice:
        "Your save could not be read. Reload to try again. Your stored data has not been removed.",
      unreadable: true,
    };
  }
  try {
    unreadable = false;
    expectedRaw = raw;
    generation++;
    if (!raw) return { game: null, notice: "" };
    let s: unknown = JSON.parse(raw);
    let notice = "";
    // Earlier hint placement could damage only the Undo snapshots. Keep the
    // current conserved position when clearing that history makes it valid.
    if (
      !validSave(s) &&
      s &&
      typeof s === "object" &&
      "history" in s &&
      Array.isArray(s.history) &&
      s.history.length
    ) {
      const recovered = { ...s, history: [] };
      if (validSave(recovered)) {
        s = recovered;
        notice =
          "Recovered your game by clearing damaged Undo history. Your current tiles and turn are unchanged.";
      }
    }
    if (!validSave(s)) {
      localStorage.removeItem(SAVE_KEY);
      expectedRaw = null;
      return {
        game: null,
        notice: "An old or unreadable save was discarded. Start a fresh game.",
      };
    }
    return { game: s, notice };
  } catch {
    try {
      localStorage.removeItem(SAVE_KEY);
      expectedRaw = null;
    } catch {
      /* Storage may be disabled. */
    }
    return {
      game: null,
      notice: "Your save could not be read. You can still start a new game.",
    };
  }
}
export function parseSavedGame(raw: string | null): GameState | null {
  try {
    const value: unknown = JSON.parse(raw ?? "null");
    return validSave(value) ? value : null;
  } catch {
    return null;
  }
}
export function readRecoveryGame(): GameState | null {
  try {
    return parseSavedGame(localStorage.getItem(BACKUP_KEY));
  } catch {
    return null;
  }
}
export function persistGame(
  game: GameState | null,
  extras?: Record<string, string>,
  signal?: AbortSignal,
): Promise<WriteResult> {
  if (
    (game !== null && !validSave(game)) ||
    (extras &&
      Object.entries(extras).some(
        ([key, value]) =>
          !key.startsWith("runset.") ||
          key === SAVE_KEY ||
          key === BACKUP_KEY ||
          typeof value !== "string",
      ))
  )
    return Promise.resolve({ ok: false, reason: "invalid" });
  const raw = game === null ? null : JSON.stringify(game);
  return lockedWrite(() => {
    if (signal?.aborted) throw Error("Import cancelled");
    const previous = localStorage.getItem(SAVE_KEY);
    const before = extras
      ? new Map(
          [SAVE_KEY, BACKUP_KEY, ...Object.keys(extras)].map((key) => [
            key,
            localStorage.getItem(key),
          ]),
        )
      : null;
    try {
      if (raw !== null && previous !== raw) {
        if (parseSavedGame(previous)) {
          try {
            localStorage.setItem(BACKUP_KEY, previous!);
          } catch {
            /* Recovery must not prevent saving. */
          }
        }
        localStorage.setItem(SAVE_KEY, raw);
      }
      if (extras)
        for (const [key, value] of Object.entries(extras))
          localStorage.setItem(key, value);
    } catch (error) {
      if (before)
        for (const [key, value] of [...before].reverse()) {
          try {
            if (value === null) localStorage.removeItem(key);
            else localStorage.setItem(key, value);
          } catch {
            /* Surface failure; never reload after an incomplete import. */
          }
        }
      throw error;
    }
  });
}
export async function saveGame(game: GameState): Promise<boolean> {
  return (await persistGame(game)).ok;
}
/** Delete under the same lock as autosave; invalidate queued work from this game. */
export async function deleteGame(): Promise<boolean> {
  const result = await lockedWrite(() => {
    const backup = localStorage.getItem(BACKUP_KEY);
    try {
      localStorage.removeItem(BACKUP_KEY);
      localStorage.removeItem(SAVE_KEY);
    } catch (error) {
      if (backup !== null) {
        try {
          localStorage.setItem(BACKUP_KEY, backup);
        } catch {
          /* Keep the original game available if deletion fails. */
        }
      }
      throw error;
    }
    if (localStorage.getItem(SAVE_KEY) !== null) throw Error("Deletion failed");
    generation++;
  });
  return result.ok;
}
