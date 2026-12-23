import { useState } from "react";
import { useI18n } from "../i18n/I18n";
import { ReadAloud } from "./ReadAloud";

export function Companion({text}:{text:string}){
  const {t}=useI18n();
  const [rate,setRate]=useState(()=>{
    try {
      const saved=Number(localStorage.getItem("runset.speechRate"));
      if([0.75,0.92,1.05].includes(saved)) return saved;
    } catch { /* Default pace. */ }
    return 0.92;
  });
  return <div className="companion">
    <label>{t("Speech speed")}
      <select value={rate} onChange={e=>{
        setRate(Number(e.target.value));
        try {localStorage.setItem("runset.speechRate",e.target.value);} catch { /* Session only. */ }
      }}>
        <option value={0.75}>{t("Slower speech")}</option>
        <option value={0.92}>{t("Standard")}</option>
        <option value={1.05}>{t("Faster speech")}</option>
      </select>
    </label>
    <ReadAloud text={text} reminder rate={rate}/>
  </div>;
}
