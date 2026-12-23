import {useState} from "react";
import {useI18n} from "../i18n/I18n";
import {level} from "../lib/level";

let music:AudioContext|undefined, master:GainNode|undefined;
let timer:number|undefined;
function stop(){
  clearInterval(timer);
  void music?.close().catch(()=>{});
  music=undefined;
  master=undefined;
  window.removeEventListener("pagehide",stop);
  document.removeEventListener("visibilitychange",visibility);
}
function visibility(){
  if(document.hidden) void music?.suspend().catch(()=>{});
  else void music?.resume().catch(()=>{});
}
function start(){
  try{
    const ctx=new AudioContext();
    music=ctx;
    master=ctx.createGain();
    master.gain.value=level("music");
    master.connect(ctx.destination);
    let bar=0;
    // A quiet four-bar pentatonic figure with a sustained bass note.
    const chords=[[48,64,67,72],[45,60,64,69],[41,60,67,69],[43,62,67,64]];
    const play=()=>{
      if(document.hidden || !master) return;
      const chord=chords[bar++%chords.length];
      chord.forEach((note,i)=>{
        const osc=ctx.createOscillator(), gain=ctx.createGain();
        const t=ctx.currentTime+i*.82;
        osc.frequency.value=440*2**((note-69)/12);
        osc.connect(gain); gain.connect(master!);
        gain.gain.setValueAtTime(0,t);
        gain.gain.linearRampToValueAtTime(.044,t+.16);
        gain.gain.exponentialRampToValueAtTime(.0001,t+(i?2.7:4.6));
        osc.onended=()=>{osc.disconnect();gain.disconnect();};
        osc.start(t); osc.stop(t+5);
      });
    };
    play(); timer=window.setInterval(play,4100);
    window.addEventListener("pagehide",stop);
    document.addEventListener("visibilitychange",visibility);
    return true;
  }catch{stop();return false;}
}
export function AudioMix(){
  const {t}=useI18n();
  const [active,setActive]=useState(!!music);
  const [failed,setFailed]=useState(false);
  return <details className="mix">
    <summary>{t("Music and volume")}</summary>
    <label><input type="checkbox" checked={active} onChange={()=>{
      if(active){stop();setActive(false);}
      else {const ok=start();setActive(ok);setFailed(!ok);}
    }}/>{t("Background music")}</label>
    {failed && <p role="status">{t("Music unavailable")}</p>}
    {(["music","effects","voice"] as const).map((key,i)=>
      <label key={key}>{t(["Music volume","Effects volume","Voice volume"][i])}
        <input type="range" min="0" max="100" defaultValue={level(key)*100}
          onChange={e=>{
            const v=Number(e.currentTarget.value)/100;
            if(key==="music" && master) master.gain.value=v;
            try {localStorage.setItem("runset."+key+"Level",String(v));}catch{/* Optional. */}
          }}/>
      </label>)}
  </details>;
}
