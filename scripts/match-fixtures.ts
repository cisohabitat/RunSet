import { crowdedBorrow } from "./endgame-fixtures";
import { type GameState } from "../src/engine/game";

/** Rare, literal fresh-deal openings, not edited racks or completed imports.
 * Every other seat needs at least the recorded rack value after ANY legal
 * rack-only first opening. Tests independently enumerate those lower bounds.
 * This makes a 200-point two-game lifecycle stable across time-bounded bots;
 * it is not a representative-duration or bot-strength sample. */
export const provedMatchDeals = [
  {seed:107854,opening:[[3,105,5],[48,49,37],[83,84,98,86,100],[20,8,9]],minimums:[52,81,52]},
  {seed:386592,opening:[[16,29,105],[69,70,58,72,60],[31,57,96],[97,104,86]],minimums:[90,76,98]},
] as const;
export function provedMatchOpening(s:GameState) {
  const proof=provedMatchDeals.find(p=>p.seed===s.seed);
  if(!proof || s.match?.round!==2 || s.players[s.current].melded) throw Error("Unexpected fresh match opening position");
  const rack=s.players[s.current].rack;
  if(rack.length!==14 || proof.opening.flat().some(id=>!rack.includes(id)))throw Error("Seeded fresh rack differs from the literal opening witness");
  const used=new Set(s.table.map(m=>m.id));
  return [...s.table,...proof.opening.map((tiles,i)=>{
    let id=`literal-opening-${i}`;while(used.has(id))id+="-";used.add(id);return{id,tiles:[...tiles]};
  })];
}

export function fourPlayerMatch(seed = 81001): GameState {
  const s = crowdedBorrow();
  s.seed = seed;
  const rest = [...s.players[1].rack];
  s.players = [
    { ...s.players[0], name: "constructor", bot: null },
    { name: "Pass", bot: "easy", rack: rest.splice(0, 2), melded: true },
    { name: "电脑一", bot: "easy", rack: rest.splice(0, 3), melded: true },
    { name: "red 7", bot: "easy", rack: rest, melded: true },
  ];
  s.match = { target: 200, round: 1, totals: [0, 0, 0, 0], rounds: [] };
  s.coach = false;
  return s;
}

/** Score arithmetic kept independent of engine results/rackTotal for the audit. */
export function expectedRound(s: GameState) {
  const remaining = s.players.map((p) =>
    p.rack.reduce((sum, id) => sum + (id >= 104 ? 30 : (id % 13) + 1), 0),
  );
  const winner = remaining.indexOf(Math.min(...remaining));
  const minimum = s.rules === "classic-2025" || s.phase === "playing" ? remaining[winner] : 0;
  return {
    winner,
    scores: remaining.map((points, i) =>
      i === winner
        ? remaining.reduce((sum, n, j) => sum + (j === i ? 0 : n - minimum), 0)
        : minimum - points,
    ),
  };
}
