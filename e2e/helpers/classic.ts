import {expect,type Page,type BrowserContext,type TestInfo,type Locator} from "@playwright/test";
import {newGame,reducer,type GameState} from "../../src/engine/game";
import {validSave} from "../../src/lib/storage";
import {translator} from "../../src/i18n/translate";
import messages from "../../src/i18n/zh-CN";
import AxeBuilder from "@axe-core/playwright";

function position(rack:number[],table:GameState["table"]=[],melded=false) {
  const s=newGame("阿明",1,"easy",42,{coach:true});
  s.players.sort((a,b)=>Number(!!a.bot)-Number(!!b.bot));s.current=0;
  s.players[0].rack=rack;s.players[0].melded=melded;s.table=structuredClone(table);
  s.turnStart={rack:[...rack],table:structuredClone(table)};
  const used=new Set([...rack,...table.flatMap(m=>m.tiles)]),rest=Array.from({length:106},(_,i)=>i).filter(i=>!used.has(i));
  s.players[1].rack=rest.splice(0,14);s.pool=rest;
  expect(validSave(s)).toBe(true);return s;
}

/** Constructed Classic witnesses; native input, saved reducer results and first-use offline. */
export async function verifyClassic(page:Page,context:BrowserContext,info:TestInfo,locale:"en"|"zh-CN",offline:boolean) {
  const t=locale==="en"?(s:string)=>s:translator(messages),now=Date.now(),errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.clock.install({time:now});await page.clock.setFixedTime(now);
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:locale==="en"?"light":"dark"});
  await page.addInitScript(locale=>{
    localStorage.setItem("runset.language",locale);localStorage.setItem("runset.reading",String(locale==="zh-CN"));
    localStorage.setItem("runset.muted","true");localStorage.setItem("runset.simpleHome","false");
  },locale);
  const b=(name:string)=>page.getByRole("button",{name:t(name),exact:true});
  const activate=async(el:Locator)=>{
    await el.scrollIntoViewIfNeeded();
    await expect.poll(()=>el.evaluate(el=>{const r=el.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));})).toBe(true);
    if(info.project.name==="firefox-desktop")await el.click();else await el.tap();
  };
  await page.goto("/");
  if(offline){await expect(page.getByRole("status").filter({hasText:t("Ready offline")})).toBeVisible();await context.setOffline(true);}
  const state=async():Promise<GameState>=>page.evaluate(()=>JSON.parse(localStorage.getItem("runset.save.v1")!));
  const load=async(s:GameState)=>{
    await page.evaluate(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),s);await page.reload();
    await activate(b(s.phase==="over"?"View results →":"Continue game →"));
  };
  const move=async(ids:number[],target="new")=>{
    for(const id of ids)await activate(page.locator(`main.game [data-tile-id="${id}"]`));
    await activate(target==="new"?page.locator("main.game .new-meld"):page.locator("main.game .meld-target").first());
    await expect(page.locator("main.game [data-tile-id][aria-pressed=true]")).toHaveCount(0);
  };
  let source=position([8,104,105,0]);await load(source);await move([8,104,105]);
  await expect(page.locator(".status-line")).toContainText(t("Opening meld: 30 / 30 points"));
  await expect(page.locator(".status-line .warning")).toHaveCount(0);
  await activate(b("End turn →"));
  await expect.poll(async()=>({rack:(await state()).players[0].rack,opened:(await state()).players[0].melded})).toEqual({rack:[0],opened:true});

  source=position([34,0],[{id:"wild",tiles:[8,104,105]},{id:"anchor",tiles:[38,64,90]}],true);
  await load(source);await move([34],"wild");
  await expect(page.locator(".status-line .warning")).toHaveCount(0);
  await activate(b("End turn →"));await expect.poll(async()=>(await state()).players[0].rack).toEqual([0]);

  source=position([82,35,61,0],[{id:"wild",tiles:[3,104,5]},{id:"fives",tiles:[4,30,56]}],true);
  await load(source);
  await activate(page.locator('main.game .rack [data-tile-id="82"]'));
  await activate(page.locator("main.game .meld-target").nth(1));
  await move([4],"wild");await move([104,35,61]);
  await expect(page.locator(".status-line .warning")).toHaveCount(0);
  await activate(b("End turn →"));await expect.poll(async()=>(await state()).players[0].rack).toEqual([0]);

  const table=Array.from({length:8},(_,i)=>({id:`r${i}`,tiles:Array.from({length:13},(_,n)=>i===0&&n===4?104:i===0&&n===11?105:i*13+n)}));
  let blocked=position([4],table,false);
  for(let i=0;i<2;i++)blocked=reducer(blocked,{type:"draw"});
  expect(validSave(blocked)).toBe(true);await load(blocked);
  await expect.poll(async()=>(await state()).phase).toBe("over");
  blocked=await state();
  await expect(page.locator(".winner-card .round-score strong")).toHaveText("+7");
  await expect(page.locator(".scoreboard article:not(.winner-card) .round-score strong")).toHaveText("-7");
  await expect(page.locator(".winner-calculation")).toContainText("7 = +7");
  await expect(page.getByLabel(t("How scoring works"),{exact:true})).toContainText(t("When nobody can play, each other player loses the difference between their rack value and the lowest rack value. The winner gains those differences."));
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  delete blocked.rules;
  expect(validSave(blocked)).toBe(false);
  delete blocked.blockedVerified;
  expect(validSave(blocked)).toBe(true);
  await load(blocked);
  await expect(page.locator(".winner-card .round-score strong")).toHaveText("+12");
  expect(await state()).toEqual(blocked);

  source=position([9,35,61,0]);source.turnSeconds=60;source.deadline=now+60000;
  await load(source);await move([9,35]);
  await expect(page.getByRole("timer").first()).toContainText(t("draw up to 3"));
  // Hold interval delivery while the native late action crosses the deadline.
  // Otherwise Firefox may correctly expire and disable Reset before its click.
  await page.clock.pauseAt(new Date(now+1000));
  await page.clock.setFixedTime(now+60000);
  // A native late action must process the original deadline before its requested reset.
  await activate(b("Reset turn"));
  await expect.poll(async()=>(await state()).players[0].rack).toEqual([...source.turnStart.rack,...source.pool.slice(0,3)]);
  const expired=await state();expect(expired.table).toEqual(source.turnStart.table);expect(validSave(expired)).toBe(true);
  expect(expired.current).toBe(1);expect(expired.turn).toBe(source.turn+1);
  expect(expired.deadline).toBe(now+120000);expect(expired.history).toEqual([]);
  expect(expired.pool).toEqual(source.pool.slice(3));
  await page.clock.runFor(501);expect(await state()).toEqual(expired);
  // Subsequent lazy-screen loading uses real timers; the deadline check is done.
  await page.clock.resume();
  await activate(page.locator(".site-header").getByRole("button",{name:t("Home"),exact:true}));
  await activate(b("New game →"));
  const options=page.locator(".setup-options");if(!(await options.evaluate(el=>(el as HTMLDetailsElement).open)))await activate(options.locator(":scope > summary"));
  await expect(page.getByLabel(t("Time per turn"),{exact:true})).toHaveValue("60");
  await page.getByLabel(t("Time per turn"),{exact:true}).selectOption("0");
  await expect(page.getByLabel(t("Time per turn"),{exact:true})).toHaveValue("0");
  expect(errors).toEqual([]);
}
