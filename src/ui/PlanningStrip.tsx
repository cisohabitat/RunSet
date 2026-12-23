import { useEffect, useState } from "react";
import { inspectMeld } from "../engine/meld";
import { useI18n } from "../i18n/I18n";
import { TileArt } from "./TileFace";

export function PlanningStrip({ rack, selected, clear, play, visible, close }:{
  rack:number[]; selected:number[]; clear:()=>void; play:(ids:number[])=>void;
  visible:boolean; close:()=>void;
}){
  const {t}=useI18n();
  const [plans,setPlans]=useState<number[][]>([]);
  useEffect(()=>{
    setPlans(groups=>groups.filter(group=>group.every(id=>rack.includes(id))));
  },[rack]);
  if(!visible) return null;
  const reserved=plans.flat();
  const canAdd=selected.length>0 && selected.every(id=>rack.includes(id) && !reserved.includes(id));
  return <section className="planning-strip" aria-label={t("Planning area")}>
    <button className="secondary" disabled={!canAdd} onClick={()=>{
      setPlans([...plans,[...selected]]);
      clear();
    }}>{t("Plan selected")}</button>
    <div className="plan-scroll">
      {!plans.length && <span>{t("Select rack tiles to plan. Only Place moves them to the table.")}</span>}
      {plans.map(group=>{
        const info=inspectMeld(group);
        const remove=()=>setPlans(plans.filter(plan=>plan!==group));
        return <div className="plan-group" key={group.join(",")}>
          <TileArt ids={info.ordered}/>
          <span>{info.valid ? "✓ "+info.points : t("Needs fixing")}</span>
          <button className="secondary" onClick={()=>{play(group); remove();}}>{t("Place")}</button>
          <button className="text-button" onClick={remove}>{t("Remove plan")}</button>
        </div>;
      })}
    </div>
    <button className="text-button" disabled={!plans.length} onClick={()=>setPlans([])}>{t("Clear plans")}</button>
    <button className="text-button" onClick={close}>{t("Collapse")}</button>
  </section>;
}
