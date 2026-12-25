import { type GameState, reducer, turnCheck } from "./game";
import { inspectMeld, type Meld } from "./meld";
import { rackPlan, repartition } from "./solver";
import { tiles } from "./tiles";
// Leave headroom for validation, allocation and worker/runtime overhead.
export const BOT_WORK_BUDGET_MS = 240;
function legalPlan(s: GameState, table: Meld[]): boolean {
  const ids = table.flatMap((m) => m.tiles);
  const available = new Set([
    ...s.table.flatMap((m) => m.tiles),
    ...s.players[s.current].rack,
  ]);
  if (
    new Set(ids).size !== ids.length ||
    new Set(table.map((m) => m.id)).size !== table.length ||
    ids.some((id) => !available.has(id))
  )
    return false;
  return turnCheck({
    ...s,
    table,
    players: s.players.map((p, i) =>
      i === s.current
        ? { ...p, rack: p.rack.filter((id) => !ids.includes(id)) }
        : p,
    ),
  }).valid;
}
/** Extend without splitting; every intermediate proposal must pass the turn validator. */
function extendGreedily(s: GameState, input: Meld[], deadline: number): Meld[] {
  let table = input;
  let left = s.players[s.current].rack.filter(
    (id) => !table.some((m) => m.tiles.includes(id)),
  );
  let changed = true;
  while (changed && performance.now() < deadline) {
    changed = false;
    for (const id of left) {
      if (performance.now() >= deadline) break;
      for (let index = 0; index < table.length; index++) {
        if (performance.now() >= deadline) break;
        if (!inspectMeld([...table[index].tiles, id]).valid) continue;
        const candidate = table.map((m, i) =>
          i === index ? { ...m, tiles: [...m.tiles, id] } : m,
        );
        if (!legalPlan(s, candidate)) continue;
        table = candidate;
        left = left.filter((x) => x !== id);
        changed = true;
        break;
      }
      if (changed) break;
    }
  }
  return table;
}
/** Try alternate first extensions, retaining the legal greedy baseline on timeout. */
// Only break ties after full validation. A larger legal play always wins.
export function extensionPreference(name:string,rack:number[],base:Meld[],proposal:Meld[]){
  const used=new Set(proposal.flatMap(m=>m.tiles));
  const played=rack.filter(id=>used.has(id));
  const changed=proposal.filter((m,i)=>m.tiles.length!==base[i]?.tiles.length).length;
  if((name==="Juniper" || name==="电脑阿明")) return -played.filter(id=>tiles[id].joker).length*106-changed;
  if((name==="Atlas" || name==="电脑小兰")) return played.reduce((sum,id)=>sum+(tiles[id].joker?30:tiles[id].num),0);
  if((name==="Cleo" || name==="电脑老陈")) return changed;
  return 0;
}
function improveExtensions(
  s: GameState,
  base: Meld[],
  baseline: Meld[],
  deadline: number,
): Meld[] {
  const rack = s.players[s.current].rack;
  let best = baseline,
    bestCount = best.flatMap((m) => m.tiles).length;
  if (rack.every((id) => best.some((m) => m.tiles.includes(id)))) return best;
  const left = rack.filter((id) => !base.some((m) => m.tiles.includes(id)));
  const searchDeadline = Math.min(deadline, performance.now() + 20);
  for (const id of left)
    for (let index = 0; index < base.length; index++) {
      if (performance.now() >= searchDeadline) return best;
      if (!inspectMeld([...base[index].tiles, id]).valid) continue;
      const first = base.map((m, i) =>
        i === index ? { ...m, tiles: [...m.tiles, id] } : m,
      );
      if (!legalPlan(s, first)) continue;
      const candidate = extendGreedily(
        s,
        first,
        Math.min(searchDeadline, performance.now() + 3),
      );
      const count = candidate.flatMap((m) => m.tiles).length;
      const name=s.players[s.current].name;
      if (count > bestCount || (count===bestCount &&
        extensionPreference(name,rack,base,candidate)>extensionPreference(name,rack,base,best))) {
        best = candidate;
        bestCount = count;
      }
      if (rack.every((tile) => best.some((m) => m.tiles.includes(tile))))
        return best;
    }
  return best;
}
/** Try two public donors before broad partitioning. Both residual melds
 * must survive. In particular a replaceable joker can join a fresh pair. */
function bridgeRepair(s:GameState,base:Meld[],deadline:number):Meld[]{
  const stop=Math.min(deadline,performance.now()+7);
  const actor=s.players[s.current];
  const used=new Set(base.flatMap(m=>m.tiles));
  const left=actor.rack.filter(id=>!used.has(id));
  if(!left.length || performance.now()>=stop) return base;
  const donors:{index:number;id:number;rest:number[];cost?:number}[]=[];
  let best=base, count=0;
  let key="bridge-"+s.turn;
  while(base.some(m=>m.id===key)) key+="-";
  for(const [index,m] of base.entries()){
    for(const id of m.tiles){
      if(performance.now()>=stop) return best;
      const rest=m.tiles.filter(t=>t!==id);
      if(inspectMeld(rest).valid) donors.push({index,id,rest});
      if(!tiles[id].joker) continue;
      for(const cost of left){
        if(performance.now()>=stop) return best;
        if(!tiles[cost].joker && inspectMeld([...rest,cost]).valid)
          donors.unshift({index,id,rest:[...rest,cost],cost});
      }
    }
  }
  // Rotate the first public donor on later empty-pool orbits.
  if(!s.pool.length && donors.length>1){
    const offset=Math.floor(s.turn/s.players.length)%donors.length;
    donors.push(...donors.splice(0,offset));
  }
  const consider=(group:number[],a:typeof donors[number],b?:typeof donors[number])=>{
    const gain=group.filter(id=>!used.has(id)).length+Number(a.cost!==undefined)+Number(b?.cost!==undefined);
    if(gain<count || !inspectMeld(group).valid) return;
    const table=base.map((m,i)=>i===a.index?{...m,tiles:a.rest}:i===b?.index?{...m,tiles:b.rest}:m);
    table.push({id:key,tiles:group});
    if(!legalPlan(s,table)) return;
    if(gain>count || extensionPreference(actor.name,actor.rack,base,table)>extensionPreference(actor.name,actor.rack,base,best)){
      best=table; count=gain;
    }
  };
  for(const [i,a] of donors.entries()){
    for(const [j,id] of left.entries()){
      if(a.cost===id) continue;
      if(a.cost!==undefined) for(const other of left.slice(j+1)){
        if(performance.now()>=stop) return best;
        if(other!==a.cost) consider([a.id,id,other],a);
        if(count===left.length) return best;
      }
      for(let k=i+1;k<donors.length;k++){
        if(performance.now()>=stop) return best;
        const b=donors[k];
        if(a.index===b.index || b.cost===id || (b.cost!==undefined && b.cost===a.cost)) continue;
        consider([a.id,b.id,id],a,b);
        if(count===left.length) return best;
      }
    }
  }
  return best;
}

/** Look for small rack repairs before repartitioning an entire board.
 * Unrelated public melds and already-played rack tiles remain intact. Timeout
 * retains the best validated plan; every candidate uses the full turn validator.
 */
function localRepair(s: GameState, baseline: Meld[], deadline: number): Meld[] {
  const rack = s.players[s.current].rack;
  const remaining = (table: Meld[]) =>
    rack.filter((id) => !table.some((m) => m.tiles.includes(id)));
  if (remaining(baseline).length > 8) return bridgeRepair(s,baseline,deadline);
  let best = baseline;
  const localDeadline = Math.min(deadline, performance.now() + 35);
  const sources = baseline
    .map((source, index) => ({ source, index }))
    .sort((a, b) => a.source.tiles.length - b.source.tiles.length);
  const join = (source: Meld, index: number, local: Meld[]) => {
    const used = new Set(baseline.filter((m) => m !== source).map((m) => m.id));
    const replacement = local.map((m, i) => {
      let id = `finish-${s.turn}-${index}-${i}`;
      while (used.has(id)) id += "-";
      used.add(id);
      return { id, tiles: m.tiles };
    });
    return baseline.flatMap((m) => (m === source ? replacement : [m]));
  };
  const consider = (proposal: Meld[]) => {
    if (
      remaining(proposal).length < remaining(best).length &&
      legalPlan(s, proposal)
    )
      best = proposal;
    return !remaining(best).length;
  };
  // Cheap literal transfers precede timed candidate enumeration. This keeps a
  // cold generic search from spending its entire slice before testing a simple
  // four-tile-group repair. Joker changes still need the complete validator.
  const transferDeadline = Math.min(localDeadline, performance.now() + 10);
  const left = remaining(baseline);
  transfers: for (const { source, index } of sources) {
    for (const borrowed of source.tiles) {
      if (performance.now() >= transferDeadline) break transfers;
      const rest = source.tiles.filter((id) => id !== borrowed);
      if (!inspectMeld(rest).valid) continue;
      for (let i = 0; i < left.length; i++)
        for (let j = i + 1; j < left.length; j++) {
          if (performance.now() >= transferDeadline) break transfers;
          const meld = [borrowed, left[i], left[j]];
          if (!inspectMeld(meld).valid) continue;
          if (
            consider(
              join(source, index, [
                { id: "rest", tiles: rest },
                { id: "transfer", tiles: meld },
              ]),
            )
          )
            return best;
        }
    }
  }
  // Search both routes from the same baseline. A partial transfer must
  // never hide the two-tile finish available from another source.
  const bridge=bridgeRepair(s,baseline,deadline);
  if(remaining(bridge).length<remaining(best).length) best=bridge;
  if(!remaining(best).length) return best;
  for (const { source, index } of sources) {
    if (performance.now() >= localDeadline) break;
    const left = remaining(baseline);
    const related = source.tiles.some(
      (id) =>
        tiles[id].joker ||
        left.some(
          (r) =>
            tiles[r].joker ||
            (tiles[r].color === tiles[id].color &&
              Math.abs(tiles[r].num - tiles[id].num) <= 2),
        ) ||
        left.some(
          (r) =>
            tiles[r].num === tiles[id].num &&
            left.some(
              (other) =>
                other !== r &&
                tiles[other].num === tiles[r].num &&
                tiles[other].color !== tiles[r].color,
            ),
        ),
    );
    if (!related) continue;
    const local = repartition(
      [source],
      left,
      Math.max(0, Math.min(6, localDeadline - performance.now())),
      (candidate) => {
        const table = join(source, index, candidate);
        return legalPlan(s, table);
      },
    );
    if (local) {
      if (consider(join(source, index, local))) return best;
    }
  }
  return best;
}
export function planBot(s: GameState, budget = 380): Meld[] {
  const started = performance.now(),
    requested = Number.isFinite(budget) ? Math.max(0, budget) : 380,
    deadline = started + Math.min(BOT_WORK_BUDGET_MS, requested),
    p = s.players[s.current],
    initial = rackPlan(
      p.rack,
      !p.melded,
      Math.min(90, requested / 4, Math.max(0, deadline - performance.now())),
      p.bot === "normal" || p.bot === "hard",
    );
  if (!p.melded && initial.points < 30) return s.table;
  let melds = initial.melds;
  if (
    p.bot === "easy" &&
    p.melded &&
    melds.length > 1 &&
    (s.seed + s.turn) % 3 === 0
  )
    melds = melds.slice(0, 1);
  let table = [
    ...structuredClone(s.table),
    ...melds.map((tiles, i) => ({ id: `bot-${s.turn}-${i}`, tiles })),
  ];
  // With no draw available, a limited chooser must not endlessly pass while
  // a legal table play remains. The fallback shares the original work deadline.
  const emptyPoolFallback = p.melded && !s.pool.length && !table.some(m => m.tiles.some(id => p.rack.includes(id)));
  if (p.melded && (p.bot !== "easy" || emptyPoolFallback)) {
    const base = table;
    table = extendGreedily(s, base, deadline);
    table = improveExtensions(s, base, table, deadline);
  }
  if (!legalPlan(s, table)) table = structuredClone(s.table);
  // No partition can improve on a valid rack-empty finish.
  if (p.rack.every((id) => table.some((m) => m.tiles.includes(id))))
    return table;
  if (p.melded && (p.bot === "hard" || emptyPoolFallback)) {
    table = localRepair(s, table, deadline);
    if (p.rack.every((id) => table.some((m) => m.tiles.includes(id))))
      return table;
    const hard = repartition(
      s.table,
      p.rack,
      Math.max(0, deadline - performance.now()),
      (candidate) => legalPlan(s, candidate),
    );
    if (
      hard &&
      (hard.flatMap((m) => m.tiles).length > table.flatMap((m) => m.tiles).length ||
        ((p.name==="Cleo" || p.name==="电脑老陈") && hard.length>table.length &&
          hard.flatMap(m=>m.tiles).length===table.flatMap(m=>m.tiles).length))
    ) {
      table = hard;
    }
  }
  return table;
}
export const botTurn = (s: GameState, budget?: number) =>
  reducer(s, { type: "botTurn", table: planBot(s, budget) });
