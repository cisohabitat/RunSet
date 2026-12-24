import { colors, tiles } from "../engine/tiles";

// Keep duplicate physical copies and wild cards separate for manual play.
export function rackGroups(rack:number[],setsFirst=false){
  const unique=new Map<string,number>(), duplicates:number[]=[], wild:number[]=[];
  const groups:number[][]=[];
  for(const id of rack){
    const tile=tiles[id], key=tile.color+"-"+tile.num;
    if(tile.joker) wild.push(id);
    else if(unique.has(key)) duplicates.push(id);
    else unique.set(key,id);
  }
  const take=(ids:number[])=>{
    if(ids.length<3) return;
    groups.push(ids);
    for(const id of ids) unique.delete(tiles[id].color+"-"+tiles[id].num);
  };
  const sets=()=>{for(let n=1;n<=13;n++) take([...unique.values()].filter(id=>tiles[id].num===n));};
  if(setsFirst) sets();
  for(const color of colors){
    let run:number[]=[];
    for(let n=1;n<=14;n++){
      const id=unique.get(color+"-"+n);
      if(id===undefined){take(run);run=[];} else run.push(id);
    }
  }
  if(!setsFirst) sets();
  const playable=groups.slice();
  groups.push([...unique.values()],duplicates,wild);
  const nonempty=groups.filter(g=>g.length);
  return {playable,ids:nonempty.flat(), gaps:nonempty.slice(1).map(g=>g[0])};
}
