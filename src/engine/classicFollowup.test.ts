import { it, expect } from "vitest";
import { fixture, blockedFixture, conserved } from "./test-helpers";
import { hasLegalPlay, isBlocked } from "./blocked";
import { reducer, reviewingBlocked, turnCheck, newGame, matchWinner, matchLeaders } from "./game";
import { validSave } from "../lib/storage";
import { settingsForGame } from "../lib/gameSettings";
import { translator } from "../i18n/translate";
import messages from "../i18n/zh-CN";

it("does not infer a blocked game from passes while a 30-point opening exists", () => {
  let s=fixture([9,35,61,0]);s.players[1-s.current].rack.push(...s.pool.splice(0));
  const original=JSON.stringify(s);expect(hasLegalPlay(s,s.current)).toBe(true);expect(JSON.stringify(s)).toBe(original);
  for(let i=0;i<s.players.length;i++)s=reducer(s,{type:"draw"});
  expect(reviewingBlocked(s)).toBe(true);expect(s.phase).toBe("playing");expect(isBlocked(s)).toBe(false);
  const next=reducer(s,{type:"blockedReview",seed:s.seed,turn:s.turn,blocked:isBlocked(s),at:1000});
  expect(next.phase).toBe("playing");expect(next.passes).toBe(0);expect(next.notice).toContain("Legal play remains");conserved(next);expect(validSave(next)).toBe(true);
});
it("finishes only after exhaustive inability proof and records the distinction", () => {
  let s=blockedFixture();expect(isBlocked(s)).toBe(true);
  for(let i=0;i<2;i++)s=reducer(s,{type:"draw"});
  const next=reducer(s,{type:"blockedReview",seed:s.seed,turn:s.turn,blocked:isBlocked(s)});
  expect(next.phase).toBe("over");expect(next.blockedVerified).toBe(true);expect(validSave(next)).toBe(true);conserved(next);
});
it("an exhausted search deadline is unknown, not a false no-play proof", () => {
  expect(()=>hasLegalPlay(blockedFixture(),0,undefined,0)).toThrow("incomplete");
  expect(()=>isBlocked(blockedFixture(),0)).toThrow("incomplete");
});
it("a failed blocked check continues without claiming a winner; stale results do nothing", () => {
  let s=blockedFixture();s.turnSeconds=60;s.deadline=60000;
  for(let i=0;i<2;i++)s=reducer(s,{type:"draw",at:1000});
  const dirty=structuredClone(s);
  [dirty.table[0].tiles[0],dirty.players[dirty.current].rack[0]]=[dirty.players[dirty.current].rack[0],dirty.table[0].tiles[0]];
  expect(validSave(dirty)).toBe(false);
  for(const type of ["tick","draw","endTurn","resetTurn"] as const)
    expect(reducer(s,type==="tick"?{type,now:1e9}:{type,at:1e9})).toBe(s);
  expect(reducer(s,{type:"blockedReview",seed:s.seed,turn:s.turn-1,blocked:true})).toBe(s);
  const next=reducer(s,{type:"blockedReview",seed:s.seed,turn:s.turn,blocked:null,at:90000});
  expect(next.phase).toBe("playing");expect(next.passes).toBe(0);expect(next.deadline).toBe(150000);expect(next.blockedVerified).toBeUndefined();
});
it("exact existence distinguishes a legal split from an unrepairable public borrow", () => {
  const s=fixture([3],[{id:"run",tiles:[0,1,2,16,4,5]}],true);
  // Swap the alternate physical red 4 for two legitimate 1–4 / 4–6 runs.
  expect(hasLegalPlay(s,s.current)).toBe(true);conserved(s);
  // Black 1 could join the two public ones, but both leftover two-tile runs
  // would be stranded. A rack-containing candidate alone is not a legal turn.
  const blocked=fixture([78],[{id:"red",tiles:[0,1,2]},{id:"blue",tiles:[26,27,28]}],true);
  const before=JSON.stringify(blocked);
  expect(hasLegalPlay(blocked,blocked.current)).toBe(false);
  expect(JSON.stringify(blocked)).toBe(before);conserved(blocked);
});
it("opening existence combines disjoint small melds and refuses sub-30 racks", () => {
  expect(hasLegalPlay(fixture([7,33,59,1,27,53]),0)).toBe(true);
  const s=fixture([0,26,52]);expect(hasLegalPlay(s,s.current)).toBe(false);
});
it("rejects merely appending a retrieved joker to another intact old set, irrespective of meld IDs", () => {
  let s=fixture([4,0],[{id:"source",tiles:[3,104,5]},{id:"old",tiles:[35,36,37]}],true);
  s=reducer(s,{type:"move",ids:[4],target:"source"});s=reducer(s,{type:"move",ids:[104],target:"old"});
  expect(turnCheck(s).valid).toBe(false);expect(turnCheck(s).reason).toContain("new group or run");
  s.table[1].id="renamed";expect(turnCheck(s).valid).toBe(false);conserved(s);
});
it("allows a new set made from public tiles and a retrieved joker", () => {
  let s=fixture([4,0],[{id:"source",tiles:[3,104,5]},{id:"old",tiles:[30,31,32,33,34]}],true);
  s=reducer(s,{type:"move",ids:[4],target:"source"});s=reducer(s,{type:"move",ids:[30,31,104],target:"new"});
  expect(turnCheck(s).valid).toBe(true);conserved(s);
});
it("keeps legal timed plays, marks the opening and draws exactly one tile", () => {
  const start=fixture([9,35,61,0]);start.turnSeconds=60;start.deadline=60000;
  const draft=reducer(start,{type:"move",ids:[9,35,61],target:"new",at:1});
  const next=reducer(draft,{type:"tick",now:60000});
  expect(next.table).toEqual(draft.table);expect(next.players[start.current].rack).toEqual([0,start.pool[0]]);
  expect(next.players[start.current].melded).toBe(true);expect(next.lastPlaced).toEqual([9,35,61]);expect(next.history).toEqual([]);
  expect(reducer(next,{type:"tick",now:60000})).toEqual(next);expect(validSave(next)).toBe(true);conserved(next);
});
it("a legally empty rack wins at the boundary without drawing, including late input", () => {
  const start=fixture([9,35,61]);start.turnSeconds=60;start.deadline=60000;
  const draft=reducer(start,{type:"move",ids:[9,35,61],target:"new",at:1});
  for(const type of ["tick","resetTurn","endTurn"] as const){
    const next=reducer(draft,type==="tick"?{type,now:60000}:{type,at:60000});
    expect(next.phase).toBe("over");expect(next.pool).toEqual(start.pool);expect(next.players[start.current].rack).toEqual([]);expect(validSave(next)).toBe(true);conserved(next);
    expect(next.history).toEqual([]);
  }
});
it("keeps valid plays at empty-pool timeout without counting a pass", () => {
  const start=fixture([9,35,61,0]);start.players[1-start.current].rack.push(...start.pool.splice(0));start.turnSeconds=60;start.deadline=60000;
  const draft=reducer(start,{type:"move",ids:[9,35,61],target:"new",at:1});const next=reducer(draft,{type:"tick",now:60000});
  expect(next.table).toEqual(draft.table);expect(next.passes).toBe(0);expect(next.players[start.current].rack).toEqual([0]);conserved(next);
});
it("deals, saves and replays a Classic series with a fixed games-per-round count", () => {
  const s=newGame("You",2,"easy",42,{classicRounds:2});
  expect(s.match).toMatchObject({target:0,classicRounds:2,round:1,rounds:[]});expect(validSave(s)).toBe(true);expect(settingsForGame(s).classicRounds).toBe(2);
  for(const invalid of [{...s.match,classicRounds:4},{...s.match,target:100}])expect(validSave({...s,match:invalid})).toBe(false);
});
it("ranks Classic series by games won before points and supports shared ties", () => {
  const s=newGame("You",2,"easy",42,{classicRounds:1});
  s.match!.rounds=[{winner:0,scores:[1,-1,0]},{winner:0,scores:[1,-1,0]},{winner:1,scores:[-100,100,0]}];s.match!.totals=[-98,98,0];
  expect(matchWinner(s)).toBe(0);
  s.match!.rounds[1].winner=2;expect(matchWinner(s)).toBe(1);
  s.match!.totals=[5,5,-10];expect(matchLeaders(s)).toEqual([0,1]);
  s.match!.rounds.pop();expect(matchWinner(s)).toBeNull();
});
it("persists a real first-game win, continues the series, and refuses a deal after its last game", () => {
  let s=fixture([9,35,61]);s.match={target:0,classicRounds:1,round:1,totals:[0,0],rounds:[]};
  s=reducer(reducer(s,{type:"move",ids:[9,35,61],target:"new"}),{type:"endTurn"});
  expect(validSave(s)).toBe(true);expect(matchWinner(s)).toBeNull();
  const next=reducer(s,{type:"nextRound"});expect(validSave(next)).toBe(true);expect(next.match?.round).toBe(2);expect(next.match?.rounds).toEqual(s.match?.rounds);expect(next.log).toEqual(["Classic series"]);conserved(next);
  const finish=fixture([9,35,61]);finish.match=structuredClone(next.match);
  s=reducer(reducer(finish,{type:"move",ids:[9,35,61],target:"new"}),{type:"endTurn"});
  expect(validSave(s)).toBe(true);expect(matchWinner(s)).not.toBeNull();expect(reducer(s,{type:"nextRound"})).toBe(s);
});
it("translates the new adjudication, joker, timeout and Classic series explanations", () => {
  const t=translator(messages);
  for(const s of ["Legal play remains. The game continues.","The blocked-game check could not finish. Play continues; no winner was declared.","Reuse a retrieved joker in a new group or run this turn.","On expiry: valid plays stay; draw one if available. An empty rack wins.","Classic series: 4 games. Most game wins takes the series; points break a tie. Equal wins and points share victory.","Games won: 2","Deal game 3 →"])
    expect(t(s)).not.toMatch(/[a-z]/i);
});

it("returns unused draft tiles when a bot replaces a partial turn", () => {
  const start = fixture([0, 9, 35, 61]);
  const draft = reducer(start, { type: "move", ids: [0], target: "new" });
  const next = reducer(draft, { type: "botTurn", table: [{ id: "tens", tiles: [9, 35, 61] }] });
  expect(next.phase).toBe("playing");
  expect(next.players[start.current].rack).toEqual([0]);
  conserved(next);
  expect(validSave(next)).toBe(true);
});

it("reports an empty pool accurately on invalid expiry in both languages", () => {
  const start = blockedFixture();
  start.turnSeconds = 60;
  start.deadline = 60000;
  const draft = reducer(start, { type: "move", ids: [4], target: "new" });
  const next = reducer(draft, { type: "tick", now: 60000 });
  expect(next.notice).toContain("Pool empty. No tiles drawn.");
  expect(translator(messages)(next.notice)).toContain("牌池已空，没有摸牌。");
  expect(next.players[start.current].rack).toEqual([4]);
  expect(next.passes).toBe(1);
  conserved(next);
});

it("rejects a blocked completion with a draft or undo history", () => {
  let s = blockedFixture();
  for (let i = 0; i < 2; i++) s = reducer(s, { type: "draw" });
  const done = reducer(s, { type: "blockedReview", seed: s.seed, turn: s.turn, blocked: isBlocked(s) });
  expect(validSave(done)).toBe(true);
  expect(validSave({ ...done, history: [done.turnStart] })).toBe(false);
  done.table[0].tiles.push(done.players[done.current].rack.pop()!);
  conserved(done);
  expect(validSave(done)).toBe(false);
});
