import {afterEach,expect,it,vi} from "vitest";
import {readRoom,weekStart} from "./room";
import {newGame} from "../engine/game";
import {nameFreshComputers} from "./gameSettings";
afterEach(()=>vi.unstubAllGlobals());
it("ignores invalid presets and tolerates denied storage",()=>{
  const valid={name:"Lin",badge:"🐼",first:2,bots:2,difficulty:"hard",coach:true,target:200,turnSeconds:0};
  for(const patch of [{first:4},{badge:"x"},{classicRounds:1},{turnSeconds:-10},{bots:"1"},{name:" "}]){
    vi.stubGlobal("localStorage",{getItem:()=>JSON.stringify({...valid,...patch})});
    expect(readRoom()).toBeUndefined();
  }
  vi.stubGlobal("localStorage",{getItem:()=>{throw Error();}});
  expect(readRoom()).toBeUndefined();
});
it("starts a fresh local week at midnight on Monday",()=>{
  expect(weekStart(new Date(2026,0,4,23,59))).toBe(new Date(2025,11,29).getTime());
  expect(weekStart(new Date(2026,0,5,0,1))).toBe(new Date(2026,0,5).getTime());
});
it("retains the human and every dealt rack for a custom opponent order",()=>{
  for(let seed=1;seed<=12;seed++){
    const s=newGame("Lin",2,"easy",seed);
    const named=nameFreshComputers(s,"zh-CN",["电脑老陈","电脑阿明"]);
    expect(named.players.map(p=>p.rack)).toEqual(s.players.map(p=>p.rack));
    expect(named.players.find(p=>!p.bot)?.name).toBe("Lin");
    expect(named.players.filter(p=>p.bot).map(p=>p.name)).toEqual(["电脑老陈","电脑阿明"]);
  }
});
