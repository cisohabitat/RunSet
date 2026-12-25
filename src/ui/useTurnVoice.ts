import {useEffect,useRef,useState} from "react";
import {readingVoice,spokenText} from "../lib/speech";
import {level} from "../lib/level";
import {useI18n} from "../i18n/I18n";

export function useTurnVoice(enabled:boolean, turn:string, stage:string, detail:string){
  const {locale,t}=useI18n();
  const [frequency,setFrequency]=useState("off");
  const [unavailable,setUnavailable]=useState(false);
  const said=useRef(new Set<string>());
  const cue=stage==="start"?"turn":frequency==="tips" && (stage==="ready" || stage==="unfinished")?stage:"";
  const copy=cue==="turn"?t("Your turn. Take your time."):
    cue==="ready"?t("Well done! This play is ready."):detail;
  useEffect(()=>{said.current.clear()},[turn]);
  useEffect(()=>{
    setUnavailable(false);
    if(!enabled || frequency==="off" || !cue || said.current.has(cue) || document.hidden) return;
    let current:SpeechSynthesisUtterance|undefined;
    const cancel=()=>{
      clearTimeout(timer);
      if(current){current=undefined;window.speechSynthesis?.cancel()}
    };
    const timer=setTimeout(()=>{
      if(document.hidden || document.querySelector("dialog[open]") || !level("voice")) return;
      try{
        const synth=window.speechSynthesis;
        if(synth?.speaking || document.querySelector("[data-reading=true]")) return;
        const voice=readingVoice(synth.getVoices(),locale,!navigator.onLine);
        if(!voice){setUnavailable(true);return}
        const line=new SpeechSynthesisUtterance(spokenText(copy));
        line.voice=voice; line.lang=voice.lang; line.pitch=1.06; line.volume=level("voice");
        line.rate=.92;
        try{
          const rate=Number(localStorage.getItem("runset.speechRate"));
          if([.75,.92,1.05].includes(rate)) line.rate=rate;
        }catch{/* Default speed */}
        line.onend=()=>{if(current===line) current=undefined};
        line.onerror=()=>{if(current===line){current=undefined;setUnavailable(true)}};
        current=line;
        synth.speak(line);
        said.current.add(cue);
      }catch{current=undefined;setUnavailable(true)}
    },cue==="unfinished"?1200:450);
    document.addEventListener("visibilitychange",cancel);
    window.addEventListener("pagehide",cancel);
    window.addEventListener("runset-listen",cancel);
    return ()=>{
      cancel();
      document.removeEventListener("visibilitychange",cancel);
      window.removeEventListener("pagehide",cancel);
      window.removeEventListener("runset-listen",cancel);
    };
  },[turn,enabled,frequency,locale,copy,cue]);
  return {frequency,setFrequency,unavailable};
}
