import {it,expect} from "vitest";
import {extensionPreference} from "./bot";
import {suggestedLevel} from "../lib/adaptive";

it("prefers saving jokers, shedding points or extending more melds on equal counts",()=>{
  const base=[{id:"a",tiles:[0,1,2]},{id:"b",tiles:[26,27,28]}];
  const score=(name:string,a:number[],b:number[])=>extensionPreference(name,[3,4,29,104],base,
    [{id:"a",tiles:[0,1,2,...a]},{id:"b",tiles:[26,27,28,...b]}]);
  expect(score("Juniper",[3],[])).toBeGreaterThan(score("Juniper",[104],[]));
  expect(score("Atlas",[3,4],[])).toBeGreaterThan(score("Atlas",[3],[29]));
  expect(score("Cleo",[3],[29])).toBeGreaterThan(score("Cleo",[3,4],[]));
});
it("suggests one step only for three consecutive results for this player and level",()=>{
  const round={id:"1",at:1,round:1,winner:0,players:[{name:"Li",bot:null,score:5},{name:"Atlas",bot:"normal" as const,score:-5}]};
  const loss={...round,winner:1};
  expect(suggestedLevel([loss,round,round,round],"Li","normal")).toBe("hard");
  expect(suggestedLevel([round,loss,loss,loss],"Li","normal")).toBe("easy");
  expect(suggestedLevel([loss,loss,loss],"Me","normal")).toBe("normal");
});
