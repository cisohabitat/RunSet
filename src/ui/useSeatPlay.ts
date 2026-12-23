import { useLayoutEffect, useRef, type RefObject } from "react";
import type { GameState } from "../engine/game";
import { sound } from "../lib/sound";

export function useSeatPlay(root: RefObject<HTMLElement | null>, game:GameState,
  tabletop:boolean, muted:boolean) {
  const previous = useRef(game);
  useLayoutEffect(() => {
    const before=previous.current;
    previous.current=game;
    const el=root.current;
    if (!el || !tabletop || document.hidden || before.seed!==game.seed ||
        game.turn!==before.turn+1 || before.match?.round!==game.match?.round ||
        !before.players[before.current].bot ||
        !matchMedia("(min-width:960px) and (min-height:600px) and (orientation:landscape)").matches) return;
    const old=new Set(before.turnStart.table.flatMap(m=>m.tiles));
    const ids=game.table.flatMap(m=>m.tiles).filter(id=>!old.has(id));
    const drawn=before.pool.length-game.pool.length;
    if (!ids.length && drawn<=0) return;
    sound("clack",muted);
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    if(reduced.matches || !el.animate) return;
    const index=before.players.slice(0,before.current).filter(p=>p.bot).length;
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
      const flight=ghost.animate([
        {transform:"translate("+dx+"px,"+dy+"px) rotate(-8deg) scale(.58)",opacity:.95},
        {transform:"translate(0,0)",opacity:0}
      ],{duration:300,delay:Math.min(ghosts.length,4)*35,easing:"ease-out",fill:"backwards"});
      ghosts.push(ghost);
      flight.onfinish=()=>ghost.remove();
    }
    reduced.addEventListener("change",clear);
    return ()=>{reduced.removeEventListener("change",clear);clear()};
  },[game,root,tabletop,muted]);
}
