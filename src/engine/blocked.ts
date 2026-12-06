import { candidates } from "./solver";
import { inspectMeld, type Meld } from "./meld";
import { turnCheck, unresolvedJokers, type GameState } from "./game";

const mask = (ids: number[]) => ids.reduce((bits, id) => bits | (1n << BigInt(id)), 0n);
/** Exhaustive existence check, isolated in a cancellable Worker. A watchdog
 * failure is UNKNOWN, never evidence of a blocked game. No hidden hand or plan
 * is returned to the player or to an ordinary hint/bot planner. */
export function hasLegalPlay(game: GameState, seat: number, witness?: (table: Meld[]) => void, deadline = Infinity): boolean {
  const checkTime = () => { if(performance.now() >= deadline) throw new Error("Blocked-game search incomplete"); };
  checkTime();
  const rack = game.players[seat].rack;
  const s: GameState = { ...game, current: seat, turnStart: { table: game.table, rack } };
  const accepted = (table: Meld[]) => {
    const check = turnCheck({ ...s, table });
    const valid = check.valid && check.played.length > 0;
    if (valid) witness?.(table);
    return valid;
  };
  const fresh = (melds: number[][]) => {
    const used = new Set(game.table.map(m => m.id));
    return melds.map((tiles,i) => { let id=`proof-rack-${i}`; while(used.has(id))id+="-";used.add(id);return {id,tiles}; });
  };
  const own = candidates(rack,undefined,deadline);checkTime();
  if (!s.players[seat].melded) {
    const options = own.map(ids => ({ ids, bits: mask(ids), points: inspectMeld(ids).points }));
    const failed = new Set<string>();
    const opening = (at: number, used: bigint, points: number, chosen: number[][]): boolean => {
      checkTime();
      if (points >= 30) return accepted([...game.table, ...fresh(chosen)]);
      const key = `${at}/${used}/${points}`;
      if (failed.has(key)) return false;
      for (let i = at; i < options.length; i++) {
        const m = options[i];
        if (!(used & m.bits) && opening(i + 1, used | m.bits, points + m.points, [...chosen,m.ids])) return true;
      }
      failed.add(key); return false;
    };
    return opening(0, 0n, 0, []);
  }
  if (own.length && accepted([...game.table,...fresh([own[0]])])) return true;
  // Fast positive witnesses. Failure here does not establish inability.
  for (const tile of rack) for (const old of game.table) {
    checkTime();
    const table = game.table.map(m => m === old ? { ...m, tiles: [...m.tiles, tile] } : m);
    if (accepted(table)) return true;
  }
  const publicIds = game.table.flatMap(m => m.tiles);
  const mandatory = mask(publicIds), available = mandatory | mask(rack);
  const all = candidates([...publicIds, ...rack],undefined,deadline);checkTime();
  const options = all.filter(ids =>
    !unresolvedJokers({...s,table:[{id:"proof",tiles:ids}]}).some(id => ids.includes(id))
  ).map(ids => ({ ids, bits: mask(ids) }));
  const original = new Set(game.table.map(m => mask(m.tiles).toString()));
  options.sort((a,b) => Number(original.has(b.bits.toString())) - Number(original.has(a.bits.toString())));
  const byTile = new Map(publicIds.map(id => [id, options.filter(m => m.ids.includes(id))]));
  const failed = new Set<string>();
  const search = (required: bigint, left: bigint, chosen: number[][]): boolean => {
    checkTime();
    if (!required) {
      const table = chosen.map((tiles, i) => ({ id: `proof-${i}`, tiles }));
      if (accepted(table)) return true;
      // Optional rack-only melds may supply the required rack play.
      for (const extra of options) if (!(extra.bits & ~left))
        if (accepted([...table, { id: "proof-extra", tiles: extra.ids }])) return true;
      return false;
    }
    // Per-meld joker restrictions were filtered above, so future feasibility
    // depends only on the remaining mandatory and optional physical IDs.
    const key = `${required}/${left}`;
    if (failed.has(key)) return false;
    let choices: typeof options | undefined;
    for (const id of publicIds) if (required & (1n << BigInt(id))) {
      const fits = byTile.get(id)!.filter(m => !(m.bits & ~left));
      if (!fits.length) { failed.add(key); return false; }
      if (!choices || fits.length < choices.length) choices = fits;
    }
    for (const m of choices!) if (search(required & ~m.bits, left & ~m.bits, [...chosen, m.ids])) return true;
    failed.add(key); return false;
  };
  // Every legal turn uses a rack tile. Anchor the search on such a meld rather
  // than exploring all unchanged public partitions before trying an actual play.
  const rackMask = mask(rack);
  for (const seed of options) if (seed.bits & rackMask)
    if (search(mandatory & ~seed.bits,available & ~seed.bits,[seed.ids])) return true;
  return false;
}
export function isBlocked(game: GameState, deadline = Infinity): boolean {
  const unknown:number[]=[];
  // Give every seat a chance to supply an inexpensive positive witness before
  // spending the rest of the review on a difficult inability proof.
  for(let seat=0;seat<game.players.length;seat++) {
    try { if(hasLegalPlay(game,seat,undefined,Math.min(deadline,performance.now()+100))) return false; }
    catch { unknown.push(seat); }
  }
  for(const seat of unknown) if(hasLegalPlay(game,seat,undefined,deadline)) return false;
  return true;
}
/** Independent audit/test assistance only. Production adjudication returns a boolean. */
export function legalWitness(game: GameState): Meld[] | null {
  let found: Meld[] | null = null;
  hasLegalPlay(game,game.current,table => {found=table;});
  return found;
}
