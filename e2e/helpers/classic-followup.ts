import {expect,type Page,type BrowserContext,type TestInfo,type Locator} from "@playwright/test";
import {newGame,reducer,type GameState} from "../../src/engine/game";
import {validSave} from "../../src/lib/storage";
import {translator} from "../../src/i18n/translate";
import messages from "../../src/i18n/zh-CN";

function position(rack:number[],table:GameState["table"]=[],opened=false) {
  const s=newGame("阿明",1,"easy",42);
  s.players.sort((a,b)=>Number(!!a.bot)-Number(!!b.bot));s.current=0;
  s.players[0].rack=[...rack];s.players[0].melded=opened;s.table=structuredClone(table);
  s.turnStart={rack:[...rack],table:structuredClone(table)};
  const used=new Set([...rack,...table.flatMap(m=>m.tiles)]),rest=Array.from({length:106},(_,i)=>i).filter(i=>!used.has(i));
  s.players[1].rack=rest.splice(0,14);s.pool=rest;
  expect(validSave(s)).toBe(true);return s;
}
export async function verifyClassicFollowup(page:Page,context:BrowserContext,info:TestInfo,locale:"en"|"zh-CN",offline:boolean) {
  const t=locale==="en"?(s:string)=>s:translator(messages),now=Date.now(),errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.clock.install({time:now});await page.clock.setFixedTime(now);
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:locale==="en"?"light":"dark"});
  await page.addInitScript(locale=>{
    localStorage.setItem("runset.language",locale);localStorage.setItem("runset.reading",String(locale==="zh-CN"));
    localStorage.setItem("runset.muted","true");localStorage.setItem("runset.simpleHome","false");localStorage.setItem("runset.pace","5000");
  },locale);
  const b=(name:string)=>page.getByRole("button",{name:t(name),exact:true});
  const activate=async(el:Locator)=>{
    await el.scrollIntoViewIfNeeded();
    await expect.poll(()=>el.evaluate(el=>{
      const r=el.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    })).toBe(true);
    if(info.project.name==="firefox-desktop")await el.click();else await el.tap();
  };
  const state=async():Promise<GameState>=>page.evaluate(()=>JSON.parse(localStorage.getItem("runset.save.v1")!));
  const home=()=>activate(page.locator(".site-header").getByRole("button",{name:t("Home"),exact:true}));
  const load=async(s:GameState)=>{
    expect(validSave(s)).toBe(true);
    await page.evaluate(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),s);await page.reload();
    await activate(b(s.phase==="over"?"View results →":"Continue game →"));
  };
  const move=async(ids:number[],target=-1)=>{
    for(const id of ids)await activate(page.locator(`main.game [data-tile-id="${id}"]`));
    await activate(target<0?page.locator("main.game .new-meld"):page.locator("main.game .meld-target").nth(target));
    await expect(page.locator("main.game [data-tile-id][aria-pressed=true]")).toHaveCount(0);
  };
  await page.goto("/");
  if(offline){await expect(page.getByRole("status").filter({hasText:t("Ready offline")})).toBeVisible();await context.setOffline(true);}

  // The final native Pass must not award a win while an opening exists.
  let source=position([9,35,61,0]);source.players[1].rack.push(...source.pool.splice(0));source.passes=1;
  await load(source);await activate(page.getByRole("button",{name:`${t("Pass")} ↓`,exact:true}));
  await expect.poll(async()=>({phase:(await state()).phase,passes:(await state()).passes,notice:(await state()).notice})).toEqual({phase:"playing",passes:0,notice:"Legal play remains. The game continues."});
  expect((await state()).table).toEqual([]);expect(validSave(await state())).toBe(true);await home();

  // Synthetic full-inventory rule-state: both unopened racks are below 30.
  const table=Array.from({length:8},(_,i)=>({id:`r${i}`,tiles:Array.from({length:13},(_,n)=>i===0&&n===4?104:i===0&&n===11?105:i*13+n)}));
  source=position([4],table);source.passes=1;await load(source);await activate(page.getByRole("button",{name:`${t("Pass")} ↓`,exact:true}));
  await expect.poll(async()=>(await state()).phase).toBe("over");
  expect((await state()).blockedVerified).toBe(true);expect(validSave(await state())).toBe(true);
  await expect(page.locator(".round-summary").first()).toContainText(t("The pool is empty and no player can play. The game has ended."));

  source=position([4,35,61,0],[{id:"wild",tiles:[3,104,5]},{id:"old",tiles:[30,31,32,33,34]}],true);
  await load(source);await move([4],0);await move([104],1);
  await expect(page.locator(".status-line")).toContainText(t("Reuse a retrieved joker in a new group or run this turn."));
  await activate(b("Reset turn"));await move([4],0);await move([30,31,104]);
  await expect(page.locator(".status-line .warning")).toHaveCount(0);
  await activate(b("End turn →"));await expect.poll(async()=>(await state()).players[0].rack).toEqual([35,61,0]);await home();

  source=position([9,35,61,0]);source.turnSeconds=60;source.deadline=now+60000;
  await load(source);await move([9,35,61]);
  const expectedDraft=reducer(source,{type:"move",ids:[9,35,61],target:"new",at:now});
  await expect.poll(state).toEqual(expectedDraft);
  await expect(page.locator(".game .save-indicator")).toHaveText(t("Saved"));
  const draft=await state();
  await page.clock.pauseAt(new Date(now+1000));await page.clock.setFixedTime(now+60000);
  await activate(b("Reset turn"));
  await expect.poll(async()=>(await state()).players[0].rack).toEqual([0,source.pool[0]]);
  const expired=await state();expect(expired.table).toEqual(draft.table);expect(expired.players[0].melded).toBe(true);expect(expired.history).toEqual([]);expect(validSave(expired)).toBe(true);
  await page.clock.runFor(501);expect(await state()).toEqual(expired);await page.clock.resume();await home();

  // Select the real setup option, then play two constructed near-win games,
  // retaining the actual first-game history across the real next-game deal.
  await activate(b("New game →"));
  await activate(page.getByText(t("More game options"),{exact:true}));
  await page.locator("#match-length").selectOption("-1");await page.locator("#turn-timer").selectOption("0");
  await activate(page.locator(".setup button[type=submit]"));
  await activate(b("Start new game"));
  await expect.poll(async()=>(await state()).match?.classicRounds).toBe(1);
  source=position([9,35,61]);source.match={target:0,classicRounds:1,round:1,totals:[0,0],rounds:[]};
  await load(source);await move([9,35,61]);await activate(b("End turn →"));
  await expect(page.locator(".match-scores")).toContainText(t("Games won: 1"));
  await activate(b("Deal game 2 →"));
  await expect.poll(async()=>(await state()).match?.round).toBe(2);
  const dealt=await state();expect(validSave(dealt)).toBe(true);expect(dealt.players.every(p=>p.rack.length===14)).toBe(true);
  source=position([9,35,61]);source.match=dealt.match;
  await load(source);await move([9,35,61]);await activate(b("End turn →"));
  await expect(page.locator(".match-scores")).toContainText(t("Games won: 2"));
  await expect(b("Deal game 3 →")).toHaveCount(0);
  await expect.poll(async()=>(await state()).match?.rounds.length).toBe(2);
  const completed=await state();expect(completed.match?.rounds).toHaveLength(2);expect(validSave(completed)).toBe(true);
  await page.reload();await activate(b("View results →"));expect(await state()).toEqual(completed);expect(errors).toEqual([]);
}
