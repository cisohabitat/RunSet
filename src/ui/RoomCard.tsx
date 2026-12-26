import {inspectMeld} from "../engine/meld";
import {useState,useEffect} from "react";
import {useI18n} from "../i18n/I18n";
import {seats,chineseSeats,readRoom} from "../lib/room";
import {readRoundHistory} from "../lib/roundHistory";
import type {HomeProps} from "./Home";
import {TileArt} from "./TileFace";
import "./RoomCard.css";

export function RoomCard({game,onStart}:Pick<HomeProps,"game"|"onStart">){
  const {t,locale}=useI18n();
  const [room]=useState(readRoom);
  const [preview,setPreview]=useState(false);
  const [history,setHistory]=useState(readRoundHistory);
  useEffect(()=>{
    const refresh=()=>setHistory(readRoundHistory());
    window.addEventListener("runset-history-cleared",refresh);
    return ()=>window.removeEventListener("runset-history-cleared",refresh);
  },[]);
  const name=game?.players.find(p=>!p.bot)?.name ?? room?.name;
  const recent=history.rounds?.filter(r=>r.players.some(p=>!p.bot && p.name===name))??[];
  const wins=recent.filter(r=>!r.players[r.winner].bot);
  const board=game?.table??[];
  if(!room && !board.length && !recent.length) return null;
  return <div className="room-card">
    {room && <button className="secondary" onClick={()=>{
      const {name,bots,difficulty,coach,target,classicRounds,turnSeconds,first,style}=room;
      const names=locale==="zh-CN"?chineseSeats:seats;
      try{
        sessionStorage.removeItem("runset.nextStyle");
        if(style) sessionStorage.setItem("runset.nextStyle",JSON.stringify({style,name,at:Date.now()}));
      }catch{/* Optional display preference */}
      onStart(name,bots,difficulty,{coach,target,classicRounds,turnSeconds},names.map((_,i)=>names[(i+first)%3]).slice(0,bots));
    }}>{t("Play favourite table")} · {room.name} →</button>}
    {!!board.length && <details onToggle={e=>setPreview(e.currentTarget.open)}>
      <summary>{t("Preview saved table")} · {board.length}</summary>
      {preview && <div className="room-felt" role="region" tabIndex={0} aria-label={t("Preview saved table")}>
        {board.map(m => {
          const info = inspectMeld(m.tiles);
          const caption = t(info.valid ? `${info.kind} · ${info.points} pts` : "Needs fixing");
          return <div key={m.id} className="room-meld" data-incomplete={!info.valid || undefined}>
            <strong>{caption}</strong>
            <TileArt ids={info.ordered}/>
            {info.ordered.map(id => info.jokerColors[id] &&
              <span key={id}>{t(`Joker represents ${info.jokerColors[id]} ${info.values[id]}`)}</span>
            )}
          </div>;
        })}
      </div>}
    </details>}
    {!!recent.length && <details onToggle={e=>{if(e.currentTarget.open)setHistory(readRoundHistory())}}>
      <summary>{t("Recent results")} · {name}</summary>
      <p>{t("Rounds won")} · {wins.length} / {recent.length}</p>
      {!!wins.length && <p>★ {t("Best score for this name in recent local rounds")} · +{Math.max(...wins.map(r=>r.players[r.winner].score))}</p>}
    </details>}
  </div>;
}
