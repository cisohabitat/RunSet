import {inspectMeld, type Meld} from "../engine/meld";
import {tiles} from "../engine/tiles";

// Faces are hypothetical completions, never a prediction of the next draw.
const faces=tiles.filter(t=>!t.joker && t.id%26<13);
export function rackIdeas(rack:number[],table:Meld[]){
  const pairs:{ids:number[],missing:number[]}[]=[];
  const natural=rack.filter(id=>!tiles[id].joker);
  const face=(id:number)=>Math.floor(id/26)*13+tiles[id].num;
  const held=new Set(natural.map(face));
  const seen=new Set<string>();
  for(const [i,a] of natural.entries()){
    for(const b of natural.slice(i+1)){
      const x=tiles[a],y=tiles[b];
      if(x.color===y.color ? x.num===y.num || Math.abs(x.num-y.num)>2 : x.num!==y.num) continue;
      const key=[face(a),face(b)].sort().join("-");
      if(seen.has(key)) continue;
      seen.add(key);
      const missing=faces.filter(t=>!held.has(face(t.id)) && inspectMeld([a,b,t.id]).valid).map(t=>t.id);
      if(missing.length) pairs.push({ids:[a,b],missing});
      if(pairs.length===6) break;
    }
    if(pairs.length===6) break;
  }
  const fits=table.flatMap((m,i)=>{
    const id=rack.find(tile=>inspectMeld([...m.tiles,tile]).valid);
    return id===undefined?[]:[{id,index:i+1}];
  }).slice(0,6);
  return {pairs,fits};
}
