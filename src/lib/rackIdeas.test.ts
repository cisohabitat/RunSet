import { expect,it } from "vitest";
import {rackIdeas} from "./rackIdeas";
import {rackGroups} from "./rackGroups";

it("suggests bounded runs and distinct colours without consuming the rack",()=>{
  expect(rackIdeas([0,2],[]).pairs).toEqual([{ids:[0,2],missing:[1]}]);
  expect(rackIdeas([0,26],[]).pairs[0].missing).toEqual([52,78]);
  expect(rackIdeas([12,0,13],[]).pairs).toEqual([]);
  expect(rackIdeas([3],[{id:"m",tiles:[0,1,2]}]).fits).toEqual([{id:3,index:1}]);
});
it("lets a shared tile go to a set first and preserves every physical tile",()=>{
  const rack=[0,1,2,26,52,104,13];
  expect(rackGroups(rack).playable).toEqual([[0,1,2]]);
  expect(rackGroups(rack,true).playable).toEqual([[0,26,52]]);
  expect(rackGroups(rack,true).ids.sort()).toEqual([...rack].sort());
});
