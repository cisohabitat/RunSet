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
        !before.players[before.current].bot || !game.lastPlaced.length ||
        !matchMedia("(min-width:960px) and (min-height:600px) and (orientation:landscape)").matches) return;
    const ids=game.lastPlaced.filter(id=>before.players[before.current].rack.includes(id));
    if (!ids.length) return;
    sound("clack",muted);
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    if(reduced.matches || !el.animate) return;
    const index=before.players.slice(0,before.current).filter(p=>p.bot).length;
    const seat=el.querySelectorAll(el.classList.contains("table-expanded") ? ".strip-seat" : ".opponent")[index]?.getBoundingClientRect();
    const area=el.querySelector(".table")?.getBoundingClientRect();
    if (!seat?.width || !area) return;
    const ghosts:HTMLElement[]=[];
    const clear=()=>ghosts.forEach(g=>g.remove());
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
