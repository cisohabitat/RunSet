import {readRoom,weekStart} from "../lib/room";
import {useState} from "react";
import {useI18n} from "../i18n/I18n";
import {readRoundHistory} from "../lib/roundHistory";

export const finishes=["Classic Club","Imperial Jade","Midnight","Tea House","High Clarity"];
export type Favourite={felt:string;digits:string;zoom:string;rows:number;lowPower:boolean;simple:boolean;extra:boolean;focus?:boolean;confirm?:boolean};
function slot(name:string){
  const device=matchMedia("(pointer:coarse)").matches?"touch":"desktop";
  return "runset.favourite."+device+"."+name;
}
export function readFavourite(name:string):Favourite|undefined{
  try{
    const f=JSON.parse(localStorage.getItem(slot(name))??"null");
    if(f && [f.focus,f.confirm].every(v=>v===undefined || typeof v==="boolean") && finishes.includes(f.felt) && ["auto","large","largest"].includes(f.digits) &&
      ["fit","100","125","150"].includes(f.zoom) && [0,1,2,3].includes(f.rows) &&
      [f.simple,f.extra,f.lowPower].every(v=>typeof v==="boolean")) return f;
  }catch{ /* Ignore an unavailable or invalid preference. */ }
}

export function TableProfile({name,current,restore}:{name:string;current:Favourite;restore:(f:Favourite)=>void}){
  const {t}=useI18n();
  const [open,setOpen]=useState(false);
  const [notice,setNotice]=useState("");
  const favourite=open?readFavourite(name):undefined;
  const rounds=open?readRoundHistory().rounds:[];
  const scores=rounds?.flatMap(round=>{
    const p=round.players.find(player=>player.bot===null && player.name===name);
    return p?[p.score]:[];
  })??[];
  const room=open?readRoom():undefined;
  const mine=(rounds??[]).filter(r=>r.players.some(p=>!p.bot && p.name===name));
  const wins=mine.filter(r=>r.players[r.winner]?.bot===null).length;
  const start=weekStart(new Date());
  const count=mine.filter(r=>r.at>=start && r.at<=Date.now()).length;
  const best=Math.max(...scores);
  const save=(remove=false)=>{
    try{
      if(remove) localStorage.removeItem(slot(name));
      else localStorage.setItem(slot(name),JSON.stringify(current));
      setNotice(remove?"Favourite removed":"Favourite saved");
    }catch{setNotice("Could not save favourite");}
  };
  return <details className="table-profile" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>{t("Table profile")} · {name}</summary>
    {open && <>
      <p>{t(matchMedia("(pointer:coarse)").matches?"Touch device favourite":"Desktop favourite")}</p>
      <button className="secondary" onClick={()=>save()}>{t("Save favourite")}</button>
      {favourite && <>
        <button className="secondary" onClick={()=>{restore(favourite);setNotice("Favourite restored");}}>{t("Restore favourite")}</button>
        <button className="text-button" onClick={()=>save(true)}>{t("Remove favourite")}</button>
      </>}
      {notice && <span role="status">{t(notice)}</span>}
      <p>{room?.name===name && room.badge} {t("This week · finish three rounds")} · {Math.min(3,count)} / 3 {count>=3 && "✓"}</p>
      {scores.length>0 && <>
        <p>{t("Rounds won")} · {wins} / {scores.length}</p>
        <details><summary>{t("Recent rounds")}</summary>
          {mine.slice(-5).reverse().map(r=><p key={r.id}>{new Date(r.at).toLocaleDateString()} · {r.players.map(p=>p.name+" "+p.score).join(" · ")}</p>)}
        </details>
        <details><summary>{t("Achievements")}</summary>
        {wins>0 && <p>◆ {t("A winning round")}</p>}
        {scores.length>=5 && <p>◆ {t("Five rounds played")}</p>}
        {count>=3 && <p>◆ {t("Weekly goal reached")}</p>}
        </details>
        <p>{t("Recent scores")} · {scores.slice(-5).join(" → ")}</p>
        <p>{t("Best saved score")} · {best}</p>

      </>}
      <p>{t("Open Quick exercises from Home to play today's puzzle.")}</p>
    </>}
  </details>;
}
