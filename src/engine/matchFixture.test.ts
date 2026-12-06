import {it,expect} from "vitest";
import {provedMatchDeals,provedMatchOpening,fourPlayerMatch} from "../../scripts/match-fixtures";
import {reducer,turnCheck,matchWinner} from "./game";
import {rackTotal} from "./tiles";
import {candidates} from "./solver";
import {inspectMeld} from "./meld";
import {validSave} from "../lib/storage";
import {conserved} from "./test-helpers";

for(const proof of provedMatchDeals)it(`fresh deal ${proof.seed} has a literal 14-tile opening and a proved match-score lower bound`,()=>{
  let s=fourPlayerMatch(proof.seed);
  s=reducer(reducer(s,{type:"move",ids:[32,31,33],target:"new"}),{type:"endTurn"});
  expect(s.match!.totals).toEqual([102,-14,-20,-68]);s=reducer(s,{type:"nextRound"});
  expect(s.current).toBe(1);expect(s.players.every(p=>p.rack.length===14&&!p.melded)).toBe(true);conserved(s);
  const minimums=s.players.slice(1).map(player=>{
    const rack=player.rack,dp=new Map<number,number>([[0,0]]);
    for(const ids of candidates(rack)){
      const bits=ids.reduce((n,id)=>n|(1<<rack.indexOf(id)),0),points=inspectMeld(ids).points;
      for(const [used,value] of [...dp])if(!(bits&used))dp.set(bits|used,Math.max(dp.get(bits|used)??0,value+points));
    }
    let least=rackTotal(rack);
    for(const [used,points] of dp)if(points>=30)least=Math.min(least,rackTotal(rack.filter((_,i)=>!(used&(1<<i)))));
    return least;
  });
  expect(minimums).toEqual([...proof.minimums]);expect(minimums.every(n=>n>0)).toBe(true);
  expect(102+minimums.reduce((n,v)=>n+v,0)).toBeGreaterThanOrEqual(200);
  // Real first personal turns, each with every tile conserved; a draw is also
  // legal and leaves at least the independently enumerated minimum rack value.
  for(let i=0;i<3;i++)s=reducer(s,{type:"draw"});expect(s.current).toBe(0);
  const table=provedMatchOpening(s);const draft=reducer(s,{type:"applyPlan",table});
  expect(turnCheck(draft)).toMatchObject({valid:true});expect(turnCheck(draft).played).toHaveLength(14);
  const ended=reducer(draft,{type:"endTurn"});
  expect(ended.phase).toBe("over");expect(matchWinner(ended)).toBe(0);expect(validSave(ended)).toBe(true);conserved(ended);
  expect(reducer(ended,{type:"nextRound"})).toBe(ended);
});
