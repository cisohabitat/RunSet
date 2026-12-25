import type {GameSettings} from "./gameSettings";
export const badges=["","🌸","🐼","🍊","🍵"];
export const seats=["Juniper","Atlas","Cleo"];
export const chineseSeats=["电脑阿明","电脑小兰","电脑老陈"];
export const roomKey="runset.room.v1";
export type Room=GameSettings & {first:number;badge:string;style?:string};
export function readRoom():Room|undefined{
  try{
    const r=JSON.parse(localStorage.getItem(roomKey)??"null");
    if(r && [undefined,"","classic","easy","expert","saved"].includes(r.style) && typeof r.name==="string" && r.name.trim() && r.name.length<=24 &&
      badges.includes(r.badge) && [1,2,3].includes(r.bots) && [0,1,2].includes(r.first) &&
      ["easy","normal","hard"].includes(r.difficulty) && typeof r.coach==="boolean" &&
      [0,60,120].includes(r.turnSeconds) && [0,100,200,500].includes(r.target) &&
      [undefined,1,2,3].includes(r.classicRounds) && !(r.target && r.classicRounds)) return r;
  }catch{ /* Ignore unavailable or malformed storage. */ }
}
export function weekStart(now:Date){
  const monday=new Date(now);
  monday.setDate(now.getDate()-(now.getDay()+6)%7);
  return monday.setHours(0,0,0,0);
}
