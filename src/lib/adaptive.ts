import type {RoundRecord} from "./roundHistory";
import type {Difficulty} from "../engine/game";

export function suggestedLevel(rounds:RoundRecord[],name:string,current:Difficulty){
  const recent=rounds.filter(r=>r.players.some(p=>!p.bot && p.name===name)).slice(-3);
  if(recent.length<3 || recent.some(r=>r.players.some(p=>p.bot && p.bot!==current))) return current;
  const wins=recent.filter(r=>r.players[r.winner]?.bot===null).length;
  if(wins===3) return current==="easy"?"normal":"hard";
  if(!wins) return current==="hard"?"normal":"easy";
  return current;
}
