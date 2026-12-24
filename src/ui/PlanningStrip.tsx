
import {useState} from "react";
import {rackIdeas} from "../lib/rackIdeas";
import type {Meld} from "../engine/meld";
import {rackGroups} from "../lib/rackGroups";
import { inspectMeld } from "../engine/meld";
import { useI18n } from "../i18n/I18n";
import { TileArt } from "./TileFace";

export function PlanningStrip({ table,opening,placeAll,plans,setPlans,rack, selected, clear, play, visible, close }:{
  table:Meld[]; opening?:number; placeAll?:(()=>void); plans:number[][]; setPlans:(plans:number[][])=>void; rack:number[]; selected:number[]; clear:()=>void; play:(ids:number[])=>void;
  visible:boolean; close:()=>void;
}){
  const {t}=useI18n();
  const [ideas,showIdeas]=useState(false);
  if(!visible) return null;
  const reserved=plans.flat();
  const free=rack.filter(id=>!reserved.includes(id));
  const suggestions=rackGroups(free).playable;
  const advice=ideas?rackIdeas(free,opening===undefined?table:[]):null;
  const points=plans.reduce((sum,g)=>sum+inspectMeld(g).points,opening??0);
  const canAdd=selected.length>0 && selected.every(id=>rack.includes(id) && !reserved.includes(id));
  return <section className="planning-strip" aria-label={t("Planning area")}>
    <button className="secondary" disabled={!canAdd} onClick={()=>{
      setPlans([...plans,[...selected]]);
      clear();
    }}>{t("Plan selected")}</button>
    <div className="plan-scroll">
      <strong>{opening===undefined?t("Planned points"):t("Opening points:")} {points}{opening===undefined?"":" / 30"}</strong>
      <button className="text-button" disabled={!suggestions.length} onClick={()=>{
        setPlans([...plans,...suggestions]); clear();
      }}>{t("Suggest groups")}</button>
      <button className="text-button" aria-pressed={ideas} onClick={()=>showIdeas(!ideas)}>{t("Rack ideas")}</button>
      {advice?.fits.map(({id,index})=><div className="plan-group" key={index}><TileArt ids={[id]}/> → {t("Table meld")} {index}</div>)}
      {advice?.pairs.map(({ids,missing})=><div className="plan-group" key={ids.join("-")}>
        <TileArt ids={ids}/>{t("Needs one of")}<TileArt ids={missing}/>
        <button className="secondary" onClick={()=>{setPlans([...plans,ids]);clear();showIdeas(false);}}>{t("Pin pair")}</button>
      </div>)}
      {advice && !advice.fits.length && !advice.pairs.length && <span>{t("No extra ideas")}</span>}
      {!plans.length && <span>{t("Select rack tiles to plan. Tap Place or drag a plan onto the table in Free layout.")}</span>}
      {plans.map(group=>{
        const info=inspectMeld(group);
        const remove=()=>setPlans(plans.filter(plan=>plan!==group));
        return <div data-incomplete={!info.valid || undefined} className="plan-group" key={group.join(",")}>
          <div data-plan-id={group[0]}><TileArt ids={info.ordered}/></div>
          <span>{info.valid ? "✓ "+info.points : t("Needs fixing")}</span>
          <button className="secondary" onClick={()=>{play(group); remove();}}>{t("Place")}</button>
          <button className="text-button" onClick={remove}>{t("Remove plan")}</button>
        </div>;
      })}
    </div>
    {plans.length>1 && <button className="secondary" data-plan-id={placeAll?"-1":undefined} disabled={!placeAll} onClick={placeAll}>{t("Place all")}</button>}
    <button className="text-button" disabled={!plans.length} onClick={()=>setPlans([])}>{t("Clear plans")}</button>
    <button className="text-button" onClick={close}>{t("Collapse")}</button>
  </section>;
}
