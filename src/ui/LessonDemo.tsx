import {useRef,useState} from "react";
import {useI18n} from "../i18n/I18n";
import type {Lesson} from "../engine/practice";
import {TileArt} from "./TileFace";
import "./LessonDemo.css";

type Example={start:number[][];finish:number[][];why:string};
const group=[9,35,61],run=[0,1,2];
function example(lesson:Lesson,step:number):Example{
  if(lesson==="jokers") return {start:[[3,104,5],[4,30,56]],finish:[[3,4,5],[104,30,56]],why:"Red 5 takes the joker’s place. Use the joker again immediately with the two other fives."};
  if(lesson==="rearrange") return {start:[[0,1,2,3,4],[5,6]],finish:[run,[3,4,5,6]],why:"Leave three tiles in the first run. The second run starts at red 4."};
  if(step===0) return {start:group.map(id=>[id]),finish:[group],why:"Three different colours, all tens. This group earns 30 points."};
  if(step===1) return {start:run.map(id=>[id]),finish:[run],why:"One colour, with no gaps. The numbers go up by one."};
  if(step===6) return {start:[group,run,[12]],finish:[group,run],why:"The single 13 cannot stand alone. Reset puts it back on your rack without a penalty."};
  if(step===4 || step===5) return {start:[group,run],finish:[group,run],why:"Drawing adds a hidden tile to the player’s rack and ends the turn. The table stays the same."};
  return {start:[group,run],finish:[group,run],why:"The tens earn 30 points and the run earns 6. Both are complete, so you can end the turn."};
}
export function LessonDemo({lesson,step}:{lesson:Lesson;step:number}){
  const {t}=useI18n();
  const ref=useRef<HTMLDialogElement>(null);
  const [after,setAfter]=useState(false);
  const demo=example(lesson,step);
  return <>
    <button className="text-button" onClick={()=>{setAfter(false);ref.current?.showModal();}}>{t("Show me this step")}</button>
    <dialog ref={ref} className="lesson-demo" aria-label={t("Show me this step")}>
      <button className="text-button" onClick={()=>ref.current?.close()}>{t("Back to practice")}</button>
      <div aria-live="polite">
        <h2>{t(after?"After move":"Before move")}</h2>
        <div className="demo-rows">{(after?demo.finish:demo.start).map((ids,i)=><TileArt key={i} ids={ids}/>)}</div>
        <p>{t(demo.why)}</p>
      </div>
      <button className="secondary" onClick={()=>setAfter(!after)}>{t(after?"Before move":"Show result")}</button>
    </dialog>
  </>;
}
