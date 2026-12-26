import { useLayoutEffect, useRef, useState, type RefObject } from "react";

type Point = { x: number; y: number };
export type BoardSlots = {
  generation: number;
  removed: { id: string; point: Point; index: number }[];
};
const snap = (value: number) => Math.max(0, Math.round(value / 12) * 12);
export function useBoard(root: RefObject<HTMLElement | null>, enabled: boolean,
  turn: string, startTable:readonly {id:string}[], play: (target: string, id?: number, to?:number) => void,
  preview:(target:string,id:number)=>{ids:number[];moving:number[];kind:string;label:string}) {
  const identity = turn.split("/").filter((_,i)=>i!==1).join("/");
  const storage = "runset.boardPositions.v1";
  const [initial] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storage) ?? "null");
      if (saved?.identity===identity && Array.isArray(saved.points) && saved.points.length<=106 &&
          saved.points.every(([id,p]:[string,Point])=>typeof id==="string" && id.length<=200 &&
            [p.x,p.y].every(n=>Number.isInteger(n)&&n>=0&&n<=20000)))
        return new Map<string,Point>(saved.points);
    } catch { /* Unavailable or damaged layout. */ }
    return null;
  });
  const [manual, setManual] = useState(!!initial);
  const [wide, setWide] = useState(false);
  const [armed, arm] = useState<string|null>(null);
  const positions = useRef(initial ?? new Map<string, Point>());
  const remember = () => {
    try { localStorage.setItem(storage, JSON.stringify({identity,points:[...positions.current]})); }
    catch { /* Retain positions for this visit. */ }
  };
  // Only remember slots that disappear in a move. Other melds may have been
  // repositioned independently since the player made the move.
  const generation = useRef(0);
  // Reset returns to the start of this turn even after the Undo stack fills.
  const missing = useRef(new Map<string, BoardSlots["removed"][number]>());
  useLayoutEffect(()=>{ missing.current.clear(); },[turn,manual]);
  const exchangeSlots = (table: readonly {id:string}[], restore?: BoardSlots): BoardSlots => {
    const live = new Set(table.map(m=>m.id));
    const entries = [...positions.current];
    const removed = entries.flatMap(([id,point],index)=>live.has(id)?[]:[{id,point,index}]);
    for (const slot of [...removed].reverse()) {
      if (startTable.some(m=>m.id===slot.id)) missing.current.set(slot.id,slot);
    }
    for (const id of live) missing.current.delete(id);
    if (manual && restore?.generation === generation.current && restore.removed.length) {
      const retained = entries.filter(([id])=>live.has(id));
      for (const {id,point,index} of restore.removed) {
        if (live.has(id) && !positions.current.has(id)) retained.splice(index,0,[id,point]);
      }
      positions.current.clear();
      for (const [id,point] of retained) positions.current.set(id,point);
      remember();
    }
    return {generation:generation.current,removed};
  };
  const resetSlots = (table:readonly {id:string}[]) => {
    const removed=[...missing.current.values()].reverse();
    exchangeSlots(table,{generation:generation.current,removed});
    missing.current.clear();
    arm(null);
    setSweep(false);
  };
  const gameId = useRef(identity);
  useLayoutEffect(()=>{
    if (gameId.current!==identity) {
      positions.current.clear(); arm(null); setManual(false); gameId.current=identity;
    }
  },[identity]);
  const describe = useRef(preview);
  const place = useRef(play);
  useLayoutEffect(() => { place.current = play; describe.current=preview; });
  useLayoutEffect(() => {
    const query = matchMedia("(min-width:960px) and (min-height:600px) and (orientation:landscape)");
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const active = enabled && wide && manual;
  const [sweep,setSweep]=useState(false);
  useLayoutEffect(()=>{
    arm(null);
    setSweep(false);
  },[active,turn]);
  useLayoutEffect(() => {
    const game = root.current;
    const board = game?.querySelector<HTMLElement>(".table > .melds");
    if (!game || !board || !active) return;
    const spots = positions.current;
    const cards = () => Array.from(board.children) as HTMLElement[];
    const key = (el: HTMLElement) => el.dataset.meldId ?? "";
    const layout = () => {
      const items = cards();
      const width = board.clientWidth;
      if (!width) return;
      const gap=game.hasAttribute("data-dense")?(items.length>20?4:6):12;
      const occupied: (Point & {w:number; h:number})[] = [];
      let bottom = 0;
      let added=false;
      const order = Array.from(spots.keys());
      const rank = (el: HTMLElement) => spots.has(key(el)) ? order.indexOf(key(el)) : order.length;
      // Measure once before writing positions to avoid repeated layout on rotation.
      const sizes=items.sort((a,b)=>rank(a)-rank(b)).map(el=>({el,w:el.offsetWidth,h:el.offsetHeight}));
      for (const {el,w,h} of sizes) {
        const saved = spots.get(key(el));
        let x = Math.min(saved?.x ?? 0, Math.max(0,width-w)), y = saved?.y ?? 0;
        for (;;) {
          const conflict = occupied.find(r => x < r.x+r.w+gap && x+w+gap > r.x && y < r.y+r.h+gap && y+h+gap > r.y);
          if (!conflict) break;
          x = conflict.x + conflict.w + gap;
          if (x+w > width) {
            x = 0;
            y = Math.min(...occupied.filter(r => r.y+r.h+gap > y).map(r => r.y+r.h+gap));
          }
        }
        // Anchor automatic placements too. A resize can temporarily displace
        // a card, but the original position survives when space returns.
        const id=key(el);
        if(id && !saved){spots.set(id,{x,y});added=true;}
        occupied.push({x,y,w,h});
        el.style.left = x+"px";
        el.style.top = y+"px";
        bottom = Math.max(bottom,y+h);
      }
      if(added) remember();
      const table = board.parentElement!;
      const available = table.clientHeight - (board.getBoundingClientRect().top - table.getBoundingClientRect().top + table.scrollTop) - parseFloat(getComputedStyle(table).paddingBottom);
      board.style.height = Math.max(available,bottom + 4) + "px";
    };
    const shift = (card:HTMLElement,x:number,y:number) => {
      const rest = Array.from(spots).filter(([id]) => id !== key(card));
      spots.clear();
      spots.set(key(card),{x:snap(x),y:snap(y)});
      for (const [id,pos] of rest) spots.set(id,pos);
      layout();
      remember();
      arm(null);
    };
    const keyboard = (e:KeyboardEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest(".board-handle")) return;
      const card = e.target.closest<HTMLElement>(".meld");
      if (!card || !["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      const step = e.shiftKey ? 96 : 24;
      shift(card,card.offsetLeft + (e.key==="ArrowRight"?step:e.key==="ArrowLeft"?-step:0),
        card.offsetTop + (e.key==="ArrowDown"?step:e.key==="ArrowUp"?-step:0));
      card.scrollIntoView({block:"nearest",inline:"nearest"});
    };
    const observer = new ResizeObserver(layout);
    const refresh = () => {
      observer.disconnect();
      observer.observe(board);
      observer.observe(board.parentElement!);
      cards().forEach(el => observer.observe(el));
      layout();
    };
    const mutation = new MutationObserver(refresh);
    mutation.observe(board, {childList:true});
    refresh();
    let drag: {pointer:number; node:HTMLElement; card:HTMLElement|null; x:number; y:number; moved:boolean; holdUntil:number; pan?:HTMLElement; left:number; top:number; scrolling?:boolean} | undefined;
    let ghost: HTMLElement | undefined;
    let range:HTMLElement[]=[];
    const markRange=(node:HTMLElement,x:number,y:number)=>{
      const last=document.elementFromPoint(x,y)?.closest<HTMLElement>(".tile[data-tile-id]");
      if(!last || last.parentElement!==node.parentElement) return;
      const row=Array.from(node.parentElement!.querySelectorAll<HTMLElement>(".tile[data-tile-id]"));
      const a=row.indexOf(node), b=row.indexOf(last);
      range.forEach(el=>el.removeAttribute("data-swept"));
      range=row.slice(Math.min(a,b),Math.max(a,b)+1);
      range.forEach(el=>el.setAttribute("data-swept",""));
    };
    let frame=0;
    const table=board.parentElement!;
    const marker=document.createElement("div");
    marker.className="board-preview";
    marker.setAttribute("aria-hidden","true");
    let latest:PointerEvent|undefined;
    let previewTarget:string|undefined;
    const clearLanding=()=>{
      game.querySelector(".landing")?.classList.remove("landing");
      game.querySelector(".insert-before")?.classList.remove("insert-before");
    };
    let lastFrame=0;
    const follow = (now:number) => {
      frame=0;
      if(!latest || !drag?.moved || !ghost) return;
      const scale=lastFrame ? Math.min(2,(now-lastFrame)*.06) : 1;
      lastFrame=now;
      const e=latest, area=table.getBoundingClientRect();
      const rack=game.querySelector<HTMLElement>(".rack-tiles");
      const r=rack?.getBoundingClientRect();
      const edge=(n:number,a:number,b:number)=>n<a||n>b?0:Math.max(0,36-b+n)/4-Math.max(0,36-n+a)/4;
      const dy=e.clientX>=area.left && e.clientX<=area.right ? edge(e.clientY,area.top,area.bottom):0;
      const dx=r && e.clientY>=r.top && e.clientY<=r.bottom ? edge(e.clientX,r.left,r.right):0;
      const top=table.scrollTop, left=rack?.scrollLeft;
      if(dy) table.scrollTop+=dy*scale;
      if(dx && rack) rack.scrollLeft+=dx*scale;
      const target=destination(e);
      clearLanding();
      if(!target?.closest(".table")) marker.remove();
      if(drag.node.dataset.planId || target?.matches(".planning-strip")){
        marker.remove();
        if(drag.node.dataset.planId ? target?.closest(".table") || (drag.node.dataset.planId!=="-1" && target?.matches(".rack")) : drag.node.closest(".rack")) target?.classList.add("landing");
      } else if (target && !drag.card && target.closest(".rack")) {
        target.classList.add("landing");
        const before=document.elementFromPoint(e.clientX,e.clientY)?.closest(".tile");
        if(before && before!==drag.node) before.classList.add("insert-before");
      } else if (target?.closest(".table")) {
        const bounds=board.getBoundingClientRect(), rect=ghost.getBoundingClientRect();
        if (drag.card) {
          const pos=point(rect.left,rect.top);
          Object.assign(marker.style,{left:bounds.left+Math.min(pos.x,bounds.width-rect.width)+"px",
            top:bounds.top+pos.y+"px",width:rect.width+"px",height:rect.height+"px"});
          game.append(marker);
        } else {

          const existing=target.matches(".meld");
          const pos=point(e.clientX-30,e.clientY-30);
          const origin=target.getBoundingClientRect();
          const key=target.dataset.meldId??"new";
          if(previewTarget!==key){
            previewTarget=key;
            const next=describe.current(key,Number(drag.node.dataset.tileId));
            const tray=document.createElement("div");
            tray.className="meld-tiles";
            for(const id of next.ids){
              const tile=game.querySelector<HTMLElement>(`.rack-tiles [data-tile-id="${id}"],.table [data-tile-id="${id}"]`)?.cloneNode(true) as HTMLElement|undefined;
              if(!tile) continue;
              tile.classList.remove("lifting","selected","recent","glow");
              tile.removeAttribute("data-preview-out");
              tile.removeAttribute("data-tile-id");
              tile.removeAttribute("id");
              if(next.moving.includes(id)) tile.classList.add("inserted");
              tray.append(tile);
            }
            marker.inert=true;
            marker.dataset.result=next.kind;
            marker.replaceChildren(tray,next.label);
            marker.style.maxWidth=bounds.width+"px";
          }
          if(!marker.isConnected) game.append(marker);
          const left=existing?origin.left:bounds.left+pos.x;
          marker.style.left=Math.min(left,bounds.right-marker.offsetWidth)+"px";
          marker.style.top=(existing?origin.top:bounds.top+pos.y)+"px";
        }
      }
      if(table.scrollTop!==top || rack?.scrollLeft!==left) frame=requestAnimationFrame(follow);
    };
    const reset = () => {
      range.forEach(el=>el.removeAttribute("data-swept"));range=[];
      lastFrame=0; previewTarget=undefined;
      cancelAnimationFrame(frame); frame=0; latest=undefined; marker.remove(); marker.replaceChildren(); marker.removeAttribute("style"); delete marker.dataset.result;
      board.querySelectorAll("[data-preview-out]").forEach(el=>el.removeAttribute("data-preview-out"));
      board.querySelectorAll("[data-drag-fit]").forEach(el=>el.removeAttribute("data-drag-fit"));
      ghost?.remove();
      ghost = undefined;
      if (drag) {
        drag.node.style.removeProperty("translate");
        drag.node.classList.remove("lifting");
        drag = undefined;
      }
      clearLanding();
    };
    let dragged = false;
    // A pointer released after a resize still targets the captured tile.
    // Ignore its synthetic click, but allow the next intentional pointerdown.
    const interrupt = () => {
      if (drag) dragged = true;
      reset();
      arm(null);
      setSweep(false);
    };
    const cancelGesture = (event:KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (!drag && !game.hasAttribute("data-sweeping") &&
          !board.querySelector('.board-handle[aria-pressed="true"]')) return;
      if (!drag && event.target instanceof Element &&
          (!game.contains(event.target) || event.target.closest("input,textarea,select,details[open]"))) return;
      event.preventDefault();
      event.stopPropagation();
      interrupt();
    };
    const click = (e:MouseEvent) => {
      if (!dragged && e.target === board) {
        const current = board.querySelector<HTMLElement>('.board-handle[aria-pressed="true"]')?.closest<HTMLElement>(".meld");
        if (current) {
          const pos = point(e.clientX-current.offsetWidth/2,e.clientY-current.offsetHeight/2);
          shift(current,pos.x,pos.y);
        }
      }
      if (dragged && e.detail) { e.preventDefault(); e.stopPropagation(); }
      dragged = false;
    };
    const down = (e: PointerEvent) => {
      dragged = false;
      if (!e.isPrimary) { reset(); return; }
      if (e.button || !(e.target instanceof Element) || e.target.closest("dialog")) return;
      const node = e.target.closest<HTMLElement>(".board-handle,[data-plan-id],.tile[data-tile-id]:not(:disabled)");
      if (!node || !node.closest(".rack-tiles,.melds,.planning-strip")) return;
      const card = node.classList.contains("board-handle") ? node.closest<HTMLElement>(".meld") : null;
      reset();
      const scroll = node.closest<HTMLElement>(".rack-tiles,.table,.plan-scroll,.planning-strip")!;
      drag = {holdUntil:e.pointerType==="touch" && !card ? e.timeStamp+300 : 0,
        pan:scroll,left:scroll.scrollLeft,top:scroll.scrollTop,pointer:e.pointerId,node:card ?? node,card,x:e.clientX,y:e.clientY,moved:false};
      node.setPointerCapture(e.pointerId);
      if(game.hasAttribute("data-sweeping") && node.dataset.tileId) markRange(node,e.clientX,e.clientY);
    };
    const destination = (e:PointerEvent) => {
      const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>(".meld,.new-meld,.rack,.melds,.table,.planning-strip");
      if(!drag || drag.card || drag.node.dataset.planId || !hit?.matches(".melds,.table")) return hit;
      const id=Number(drag.node.dataset.tileId);
      // Prefer the closest visible edge when two magnetic zones overlap.
      let nearest:HTMLElement|undefined;
      let distance=Infinity;
      for(const card of cards()){
        if(!card.dataset.meldId || card.contains(drag.node)) continue;
        const box=card.getBoundingClientRect();
        const dx=Math.max(box.left-e.clientX,0,e.clientX-box.right);
        const dy=Math.max(box.top-e.clientY,0,e.clientY-box.bottom);
        const d=Math.hypot(dx,dy);
        if(d>=distance || d>(e.pointerType==="touch"?24:16)) continue;
        const kind=describe.current(card.dataset.meldId,id).kind;
        if(kind==="complete" || kind==="pair"){nearest=card;distance=d;}
      }
      return nearest ?? hit;
    };
    const move = (e:PointerEvent) => {
      if (!drag || drag.pointer!==e.pointerId) return;
      if(range.length){markRange(drag.node,e.clientX,e.clientY);return;}
      const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
      if (!drag.moved && !drag.scrolling && Math.hypot(dx,dy)<=8) return;
      if (drag.pan && (drag.scrolling || (!drag.moved && e.timeStamp < drag.holdUntil))) {
        drag.scrolling=true;
        drag.pan.scrollLeft=drag.left-dx;
        drag.pan.scrollTop=drag.top-dy;
        return;
      }
      if (!drag.moved) {
        const rect = drag.node.getBoundingClientRect();
        ghost = drag.node.cloneNode(true) as HTMLElement;
        if(!drag.card && !drag.node.dataset.planId){
          const id=Number(drag.node.dataset.tileId);
          const group=describe.current("new",id).moving;
          if(group.length>1){
            const stack=document.createElement("div");
            stack.className="drag-stack";
            stack.append(ghost);
            for(const other of group.filter(x=>x!==id)){
              const tile=game.querySelector(`[data-tile-id="${other}"]`);
              if(tile) stack.append(tile.cloneNode(true));
            }
            ghost=stack;
          }
        }
        ghost.inert = true;
        ghost.setAttribute("aria-hidden", "true");
        ghost.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
        ghost.classList.add("board-ghost");
        Object.assign(ghost.style, {position:"fixed", left:rect.left+"px", top:rect.top+"px",
          width:rect.width+"px", height:rect.height+"px", zIndex:"100", transform:"none"});
        game.append(ghost);
        drag.node.classList.add("lifting");
        if(!drag.card && !drag.node.dataset.planId){
          const id=Number(drag.node.dataset.tileId);
          const moving=describe.current("new",id).moving;
          board.querySelectorAll<HTMLElement>(".meld .tile[data-tile-id]").forEach(tile=>{
            if(moving.includes(Number(tile.dataset.tileId))) tile.setAttribute("data-preview-out","");
          });
          for(const card of cards()) if(card.dataset.meldId && !card.contains(drag.node) &&
            describe.current(card.dataset.meldId,id).kind==="complete") card.setAttribute("data-drag-fit","");
        }
        drag.moved = true;
      }
      if (ghost) ghost.style.translate = dx+"px "+dy+"px";
      latest=e;
      if (!frame) frame=requestAnimationFrame(follow);
    };
    const point = (x:number,y:number) => {
      const rect=board.getBoundingClientRect();
      return {x:snap(x-rect.left),y:snap(y-rect.top)};
    };
    const up = (e:PointerEvent) => {
      if (!drag || drag.pointer!==e.pointerId) return;
      if(range.length){
        markRange(drag.node,e.clientX,e.clientY);
        const ids=range.map(el=>Number(el.dataset.tileId));
        // Keep click suppression installed until the synthetic click has fired.
        dragged=true;reset();
        place.current("sweep",ids[0],ids.at(-1));
        setSweep(false);
        return;
      }
      const {card,node,moved}=drag;
      dragged = moved || !!drag.scrolling;
      const target=destination(e);
      const over = document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>("[data-tile-id]");
      const rect=(ghost ?? node).getBoundingClientRect();
      if(ghost && moved && (!target || !game.contains(target) || marker.dataset.result==="blocked")
        && !game.hasAttribute("data-low-power") && !matchMedia("(prefers-reduced-motion: reduce)").matches){
        const returning=ghost;
        ghost=undefined;
        returning.removeAttribute("data-tile-id");
        returning.querySelectorAll("[data-tile-id]").forEach(el=>el.removeAttribute("data-tile-id"));
        returning.animate([{translate:returning.style.translate},{translate:"0px 0px"}],
          {duration:160,easing:"ease-out"}).finished.finally(()=>returning.remove()).catch(()=>{});
      }
      reset();
      if (!moved || !target || !game.contains(target)) return;
      if (card) {
        if (target.closest(".table")) {
          const pos = point(rect.left,rect.top);
          shift(card,pos.x,pos.y);
        }
        return;
      }
      if(node.dataset.planId){
        const id=Number(node.dataset.planId);
        if(target.closest(".table")) place.current("place-plans",id);
        else if(id!==-1 && target.closest(".rack")) place.current("unplan",id);
        return;
      }
      if(target.matches(".planning-strip")){
        if(node.closest(".rack")) place.current("plan",Number(node.dataset.tileId));
        return;
      }
      const dest = target.closest(".rack") ? "rack" : target.dataset.meldId ?? "new";
      if (dest==="new") pending.current=point(e.clientX-30,e.clientY-30);
      place.current(dest, Number(node.dataset.tileId),Number(over?.dataset.tileId));
    };
    const prevent = (e:DragEvent) => { if (drag) e.preventDefault(); };
    window.addEventListener("keydown",cancelGesture,true);
    board.addEventListener("keydown",keyboard);
    game.addEventListener("click",click,true);
    game.addEventListener("dragstart",prevent,true);
    game.addEventListener("pointerdown",down,true);
    game.addEventListener("pointermove",move,true);
    game.addEventListener("pointerup",up,true);
    game.addEventListener("pointercancel",reset,true);
    window.addEventListener("resize", interrupt);
    window.addEventListener("blur", interrupt);
    window.addEventListener("pagehide",interrupt);
    document.addEventListener("visibilitychange",interrupt);
    return () => {
      reset(); observer.disconnect(); mutation.disconnect();
      window.removeEventListener("keydown",cancelGesture,true);
      board.removeEventListener("keydown",keyboard);
      game.removeEventListener("click",click,true);
      game.removeEventListener("dragstart",prevent,true);
      game.removeEventListener("pointerdown",down,true);
      game.removeEventListener("pointermove",move,true);
      game.removeEventListener("pointerup",up,true);
      game.removeEventListener("pointercancel",reset,true);
      window.removeEventListener("resize", interrupt);
      window.removeEventListener("blur", interrupt);
      window.removeEventListener("pagehide",interrupt);
      document.removeEventListener("visibilitychange",interrupt);
      board.style.removeProperty("height");
      cards().forEach(el=>{el.style.removeProperty("left");el.style.removeProperty("top")});
    };
  }, [root, active, turn]);
  const pending = useRef<Point | null>(null);
  const previous = useRef<string[]>([]);
  useLayoutEffect(() => {
    const ids = Array.from(root.current?.querySelectorAll<HTMLElement>(".meld[data-meld-id]") ?? [], el=>el.dataset.meldId!);
    const added = ids.find(id=>!previous.current.includes(id));
    if (pending.current && active && added) {
      // Give an explicit drop priority over auto-packed cards.
      const rest=[...positions.current];
      positions.current.clear();
      positions.current.set(added,pending.current);
      for(const [id,pos] of rest) positions.current.set(id,pos);
      remember();
    }
    pending.current=null;
    previous.current=ids;
    let removed=false;
    for (const id of positions.current.keys()) {
      if (!ids.includes(id)) {
        positions.current.delete(id);
        removed=true;
      }
    }
    if (removed && manual && enabled) remember();
  });
  return {active, wide, manual, armed, arm, sweep, setSweep, exchangeSlots, resetSlots, toggle:()=>{arm(null);generation.current++;positions.current.clear();
    try { if(manual) localStorage.removeItem(storage); else remember(); } catch { /* optional */ }
    setManual(!manual)}};
}
