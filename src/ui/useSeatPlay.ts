import { useLayoutEffect, type RefObject } from "react";
import type { GameState } from "../engine/game";
import { sound } from "../lib/sound";

// Game remounts on each turn. Carry only public information across that boundary.
let previous: {seed:number; epoch:number; round?:number; turn:number; seat:number;
  pool:number; table:Set<number>} | undefined;
export function useSeatPlay(root: RefObject<HTMLElement | null>, game:GameState,
  tabletop:boolean, muted:boolean, epoch:number) {
  useLayoutEffect(() => {
    if(!tabletop) return;
    const before=previous;
    const round=game.match?.round;
    const seatIndex=game.players[game.current].bot
      ? game.players.slice(0,game.current).filter(p=>p.bot).length : -1;
    previous={seed:game.seed,epoch,round,turn:game.turn,seat:seatIndex,
      pool:game.pool.length,table:new Set(game.turnStart.table.flatMap(m=>m.tiles))};
    const el=root.current;
    if (!el || !before || document.hidden || before.seed!==game.seed || before.epoch!==epoch ||
        game.turn!==before.turn+1 || before.round!==round || before.seat<0 ||
        !matchMedia("(min-width:960px) and (min-height:600px) and (orientation:landscape)").matches) return;
    const ids=game.table.flatMap(m=>m.tiles).filter(id=>!before.table.has(id));
    const drawn=before.pool-game.pool.length;
    if (!ids.length && drawn<=0) return;
    sound("clack",muted);
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    if(reduced.matches || !el.animate) return;
    const index=before.seat;
    const seat=el.querySelectorAll(el.classList.contains("table-expanded") ? ".strip-seat" : ".opponent")[index]?.getBoundingClientRect();
    const area=el.querySelector(".table")?.getBoundingClientRect();
    if (!seat?.width || !area) return;
    const ghosts:HTMLElement[]=[];
    const clear=()=>ghosts.forEach(g=>g.remove());
    const pool=el.querySelector(el.classList.contains("table-expanded") ? ".strip-pool" : ".pool-count")?.getBoundingClientRect();
    if(drawn>0 && pool?.width){
      const back=document.createElement("span");
      back.className="seat-play";
      back.setAttribute("aria-hidden","true");
      Object.assign(back.style,{left:pool.left+pool.width/2-12+"px",top:pool.top+pool.height/2-16+"px",width:"24px",height:"32px"});
      el.append(back);
      ghosts.push(back);
      const dx=seat.left+seat.width/2-pool.left-pool.width/2;
      const dy=seat.top+seat.height/2-pool.top-pool.height/2;
      back.animate([{transform:"none"},{transform:`translate(${dx}px,${dy}px) rotate(8deg)`,opacity:0}],
        {duration:360,easing:"ease-in-out"}).onfinish=()=>back.remove();
    }
    for(const id of ids) {
      const target=el.querySelector<HTMLElement>('.table [data-tile-id="'+id+'"]');
      if (!target) continue;
      const r=target.getBoundingClientRect();
      if(r.top<area.top || r.bottom>area.bottom || r.left<area.left || r.right>area.right) continue;
      const ghost=document.createElement("span");
      ghost.className="seat-play";
      ghost.setAttribute("aria-hidden","true");
      Object.assign(ghost.style,{left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px"});
      el.append(ghost);
      const dx=seat.left+(seat.width-r.width)/2-r.left;
      const dy=seat.top+(seat.height-r.height)/2-r.top;
      const face=document.createElement("span");
      face.className=target.className;
      for(const child of target.children) face.append(child.cloneNode(true));
      if(target.dataset.wildValue) face.dataset.wildValue=target.dataset.wildValue;
      face.inert=true;face.setAttribute("aria-hidden","true");
      ghost.append(face);
      const flight=ghost.animate([
        {transform:"translate("+dx+"px,"+dy+"px) rotate(-8deg) scale(.58)",opacity:.95},
        {transform:"translate("+dx*.35+"px,"+(dy*.35-16)+"px) rotate(-3deg) scale(.88)",opacity:.97,offset:.6},
        {transform:"translate(0,0)",opacity:0}
      ],{duration:320,delay:ghosts.length*Math.min(110,650/ids.length),easing:"ease-out",fill:"backwards"});
      ghosts.push(ghost);
      flight.onfinish=()=>ghost.remove();
    }
    reduced.addEventListener("change",clear);
    return ()=>{reduced.removeEventListener("change",clear);clear()};
  },[game,root,tabletop,muted]);
}
