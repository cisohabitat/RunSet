export function level(key:string){
  try{
    const v=localStorage.getItem("runset."+key+"Level");
    if(v!==null && +v>=0 && +v<=1) return +v;
  }catch{/* Optional. */}
  return key==="music"?.35:1;
}
