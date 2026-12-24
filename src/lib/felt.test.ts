import {expect,it} from "vitest";
import {pairDraft} from "./felt";
it("joins only pairs that could become a run or set",()=>{
  for(const pair of [[0,1],[0,2],[0,26],[12,104],[104,105]]) expect(pairDraft(pair)).toBe(true);
  for(const pair of [[0,12],[0,13],[0,27],[0,0],[0,4],[0]]) expect(pairDraft(pair)).toBe(false);
});
