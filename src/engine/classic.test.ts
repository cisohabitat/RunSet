import { expect, it } from "vitest";
import { fixture, conserved } from "./test-helpers";
import { reducer, results, turnCheck, expiryPenalty } from "./game";
import { inspectMeld } from "./meld";
import { planHint } from "./coaching";
import { planBot } from "./bot";
import { validSave } from "../lib/storage";
import { translator } from "../i18n/translate";
import messages from "../i18n/zh-CN";

it("accepts red 9 plus two jokers as a 30-point opening in every physical order", () => {
  for (const ids of [[8,104,105],[104,8,105],[105,104,8]]) {
    const start = fixture([8,104,105,0]);
    const draft = reducer(start,{type:"move",ids,target:"new"});
    expect(inspectMeld(ids)).toMatchObject({kind:"run",points:30});
    expect(turnCheck(draft)).toMatchObject({valid:true,points:30});
    const next = reducer(draft,{type:"endTurn"});
    expect(next.players[start.current].rack).toEqual([0]);
    expect(next.players[start.current].melded).toBe(true);
    conserved(next);expect(validSave(next)).toBe(true);
  }
});

it("uses the same legal two-joker opening in hints and all bot strategies", () => {
  for (const bot of [null,"easy","normal","hard"] as const) {
    const start=fixture([8,104,105,0]);start.players[start.current].bot=bot;
    const table=bot ? planBot(start) : planHint(start).table;
    expect(table).not.toBeNull();
    const next=reducer(start,{type:bot?"botTurn":"applyPlan",table:table!});
    expect(bot ? next.players[start.current].melded : turnCheck(next).valid).toBe(true);
    conserved(next);
  }
});

it("extends a two-joker group without requiring a second imaginary replacement", () => {
  const start=fixture([34,0],[{id:"wild",tiles:[8,104,105]},{id:"anchor",tiles:[38,64,90]}],true);
  const draft=reducer(start,{type:"move",ids:[34],target:"wild"});
  expect(inspectMeld(draft.table[0].tiles)).toMatchObject({kind:"group",points:36});
  expect(turnCheck(draft).valid).toBe(true);
  const next=reducer(draft,{type:"endTurn"});
  expect(next.players[start.current].rack).toEqual([0]);conserved(next);
});

it("frees a three-tile-group joker with either missing colour, not only its display colour", () => {
  for (const replacement of [58,84]) {
    let draft=fixture([replacement,35,61,0],[{id:"wild",tiles:[6,32,104]},{id:"anchor",tiles:[38,64,90]}],true);
    const actor=draft.current;
    draft=reducer(draft,{type:"move",ids:[replacement],target:"wild"});
    draft=reducer(draft,{type:"move",ids:[104,35,61],target:"new"});
    expect(turnCheck(draft).valid).toBe(true);
    const next=reducer(draft,{type:"endTurn"});
    expect(next.players[actor].rack).toEqual([0]);conserved(next);
  }
});

it("allows a replacement from the public table and reuses the joker with a rack tile", () => {
  let s=fixture([82,35,61,0],[{id:"wild",tiles:[3,104,5]},{id:"fives",tiles:[4,30,56]}],true);
  const actor=s.current;
  s=reducer(s,{type:"move",ids:[82],target:"fives"});
  s=reducer(s,{type:"move",ids:[4],target:"wild"});
  s=reducer(s,{type:"move",ids:[104,35,61],target:"new"});
  expect(turnCheck(s).valid).toBe(true);
  const next=reducer(s,{type:"endTurn"});
  expect(next.players[actor].rack).toEqual([0]);conserved(next);expect(validSave(next)).toBe(true);
});

it("frees a joker by splitting a run without the previously represented rack tile", () => {
  let s=fixture([6,35,61,12],[{id:"run",tiles:[0,1,2,104,4,5]}],true);
  const actor=s.current;
  s=reducer(s,{type:"move",ids:[4,5,6],target:"new"});
  s=reducer(s,{type:"move",ids:[104,35,61],target:"new"});
  expect(turnCheck(s).valid).toBe(true);
  const next=reducer(s,{type:"endTurn"});expect(next.players[actor].rack).toEqual([12]);conserved(next);
});

it("still refuses rearrangement-only turns and incomplete joker sets", () => {
  const start=fixture([0],[{id:"run",tiles:[3,104,5]},{id:"tens",tiles:[9,35,61]}],true);
  const bad=reducer(start,{type:"move",ids:[104],target:"new"});
  expect(turnCheck(bad).valid).toBe(false);
  const rearranged=reducer(start,{type:"move",ids:[9,35,61],target:"new"});
  expect(turnCheck(rearranged)).toMatchObject({valid:true,played:[]});
  expect(reducer(rearranged,{type:"endTurn"}).current).toBe(start.current);
});

it("uses rack-value differences for a blocked game and preserves historical completed scores", () => {
  let s=fixture([4]);s.players[1-s.current].rack.push(...s.pool.splice(0));
  for(let i=0;i<2;i++)s=reducer(s,{type:"draw"});
  s.phase="over"; // Scoring-only completed-state fixture, not a no-move proof.
  const actual=results(s),low=5,other=actual.find(p=>!p.winner)!;
  expect(actual.find(p=>p.winner)!.score).toBe(other.total-low);
  expect(other.score).toBe(low-other.total);
  expect(actual.reduce((n,p)=>n+p.score,0)).toBe(0);expect(validSave(s)).toBe(true);
  const legacy=structuredClone(s);delete legacy.rules;
  expect(results(legacy).find(p=>p.winner)!.score).toBe(other.total);
  expect(validSave(legacy)).toBe(true);
  expect(validSave({...s,rules:"unknown"})).toBe(false);
});

it("does not rewrite historical match totals when continuing under Classic rules", () => {
  const table=Array.from({length:8},(_,i)=>({id:`r${i}`,tiles:Array.from({length:13},(_,n)=>i===0&&n===4?104:i===0&&n===11?105:i*13+n)}));
  let s=fixture([4],table,true);
  for(let i=0;i<2;i++)s=reducer(s,{type:"draw"});
  s.phase="over"; // Historical completed-match compatibility fixture.
  delete s.rules;
  const scores=results(s);s.match={target:500,round:1,totals:scores.map(p=>p.score),rounds:[{scores:scores.map(p=>p.score),winner:scores.findIndex(p=>p.winner)}]};
  expect(validSave(s)).toBe(true);
  const next=reducer(s,{type:"nextRound"});
  expect(next.rules).toBe("classic-2025");expect(next.match?.rounds).toEqual(s.match.rounds);
  expect(next.match?.totals).toEqual(s.match.totals);expect(validSave(next)).toBe(true);conserved(next);
});

it("penalizes an incomplete timed turn by at most three tiles and advances only once", () => {
  for(const available of [0,1,2,3,20]) {
    const start=fixture([9,35,61,0]);start.turnSeconds=60;start.deadline=60000;
    start.players[1-start.current].rack.push(...start.pool.splice(available));
    const draft=reducer(start,{type:"move",ids:[9,35],target:"new",at:1000});
    expect(expiryPenalty(draft)).toBe(true);
    const next=reducer(draft,{type:"tick",now:60000});
    expect(next.players[start.current].rack).toEqual([...start.turnStart.rack,...start.pool.slice(0,3)]);
    expect(next.table).toEqual(start.turnStart.table);expect(next.deadline).toBe(120000);
    expect(reducer(next,{type:"tick",now:60000})).toEqual(next);
    expect(next.passes).toBe(available===0?1:0);conserved(next);expect(validSave(next)).toBe(true);
  }
});

it("draws only one on expiry of an untouched or valid draft", () => {
  for(const played of [false,true]) {
    const start=fixture([9,35,61,0]);start.turnSeconds=60;start.deadline=60000;
    const s=played?reducer(start,{type:"move",ids:[9,35,61],target:"new",at:1000}):start;
    expect(expiryPenalty(s)).toBe(false);
    const next=reducer(s,{type:"tick",now:60000});expect(next.players[start.current].rack).toHaveLength(played?2:5);conserved(next);
  }
});

it("translates Classic joker help and difference calculations", () => {
  const t=translator(messages);
  for(const message of ["Reuse every table joker in a valid group or run this turn.","Complete the joker’s group or run, or use Reset to restore this turn.","Rack value 12 minus lowest value 5: 7 points deducted."])
    expect(t(message)).not.toMatch(/[a-z]/i);
});

it("checks exact opening threshold, conservation and Undo for private plan batches",()=>{
  const start=fixture([0,1,2,6,7,8,10,12],[{id:"old",tiles:[26,27,28]}]);
  const table=[...start.table,{id:"low",tiles:[0,1,2]},{id:"high",tiles:[6,7,8]}];
  const batch=reducer(start,{type:"applyPlan",table});
  expect(turnCheck(batch)).toMatchObject({valid:true,points:30});
  expect(batch.history).toHaveLength(1);
  for(const draft of [batch,reducer(batch,{type:"undo"}),reducer(batch,{type:"resetTurn"}),reducer(batch,{type:"endTurn"})]){
    conserved(draft);
    expect(validSave(draft)).toBe(true);
  }
  expect(reducer(batch,{type:"undo"}).table).toEqual(start.table);
  const short=fixture([0,1,2,5,6,7]);
  expect(reducer(short,{type:"applyPlan",table:[{id:"a",tiles:[0,1,2]},{id:"b",tiles:[5,6,7]}]})).toBe(short);
  for(const invalid of [table.slice(1),[...table,{id:"dup",tiles:[0,1,2]}],
    [...table,{id:"hidden",tiles:[52,53,54]}],[{...table[0],id:"changed"},...table.slice(1)]]){
    expect(reducer(start,{type:"applyPlan",table:invalid})).toBe(start);
  }
});

it("preserves 106 physical tiles across 120 edits, capped history, reload and reset",()=>{
  const table=Array.from({length:8},(_,i)=>({id:"run"+i,tiles:Array.from({length:13},(_,j)=>i*13+j)}));
  const start=fixture([104],table,true);
  expect(start.pool).toHaveLength(0);
  let state=start;
  for(let i=0;i<120;i++){
    state=reducer(state,{type:"move",ids:[104],target:i%2?"rack":"new"});
    conserved(state);
  }
  expect(state.history).toHaveLength(100);
  const loaded=JSON.parse(JSON.stringify(state));
  expect(validSave(loaded)).toBe(true);
  const undo=reducer(loaded,{type:"undo"});
  expect(undo.table.flatMap(m=>m.tiles)).toHaveLength(105);
  conserved(undo);
  const restored=reducer(undo,{type:"resetTurn"});
  expect(restored.table).toEqual(start.table);
  expect(restored.players[start.current].rack).toEqual([104]);
  conserved(restored);
});
