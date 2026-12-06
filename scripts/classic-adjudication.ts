import { reducer, reviewingBlocked, type GameState } from "../src/engine/game";
import type { Meld } from "../src/engine/meld";
import { isBlocked } from "../src/engine/blocked";

/** The UI adjudicates in a cancellable Worker. Headless audits retain an
 * unfinished strategy stall explicitly; they must never award a win for it. */
export function auditTurn(s: GameState, submitted: Meld[], at?: number) {
  let next = reducer(s,{type:"botTurn",table:submitted,at});
  let stalled = false;
  if (reviewingBlocked(next)) {
    let blocked:boolean|null=null;
    try { blocked=isBlocked(next,performance.now()+30); } catch { /* Unknown cannot end a game. */ }
    next=reducer(next,{type:"blockedReview",seed:next.seed,turn:next.turn,blocked,at});
    stalled=blocked!==true;
  }
  return {game:next,stalled};
}
