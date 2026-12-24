
import {rackGroups} from "../lib/rackGroups";
import { inspectMeld } from "../engine/meld";
import { useI18n } from "../i18n/I18n";
import { TileArt } from "./TileFace";

export function PlanningStrip({ opening,placeAll,plans,setPlans,rack, selected, clear, play, visible, close }:{
  opening?:number; placeAll?:(()=>void); plans:number[][]; setPlans:(plans:number[][])=>void; rack:number[]; selected:number[]; clear:()=>void; play:(ids:number[])=>void;
  visible:boolean; close:()=>void;
}){
  const {t}=useI18n();
  if(!visible) return null;
  const reserved=plans.flat();
  const suggestions=rackGroups(rack.filter(id=>!reserved.includes(id))).playable;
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
      {!plans.length && <span>{t("Select rack tiles to plan. Only Place moves them to the table.")}</span>}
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
