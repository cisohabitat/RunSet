import {tiles} from "../engine/tiles";

/** Two physical tiles can be a draft when a single third face can finish them. */
export function pairDraft(ids:number[]){
  if(ids.length!==2 || ids[0]===ids[1]) return false;
  const [a,b]=ids.map(id=>tiles[id]);
  if(a.joker || b.joker) return true;
  return a.color===b.color ? a.num!==b.num && Math.abs(a.num-b.num)<=2 : a.num===b.num;
}
