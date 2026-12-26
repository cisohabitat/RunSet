import AxeBuilder from "@axe-core/playwright";
import { mockSpeech } from "./helpers/speech";
import { test, expect } from "@playwright/test";
import { landscapePosition, lateTabletopPosition } from "./helpers/landscape";

test.use({hasTouch:true});

test("tabletop moves whole melds visually and plays a tile on free felt", async ({page}) => {
  const game = landscapePosition();
  delete game.turnSeconds;
  delete game.deadline;
  await page.setViewportSize({width:1440,height:960});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),game);
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  const saved = ()=>page.evaluate(()=>localStorage.getItem("runset.save.v1"));
  const before=await saved();
  await page.getByRole("button",{name:"Free layout"}).click();
  await expect(page.locator(".seat-backs i")).toHaveCount(game.players[1].rack.length);
  const startRack=page.locator(".rack .tile");
  await startRack.nth(2).dragTo(startRack.first());
  await expect(startRack.first()).toHaveAttribute("data-tile-id","5");
  expect(await saved()).toBe(before);
  const grip=page.locator(".board-handle").first();
  const first=(await grip.boundingBox())!;
  const area=(await page.locator(".melds").boundingBox())!;
  const drag=async(x:number,y:number,toX:number,toY:number)=>{
    await page.mouse.move(x,y);await page.mouse.down();
    await page.mouse.move(toX,toY,{steps:10});await page.mouse.up();
  };
  await drag(first.x+20,first.y+20,area.x+200,area.y+222);
  await expect.poll(async()=> (await grip.boundingBox())!.y).toBeGreaterThan(first.y+100);
  await grip.focus();
  const left=(await grip.boundingBox())!.x;
  await grip.press("ArrowRight");
  await expect.poll(async()=> (await grip.boundingBox())!.x).toBeGreaterThan(left);
  await grip.click();
  await page.mouse.click(area.x+400,area.y+250);
  await expect(grip).toHaveAttribute("aria-pressed","false");
  expect(await saved()).toBe(before);
  const placed=await grip.boundingBox();
  await page.getByRole("button",{name:"Tidy table"}).click();
  await expect(grip).toHaveCount(0);
  await page.getByRole("button",{name:"Restore layout"}).click();
  await expect.poll(async()=> (await grip.boundingBox())?.x).toBe(placed!.x);
  await page.reload();
  await page.getByRole("button",{name:"Continue game →"}).click();
  await expect.poll(async()=> (await grip.boundingBox())?.x).toBe(placed!.x);
  await expect.poll(async()=> (await grip.boundingBox())?.y).toBe(placed!.y);
  const tile=(await page.locator('.rack [data-tile-id="3"]').boundingBox())!;
  const red=(await page.locator('.table [data-tile-id="2"]').boundingBox())!;
  await page.mouse.move(tile.x+20,tile.y+20); await page.mouse.down();
  await page.mouse.move(red.x+20,red.y+20,{steps:5});
  await expect(page.locator('.board-preview[data-result="complete"] .tile')).toHaveCount(4);
  await expect(page.locator("[data-drag-fit]").first()).toBeVisible();
  await page.mouse.move(1,1); await page.mouse.up();
  await expect(page.locator(".board-preview")).toHaveCount(0);
  await drag(tile.x+20,tile.y+20,area.x+600,area.y+224);
  await expect(page.locator('.table [data-tile-id="3"]')).toBeVisible();
  await expect.poll(async()=>JSON.parse((await saved())!).history?.length).toBe(1);
  const touch=await page.context().newCDPSession(page);
  const send=(type:"touchStart"|"touchMove"|"touchEnd",x:number,y:number)=>
    touch.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y}]});
  const next=(await page.locator('.rack [data-tile-id="4"]').boundingBox())!;
  const dest=(await page.locator('.table [data-tile-id="3"]').boundingBox())!;
  await send("touchStart",next.x+18,next.y+18);
  await page.waitForTimeout(350);
  await send("touchMove",dest.x+18,dest.y+18);
  await send("touchEnd",0,0);
  await expect(page.locator('.meld:has([data-tile-id="3"]) [data-tile-id="4"]')).toBeVisible();
  await page.getByRole("button",{name:"Undo move"}).click();
  await expect(page.locator('.rack [data-tile-id="4"]')).toBeVisible();
  await page.getByRole("button",{name:"Auto arrange"}).click();
  await page.getByRole("button",{name:"Undo move"}).click();
  await expect(page.locator('.rack [data-tile-id="3"]')).toBeVisible();
});

test("quick touch swipes scroll the Free rack without changing order", async ({page})=>{
  const game=landscapePosition(true);
  await page.setViewportSize({width:1024,height:768});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),game);
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  await page.locator(".view-picker select").selectOption("wide");
  await page.locator(".board-arrange").click();
  const rack=page.locator(".rack-tiles");
  const order=()=>rack.locator(".tile").evaluateAll(xs=>xs.map(x=>x.getAttribute("data-tile-id")));
  const before=await order();
  const {x,y}= (await rack.locator(".tile").nth(7).boundingBox())!;
  const cdp=await page.context().newCDPSession(page);
  for (const type of ["touchStart","touchMove","touchEnd"] as const)
    await cdp.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x:x+(type==="touchStart"?15:-165),y:y+20}]});
  await expect.poll(()=>rack.evaluate(r=>r.scrollLeft)).toBeGreaterThan(100);
  expect(await order()).toEqual(before);
});

test("简易桌面 keeps next steps visible across a reload", async ({page})=>{
  await mockSpeech(page,{voices:[{lang:"zh-CN",localService:true}]});
  await page.setViewportSize({width:1024,height:768});
  await page.addInitScript(game=>{
    localStorage.setItem("runset.language","zh-CN");
    localStorage.setItem("runset.reading","true");
    localStorage.setItem("runset.save.v1", JSON.stringify(game));
  },landscapePosition());
  await page.goto("/");
  const resume=page.getByRole("button",{name:"继续游戏 →"});
  await resume.click();
  await page.locator(".more-actions > summary").click();
  await page.getByLabel("牌面数字").selectOption("largest");
  await page.getByRole("button",{name:"简易桌面"}).click();
  await page.reload();
  await resume.click();
  await expect(page.locator(".game")).toHaveAttribute("data-digits","largest");
  await page.getByRole("button",{name:"听一听提示"}).click();
  expect(await page.evaluate(()=>(window as any).__speech.spoken[0].lang)).toBe("zh-CN");
  await page.locator(".help-step > summary").click();
  await page.getByLabel("语速").selectOption("0.75");
  await page.locator(".companion").getByRole("button",{name:"听一听提示"}).click();
  const spoken=await page.evaluate(()=>(window as any).__speech.spoken.at(-1));
  expect(spoken.rate).toBe(.75);
  expect(spoken.text).toContain("轮到你啦");
  await page.evaluate(()=>(window as any).__speech.active.onend());
  const cues=page.getByLabel("本局语音提醒");
  await expect(cues).toHaveValue("off");
  await cues.selectOption("tips");
  await expect.poll(()=>page.evaluate(()=>(window as any).__speech.spoken.length)).toBe(3);
  await cues.selectOption("off");
  await page.locator(".help-step > summary").click();
  await expect(page.locator(".game[data-guided] .status-line")).toContainText("轮到你出牌");
  await expect(page.locator(".primary-actions")).toBeInViewport({ratio:0.98});
  await expect(page.locator(".board-arrange")).toHaveCount(0);
  await page.locator(".more-actions > summary").click();
  await page.getByRole("button",{name:"简易桌面"}).click();
  await expect(page.locator(".board-arrange")).toBeVisible();
});

for (const [locale,width,height] of [["zh-CN",1024,768],["en",1440,900]] as const)
  test(locale+" crowded tabletop preserves 20 melds and 30 rack tiles through rotation", async ({page})=>{
    await page.setViewportSize({width,height});
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.addInitScript(({game,locale})=>{
      localStorage.setItem("runset.language",locale);
      localStorage.setItem("runset.reading",String(locale==="zh-CN"));
      localStorage.setItem("runset.save.v1",JSON.stringify(game));
    },{game:lateTabletopPosition(),locale});
    await page.goto("/");
    await page.getByRole("button",{name:/继续游戏 →|Continue game →/}).click();
    const saved=()=>page.evaluate(()=>localStorage.getItem("runset.save.v1"));
    const before=await saved();
    const actions=page.locator(".primary-actions");
    await expect(actions).toBeInViewport({ratio:0.98});
    await page.locator(".mini-overview").click();
    await expect(page.locator("dialog.table-overview")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".more-actions")).not.toHaveAttribute("open","");
    if(height>=850) await expect(page.locator(".rack")).toHaveAttribute("data-rows","2");
    await page.locator(".board-arrange").click();
    const grips=page.locator(".board-handle");
    await expect(grips).toHaveCount(20);
    await page.locator(".view-picker select").selectOption("wide");
    const table=page.locator(".table");
    await table.evaluate(el=>el.scrollTop=el.scrollHeight);
    await expect(page.locator(".strip-seat").first()).toBeInViewport({ratio:0.95});
    await expect(grips.last()).toBeInViewport();
    await expect(actions).toBeInViewport({ratio:0.98});
    await page.setViewportSize({width:height,height:width});
    await expect(grips).toHaveCount(0);
    await page.setViewportSize({width,height});
    await expect(grips).toHaveCount(20);
    await expect.poll(()=>page.locator(".table .meld").evaluateAll(nodes=>{
      const boxes=nodes.map(n=>n.getBoundingClientRect());
      return boxes.every((a,i)=>boxes.slice(i+1).every(b=>
        a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top));
    })).toBe(true);
    await expect(table.locator(".tile")).toHaveCount(60);
    await expect(page.locator(".rack .tile")).toHaveCount(30);
    expect(await saved()).toBe(before);
  });

test("inspect a tile and split a six-tile run with one Undo",async({page})=>{
  const game=landscapePosition();
  game.table[0].tiles.push(...game.players[0].rack.splice(0,3));
  game.turnStart=structuredClone({table:game.table,rack:game.players[0].rack});
  await page.setViewportSize({width:1366,height:900});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),game);
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  await page.locator(".rack .tile").first().dblclick();
  await expect(page.locator(".tile-lens")).toBeVisible();
  await page.locator('.table [data-tile-id="3"]').click();
  await expect(page.locator(".split-preview")).toHaveText("1 2 3 │ 4 5 6");
  await page.getByRole("button",{name:"Split run here"}).click();
  await expect(page.locator(".meld")).toHaveCount(7);
  await page.getByRole("button",{name:"Undo move"}).click();
  await expect(page.locator(".meld")).toHaveCount(6);
});

test("private plans survive collapse and only Place changes the game",async({page})=>{
  await page.setViewportSize({width:1180,height:820});
  const game=landscapePosition();
  delete game.turnSeconds;
  delete game.deadline;
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),game);
  await page.goto("/");
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  await button("Continue game →").click();
  const saved=()=>page.evaluate(()=>localStorage.getItem("runset.save.v1"));
  const before=await saved();
  const open=async()=>{
    await page.locator(".more-actions > summary").click();
    await button("Planning area").click();
  };
  await open();
  await button("Rack ideas").click();
  await expect(page.locator(".plan-scroll")).toContainText("Table meld 1");
  await button("Pin pair").first().click();
  await expect(page.locator(".plan-group .tile")).toHaveCount(2);
  await button("Remove plan").click();
  expect(await saved()).toEqual(before);
  for(const id of [3,4,5]) await page.locator(`.rack [data-tile-id="${id}"]`).click();
  await page.locator(".board-arrange").click();
  const tile=page.locator('.rack [data-tile-id="3"]');
  await tile.dragTo(page.locator(".plan-scroll"));
  await expect(page.locator(".plan-group .tile")).toHaveCount(3);
  await page.locator("[data-plan-id]").dragTo(tile);
  await expect(page.locator(".plan-group")).toHaveCount(0);
  for(const id of [3,4,5]) await page.locator(`.rack [data-tile-id="${id}"]`).click();
  await button("Plan selected").click();
  await button("Collapse").click();
  await open();
  await expect(page.locator(".plan-group .tile")).toHaveCount(3);
  expect(await saved()).toBe(before);
  await button("Place").click();
  await expect(page.locator(".meld")).toHaveCount(7);
  await expect(page.locator(".plan-group")).toHaveCount(0);
  await button("Undo move").click();
  await expect(page.locator(".rack .tile")).toHaveCount(13);
});

test("all five table finishes are distinct and the choice survives reload",async({page})=>{
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),landscapePosition());
  await page.goto("/");
  const resume=page.getByRole("button",{name:"Continue game →"});
  await resume.click();
  await page.locator(".more-actions > summary").click();
  await page.getByRole("button",{name:"Low power mode"}).click();
  await expect(page.locator(".game")).toHaveAttribute("data-low-power","true");
  const finishes=new Set<string>();
  for(const theme of ["Classic Club","Imperial Jade","Midnight","Tea House","High Clarity"]){
    await page.getByLabel("Table theme").selectOption(theme);
    for(const area of [".rack-tiles",".meld-tiles"]){
      const face=page.locator(area+" .tile").first();
      await expect(face).toHaveCSS("background-color",/^rgb\(25[0-5], 2[4-5][0-9], 2[3-5][0-9]\)$/);
    }
    await expect(page.locator(".table .tile").first()).toHaveCSS("animation-name","none");
    await expect(page.locator(".table .tile").first()).toBeInViewport();
    const result=await new AxeBuilder({page}).include(".game > .table").analyze();
    expect(result.violations.map(v=>[v.id,v.nodes[0].failureSummary]),theme).toEqual([]);
    finishes.add(await page.locator(".table").evaluate(el=>getComputedStyle(el).background));
  }
  expect(finishes.size).toBe(5);
  await page.reload();
  await resume.click();
  await expect(page.locator(".game")).toHaveAttribute("data-felt","High Clarity");
});

test("90 tiles reuse one drag preview and interruption leaves the draft intact",async({page})=>{
  const game=lateTabletopPosition();
  for(const base of [0,26,52,78]) for(const start of [16,19]){
    const tiles=[0,1,2].map(i=>base+start+i);
    game.table.push({id:"extra-"+(base+start),tiles});
  }
  for(const base of [0,26]) game.table.push({id:"last-"+base,tiles:[22,23,24].map(n=>base+n)});
  const used=new Set(game.table.flatMap(m=>m.tiles));
  game.pool=Array.from({length:106},(_,i)=>i).filter(id=>!used.has(id));
  game.players.forEach((p,i)=>p.rack=game.pool.splice(0,i?2:8));
  game.turnStart=structuredClone({table:game.table,rack:game.players[0].rack});
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),game);
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  await page.locator(".board-arrange").click();
  await expect(page.locator(".table .tile")).toHaveCount(90);
  const saved=()=>page.evaluate(()=>localStorage.getItem("runset.save.v1"));
  const before=await saved();
  const rack=(await page.locator(".rack .tile").first().boundingBox())!;
  const target=(await page.locator(".table .tile").first().boundingBox())!;
  await page.mouse.move(rack.x+20,rack.y+20);
  await page.mouse.down();
  await page.mouse.move(target.x+15,target.y+30,{steps:12});
  const tray=page.locator(".board-preview .meld-tiles");
  await expect(tray).toBeVisible();
  await tray.evaluate(el=>el.setAttribute("data-original","yes"));
  await page.mouse.move(target.x+35,target.y+30,{steps:12});
  await expect(tray).toHaveAttribute("data-original","yes");
  await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
  await page.mouse.up();
  await expect(page.locator(".board-preview,.board-ghost,.lifting")).toHaveCount(0);
  expect(await saved()).toBe(before);
  await page.locator(".rack .tile").first().click();
  await expect(page.locator(".rack .tile").first()).toHaveAttribute("aria-pressed","true");
});

test("opponent draws animate a face-down back across a turn change",async({page})=>{
  const game=landscapePosition();
  game.pool.push(...game.players[1].rack.splice(1));
  await page.setViewportSize({width:1180,height:820});
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.addInitScript(s=>{
    localStorage.setItem("runset.save.v1",JSON.stringify(s));
    const animate=HTMLElement.prototype.animate;
    HTMLElement.prototype.animate=function(...args){
      if(this.classList.contains("seat-play"))
        document.documentElement.dataset.flight=this.outerHTML;
      return animate.apply(this,args);
    };
  },game);
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  await page.locator(".primary-actions button").first().click();
  await expect(page.locator("html")).toHaveAttribute("data-flight",/seat-play/,{timeout:10000});
  expect(await page.locator("html").getAttribute("data-flight")).not.toContain("data-tile-id");
  await page.getByRole("button",{name:"Last move"}).click();
  await expect(page.locator(".last-copy")).toContainText("Public table unchanged");
  const before=await page.evaluate(()=>localStorage.getItem("runset.save.v1"));
  await page.getByRole("button",{name:"Replay move"}).click();
  await expect(page.locator(".replay-steps .tile-demo")).toHaveCount(6);
  await page.getByRole("button",{name:"Show result"}).click();
  await expect(page.locator(".replay-steps")).toContainText("After move");
  expect(await page.evaluate(()=>localStorage.getItem("runset.save.v1"))).toBe(before);
  await expect(page.locator(".opponent[data-near-win]")).toHaveCount(1);
});

test("a two-finger pinch zooms the board without selecting tiles",async({page})=>{
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),landscapePosition());
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  const box=(await page.locator(".table").boundingBox())!;
  const cdp=await page.context().newCDPSession(page);
  for(const type of ["touchStart","touchMove","touchEnd"] as const){
    const offset=type==="touchStart"?60:100;
    await cdp.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:
      [-1,1].map((dir,id)=>({id,x:box.x+box.width/2+dir*offset,y:box.y+box.height/2}))});
  }
  await expect(page.locator(".game")).toHaveAttribute("data-board-zoom","125");
  await expect(page.locator(".tile.selected")).toHaveCount(0);
});

test("Focus keeps the rack and actions while expanding the felt",async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  const game=landscapePosition(false,3);
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),game);
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  await page.locator(".view-picker select").selectOption("focus");
  await expect(page.locator(".strip-seat")).toHaveCount(3);
  await expect(page.locator(".primary-actions")).toBeInViewport({ratio:.98});
  const area=await page.locator(".table").evaluate(t=>t.clientWidth*t.clientHeight/innerWidth/innerHeight);
  await expect(page.locator(".board-arrange")).toBeHidden();
  expect(area).toBeGreaterThan(.75);
  await page.getByRole("button",{name:"Hide rack"}).click();
  await expect(page.locator(".rack")).toBeHidden();
  expect(await page.locator(".table").evaluate(t=>t.clientWidth*t.clientHeight/innerWidth/innerHeight)).toBeGreaterThan(area+.04);
  await page.getByRole("button",{name:"Show rack"}).click();
  await page.getByRole("button",{name:"Hide turn controls"}).click();
  await expect(page.locator(".action-bar")).toBeHidden();
  await expect(page.getByRole("button",{name:"Show turn controls"})).toBeInViewport();
  await page.locator(".rack .tile").first().click();
  await expect(page.locator(".action-bar")).toBeVisible();
  await expect(page.locator(".tile-actions")).toBeInViewport();
  await page.locator(".tile-actions .text-button").click();
  await expect(page.locator(".tile-actions")).toHaveCount(0);
  await expect(page.locator(".rack")).toBeVisible();
  await page.getByRole("button",{name:"Exit focus"}).click();
  await expect(page.locator(".view-picker select")).toHaveValue("normal");
});

test("rack groups, gaps, locks and three rows change only layout",async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),landscapePosition());
  await page.goto("/");
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  await button("Continue game →").click();
  const saved=()=>page.evaluate(()=>localStorage.getItem("runset.save.v1"));
  const before=await saved();
  await page.locator(".more-actions > summary").click();
  await button("Group sets first").click();
  await button("Group runs and sets").click();
  await page.getByLabel("Rack rows").selectOption("3");
  await expect.poll(()=>page.locator(".rack .tile").evaluateAll(nodes=>new Set(nodes.map(n=>n.getBoundingClientRect().top)).size)).toBe(3);
  await expect(page.locator(".rack .tile[data-gap]").first()).toBeVisible();
  await button("Lock rack order").click();
  await expect(button("Group runs and sets")).toBeDisabled();
  expect(await saved()).toBe(before);
});

test("pinch retains an edit and a two-finger felt tap undoes it",async({page})=>{
  await page.setViewportSize({width:1440,height:960});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),landscapePosition());
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  await page.locator('.rack [data-tile-id="3"]').click();
  await page.locator(".meld-target").first().click();
  const edit=page.locator('.table [data-tile-id="3"]');
  await expect(edit).toBeVisible();
  const cdp=await page.context().newCDPSession(page);
  const points=async()=>page.locator(".table").evaluate(el=>{
    const box=el.getBoundingClientRect();
    for(let y=box.bottom-25;y>box.top;y-=20){
      const pair=[0,1].map(id=>({id,x:box.left+200+id*120,y}));
      if(pair.every(p=>document.elementFromPoint(p.x,p.y)?.matches(".table,.melds"))) return pair;
    }
    throw Error("No empty felt");
  });
  const blank=(await points())[0];
  await page.mouse.dblclick(blank.x,blank.y);
  await expect(page.locator(".game")).toHaveAttribute("data-board-zoom","fit");
  const again=(await points())[0];
  await page.mouse.dblclick(again.x,again.y);
  await expect(page.locator(".game")).toHaveAttribute("data-board-zoom","100");
  for(const zoom of [true,false]){
    const touchPoints=await points();
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints});
    if(zoom) await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:touchPoints.map(p=>({...p,x:p.x+p.id*80}))});
    await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await expect(edit).toHaveCount(zoom?1:0);
  }
});

test("music is opt-in and levels remain independent",async({page})=>{
  await page.goto("/");
  await page.getByRole("button",{name:"Settings",exact:true}).click();
  await page.locator(".mix summary").click();
  const music=page.getByLabel("Background music");
  await expect(music).not.toBeChecked();
  await music.check();
  await page.getByLabel("Effects volume").fill("22");
  await page.getByLabel("Music volume").fill("41");
  await page.getByLabel("Voice volume").fill("78");
  await music.uncheck();
  expect(await page.evaluate(()=>["effects","music","voice"].map(k=>localStorage.getItem("runset."+k+"Level"))))
    .toEqual(["0.22","0.41","0.78"]);
});

test("fit twenty melds in iPad Focus and restore preferred zoom",async({page})=>{
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),lateTabletopPosition());
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  await page.locator(".view-picker select").selectOption("focus");
  const menu=page.locator(".more-actions > summary");
  await menu.click();
  await page.getByLabel("Board zoom").selectOption("150");
  const fit=page.getByRole("button",{name:"Fit entire table"});
  await fit.click();
  await expect(page.locator(".meld").last()).toBeInViewport({ratio:.99});
  await expect(page.locator(".table .tile").first()).toHaveCSS("min-width","44px");
  await menu.click(); await fit.click();
  await expect(page.locator(".game")).toHaveAttribute("data-board-zoom","150");
});

test("rack suggestions survive reload and batch placement is one undo",async({page})=>{
  const game=landscapePosition();
  game.players[0].melded=false;
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),game);
  await page.goto("/");
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  const open=async()=>{
    await click("Continue game →");
    await page.locator(".more-actions > summary").click();
    await click("Planning area");
  };
  await open();
  await click("Suggest groups");
  await expect(page.locator(".plan-group")).toHaveCount(2);
  await page.reload(); await open();
  await expect(page.locator(".plan-scroll strong")).toContainText("91 / 30");
  await click("Free layout");
  await page.getByRole("button",{name:"Place all"}).dragTo(page.locator(".table"));
  await expect(page.locator(".meld")).toHaveCount(8);
  await click("Undo move");
  await expect(page.locator(".meld")).toHaveCount(6);
});

test("extra guidance offers one safe destination and draw can be cancelled",async({page})=>{
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),landscapePosition());
  await page.goto("/");
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  await button("Continue game →").click();
  const menu=page.locator(".more-actions > summary");
  await menu.click();
  await page.getByLabel("Assistance level").selectOption("extra");
  await button("Confirm before drawing").click();
  await menu.click();
  await page.locator('.rack [data-tile-id="3"]').click();
  await button("Add to meld 1").click();
  await button("Draw a tile ↓").click();
  await button("Cancel").click();
  await expect(page.locator('.table [data-tile-id="3"]')).toHaveCount(1);
  await expect(page.locator(".assist-row > details > summary")).toBeInViewport();
  await page.locator(".assist-row > details > summary").click();
  await expect(page.locator(".turn-lesson [aria-current]")).toHaveText("Check and end your turn");
  await page.getByText("See and hear an example").click();
  await expect(page.locator(".worked-example .tile-demo")).toHaveCount(2);
  await expect(page.locator(".worked-example")).toContainText("Add red 4");
  await button("Try on a practice copy").click();
  await expect(page.locator("dialog").first()).toBeVisible();
});

test("assigned joker displays its number and accessible colour",async({page})=>{
  const game=landscapePosition();
  const rack=game.players[0].rack;
  rack[rack.indexOf(104)]=game.table[0].tiles.splice(1,1,104)[0];
  game.turnStart=structuredClone({rack,table:game.table});
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),game);
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  const joker=page.getByRole("button",{name:"Joker representing red 2"});
  await expect(joker).toHaveAttribute("data-wild-value","2");
  await expect(joker.locator(".tile-foot")).toHaveText("red 2");
});

test("a player can restore a favourite without changing the game",async({page})=>{
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),landscapePosition());
  await page.goto("/");
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  await click("Continue game →");
  const saved=()=>page.evaluate(()=>localStorage.getItem("runset.save.v1"));
  const before=await saved();
  await page.locator(".more-actions > summary").click();
  await page.getByLabel("Table theme").selectOption("Imperial Jade");
  await page.locator(".table-profile summary").click();
  await click("Save favourite");
  await page.getByLabel("Table theme").selectOption("Midnight");
  await click("Restore favourite");
  await expect(page.getByLabel("Table theme")).toHaveValue("Imperial Jade");
  await click("Remove favourite");
  await expect(page.getByText("Favourite removed")).toBeVisible();
  expect(await saved()).toBe(before);
});

test("interface presets keep the deal and difficulty intact",async({page})=>{
  const game=landscapePosition();
  game.players[0].melded=false;
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),game);
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  const saved=()=>page.evaluate(()=>localStorage.getItem("runset.save.v1"));
  const before=await saved();
  for(const name of ["Easy","Expert","Classic"]){
    await page.locator(".more-actions > summary").click();
    const panel=page.locator(".preset-list");
    if(!await panel.evaluate(el=>(el as HTMLDetailsElement).open)) await panel.locator("summary").click();
    await panel.getByRole("button",{name:new RegExp(name+" interface")}).click();
    if(name==="Easy") await expect(page.locator(".turn-status-copy")).toContainText("Still needed 30");
    if(name==="Expert") await expect(page.locator(".focus-felt")).toBeVisible();
    if(name==="Classic") await expect(page.locator(".view-picker select")).toHaveValue("normal");
    expect(await saved()).toBe(before);
  }
});

test("game room restores a local preset and seats the chosen opponent",async({page})=>{
  await page.setViewportSize({width:1180,height:820});
  await page.goto("/");
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  await click("New game →");
  await page.locator("#name").fill("Lin");
  await page.getByText("More game options",{exact:true}).click();
  await page.getByText("My game room",{exact:true}).click();
  await page.getByLabel("First opponent").selectOption("2");
  await page.getByLabel("Playing style").selectOption("easy");
  await expect(page.locator("#turn-timer")).toHaveValue("0");
  await page.getByLabel("Profile picture").selectOption("🐼");
  await click("Save game setup");
  await page.reload();
  await click("New game →");
  await page.getByText("More game options",{exact:true}).click();
  await page.getByText("My game room",{exact:true}).click();
  await click("Restore game setup · 🐼 Lin");
  await expect(page.locator("#name")).toHaveValue("Lin");
  await expect(page.getByLabel("Playing style")).toHaveValue("easy");
  await page.getByRole("button",{name:/Deal the tiles/}).click();
  await expect(page.locator(".game")).toHaveAttribute("data-assisted","true");
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("runset.save.v1")??"null")?.players.find((p:{bot:string|null})=>p.bot).name)).toBe("Cleo");
});

test("Free layout recognises a loose pair and then a run at the felt edge",async({page})=>{
  await page.setViewportSize({width:1440,height:960});
  const game=landscapePosition();
  delete game.turnSeconds; delete game.deadline;
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),game);
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  await page.getByRole("button",{name:"Free layout"}).click();
  const rack=(id:number)=>page.locator('.rack [data-tile-id="'+id+'"]');
  await rack(3).dragTo(page.locator(".melds"),{targetPosition:{x:540,y:235}});
  const draft=page.locator('.meld:has([data-tile-id="3"])');
  for(const id of [4,5]){
    const box=(await draft.boundingBox())!;
    await rack(id).hover(); await page.mouse.down();
    await page.mouse.move(box.x+box.width+8,box.y+18,{steps:6});
    await expect(page.locator(".board-preview")).toHaveAttribute("data-result",id===4?"pair":"complete");
    await page.mouse.up();
    await expect(draft.locator(".tile")).toHaveCount(id-2);
  }
  await page.getByRole("button",{name:"Undo move"}).click();
  await expect(draft.locator(".tile")).toHaveCount(2);
});

test("pinned rack tiles stay together through grouping and unpin",async({page})=>{
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),landscapePosition());
  await page.goto("/");
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  await click("Continue game →");
  for(const id of [6,7]) await page.locator('.rack [data-tile-id="'+id+'"]').click();
  await page.locator(".more-actions > summary").click();
  await click("Pin selected at front");
  await click("Group runs and sets");
  await expect(page.locator(".rack .tile").first()).toHaveAttribute("data-tile-id","6");
  await expect(page.locator(".rack .tile").nth(1)).toHaveAttribute("data-tile-id","7");
  await expect(page.locator(".rack .tile").nth(2)).toHaveAttribute("data-gap","true");
  await click("Unpin rack tiles");
  await expect(page.locator(".rack [data-pinned]")).toHaveCount(0);
});

test("Free layout reserves automatic positions across a new turn and fills a vacancy",async({page})=>{
  const game=landscapePosition();
  delete game.turnSeconds; delete game.deadline;
  await page.setViewportSize({width:1440,height:960});
  await page.addInitScript(s=>{if(!localStorage.getItem("runset.save.v1"))localStorage.setItem("runset.save.v1",JSON.stringify(s));},game);
  await page.goto("/");
  const resume=page.getByRole("button",{name:"Continue game →"});
  await resume.click();
  await page.getByRole("button",{name:"Free layout"}).click();
  const positions=()=>page.locator(".meld").evaluateAll(cards=>Object.fromEntries(cards.map(el=>{
    const card=el as HTMLElement;return [card.dataset.meldId,[card.style.left,card.style.top]];
  })));
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("runset.boardPositions.v1")!).points.length)).toBe(6);
  const original=await positions();
  game.turn+=2;
  game.table.reverse();
  game.table.at(-1)!.id="replacement";
  game.turnStart.table=structuredClone(game.table);
  await page.evaluate(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),game);
  await page.reload();await resume.click();
  const expected={...original,replacement:original["red-run"]};
  delete (expected as Record<string,unknown>)["red-run"];
  await expect.poll(positions).toEqual(expected);
});

test("a reverse sweep selects a rack run and places it with one drag",async({page})=>{
  await page.setViewportSize({width:1440,height:960});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),landscapePosition());
  await page.goto("/");
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  await click("Continue game →");await click("Free layout");await click("Sweep select");
  const tiles=page.locator(".rack .tile");
  await tiles.nth(2).dragTo(tiles.first());
  await expect(page.locator('.rack .tile[aria-pressed="true"]')).toHaveCount(3);
  await tiles.first().dragTo(page.locator(".melds"),{targetPosition:{x:510,y:240}});
  await expect(page.locator(".table .tile")).toHaveCount(21);
  await click("Undo move");
  await expect(tiles).toHaveCount(13);
});

test("Chinese crowded touch sweep cancels cleanly and can select a table sequence",async({page})=>{
  const game=lateTabletopPosition();
  delete game.turnSeconds; delete game.deadline;
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>{
    localStorage.setItem("runset.language","zh-CN");
    if(!localStorage.getItem("runset.save.v1"))localStorage.setItem("runset.save.v1",JSON.stringify(s));
  },game);
  await page.goto("/");
  const resume=page.getByRole("button",{name:"继续游戏 →"});
  await resume.click();
  const save=()=>page.evaluate(()=>localStorage.getItem("runset.save.v1"));
  const before=await save();
  await page.locator(".board-arrange").click();
  await page.locator(".sweep-control").click();
  const row=page.locator(".meld").first().locator(".tile");
  const cdp=await page.context().newCDPSession(page);
  for(const finish of ["touchCancel","touchEnd"] as const){
    for(const [i,type] of ["touchStart","touchMove"].entries()){
      const r=(await row.nth(i*2).boundingBox())!;
      await cdp.send("Input.dispatchTouchEvent",{type:type as "touchStart"|"touchMove",touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]});
    }
    await expect(page.locator("[data-swept]")).toHaveCount(3);
    await cdp.send("Input.dispatchTouchEvent",{type:finish,touchPoints:[]});
    await expect(page.locator("[data-swept]")).toHaveCount(0);
    await expect(page.locator('.table .tile[aria-pressed="true"]')).toHaveCount(finish==="touchEnd"?3:0);
    expect(await save()).toBe(before);
  }
  await page.reload();await resume.click();
  await expect(page.locator(".board-handle")).toHaveCount(20);
  expect(await save()).toBe(before);
});

test("tabletop redo restores a draft and a different move clears the branch",async({page})=>{
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),landscapePosition());
  await page.goto("/");
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  await click("Continue game →");
  const play=async(id:number)=>{
    await page.locator('.rack [data-tile-id="'+id+'"]').click();
    await page.locator(".new-meld").click();
  };
  await play(3);await play(4);
  await click("Undo move");await click("Undo move");
  await click("Redo move");await click("Redo move");
  await expect(page.locator(".meld")).toHaveCount(8);
  await click("Undo move");await play(5);
  await expect(page.getByRole("button",{name:"Redo move"})).toHaveCount(0);
  await expect(page.locator('.rack [data-tile-id="4"]')).toBeVisible();
});

test("Mandarin examples stop when Help closes or a new reminder starts", async ({page}) => {
  await mockSpeech(page);
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(game => {
    localStorage.setItem("runset.simpleTable","true");
    localStorage.setItem("runset.language","zh-CN");
    localStorage.setItem("runset.save.v1",JSON.stringify(game));
    // Hold the clip open until the player stops it.
    const Native = window.Audio;
    (window as any).Audio = function(src:string) {
      const audio = new Native(src);
      if (src?.includes("/audio/")) {
        audio.play = async () => { (window as any).__playingClip = src; };
        audio.pause = () => { (window as any).__playingClip = null; };
      }
      return audio;
    };
  },landscapePosition());
  await page.goto("/");
  await page.getByRole("button",{name:"继续游戏 →"}).click();
  const help=page.locator(".help-step > summary");
  await help.click();
  const example=page.locator(".companion details");
  await example.locator("summary").click();
  await example.locator(".voice-picker select").selectOption("recorded");
  const play=example.locator(".read-aloud-actions button").first();
  const playing=()=>page.evaluate(()=>(window as any).__playingClip);
  await play.click();
  await expect.poll(playing).toContain("-zh-CN.mp3");
  await help.click();
  await expect.poll(playing).toBeNull();
  await help.click();
  await play.click();
  await expect.poll(playing).toContain("-zh-CN.mp3");
  await page.locator(".companion > .narration-choice").getByRole("button",{name:"听一听提示"}).click();
  await expect.poll(playing).toBeNull();
  await expect(page.locator(".companion [data-reading=true]")).toHaveCount(1);
  await help.click();
  await expect.poll(()=>page.evaluate(()=>(window as any).__speech.active)).toBeNull();
});

test("turn tips wait for a selection to finish and stop on page exit", async ({page})=>{
  await mockSpeech(page);
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(game=>{
    localStorage.setItem("runset.simpleTable","true");
    localStorage.setItem("runset.save.v1",JSON.stringify(game));
  },landscapePosition());
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  const help=page.locator(".help-step > summary");
  await help.click();
  await page.getByLabel("Spoken cues this game").selectOption("tips");
  const spoken=()=>page.evaluate(()=>(window as any).__speech.spoken.length);
  await expect.poll(spoken).toBe(1);
  await help.click();
  const sound=async(enabled:boolean)=>{
    await page.getByRole("button",{name:"Settings",exact:true}).click();
    await page.getByLabel("Sound effects",{exact:true}).setChecked(enabled);
    await page.locator(".settings-heading").getByRole("button",{name:"Done"}).click();
  };
  await sound(false);
  expect(await page.evaluate(()=>(window as any).__speech.active)).toBeNull();
  await sound(true);
  const tile=(id:number)=>page.locator(`.rack [data-tile-id="${id}"]`);
  await tile(3).click();
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+1000));
  await page.locator(".new-meld").click();
  await tile(4).click();
  await expect(tile(4)).toHaveAttribute("aria-pressed","true");
  // Wait beyond the unfinished-play cue delay while still choosing tiles.
  await page.clock.runFor(1500);
  expect(await spoken()).toBe(1);
  await tile(4).click();
  await page.clock.runFor(1500);
  await expect.poll(spoken).toBe(2);
  await page.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
  expect(await page.evaluate(()=>(window as any).__speech.active)).toBeNull();
});

test("Free layout cancels a pending move on rotation and a live drag on resize", async ({page})=>{
  const game=landscapePosition();
  delete game.turnSeconds;
  delete game.deadline;
  const landscape={width:1180,height:820};
  await page.setViewportSize(landscape);
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),game);
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  await page.getByRole("button",{name:"Free layout"}).click();
  const handle=page.locator(".board-handle").first();
  const tile=page.locator('.rack [data-tile-id="3"]');
  const snapshot=()=>page.evaluate(()=>[
    localStorage.getItem("runset.save.v1"),
    localStorage.getItem("runset.boardPositions.v1"),
  ]);
  await handle.press("ArrowRight");
  const before=await snapshot();
  const position=()=>handle.evaluate(el=>el.closest<HTMLElement>(".meld")!.style.left);
  const original=await position();
  await tile.click();
  await handle.click();
  await expect(handle).toHaveAttribute("aria-pressed","true");
  await page.setViewportSize({width:820,height:1180});
  await expect(handle).toHaveCount(0);
  await page.setViewportSize(landscape);
  await expect(handle).toHaveAttribute("aria-pressed","false");
  await expect(tile).toHaveAttribute("aria-pressed","true");
  await expect.poll(position).toBe(original);
  await tile.click();
  const from=(await tile.boundingBox())!;
  const to=(await page.locator('.table [data-tile-id="2"]').boundingBox())!;
  await page.mouse.move(from.x+15,from.y+20);
  await page.mouse.down();
  await page.mouse.move(to.x+15,to.y+20,{steps:5});
  await expect(page.locator(".board-preview")).toBeVisible();
  await page.setViewportSize({width:1150,height:820});
  await expect(page.locator(".board-preview,.board-ghost,.lifting,[data-drag-fit]")).toHaveCount(0);
  await page.mouse.up();
  await expect(tile).toHaveAttribute("aria-pressed","false");
  await page.setViewportSize(landscape);
  await expect.poll(position).toBe(original);
  expect(await snapshot()).toEqual(before);
  await tile.click();
  await expect(tile).toHaveAttribute("aria-pressed","true");
});

test("Free layout restores a hand-placed draft on Redo without leaving stale slots", async ({page})=>{
  const game=landscapePosition();
  delete game.turnSeconds;
  delete game.deadline;
  await page.setViewportSize({width:1440,height:960});
  await page.addInitScript(s=>{
    if(!localStorage.getItem("runset.save.v1")) localStorage.setItem("runset.save.v1",JSON.stringify(s));
  },game);
  await page.goto("/");
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  await click("Continue game →");
  await click("Free layout");
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("runset.boardPositions.v1")!).points);
  const play=async()=>{
    await page.locator('.rack [data-tile-id="3"]').click();
    await page.locator(".new-meld").click();
  };
  await play();
  const draft=page.locator('.meld:has([data-tile-id="3"])');
  const position=()=>draft.evaluate(el=>[(el as HTMLElement).style.left,(el as HTMLElement).style.top]);
  await expect.poll(saved).toHaveLength(7);
  const automatic=await position();
  const grip=draft.locator(".board-handle");
  await grip.press("Shift+ArrowDown");
  await grip.press("Shift+ArrowDown");
  const placed=await position();
  expect(placed).not.toEqual(automatic);
  const points=await saved();
  await click("Undo move");
  await expect(draft).toHaveCount(0);
  await expect.poll(saved).toHaveLength(6);
  await click("Redo move");
  await expect.poll(position).toEqual(placed);
  expect(await saved()).toEqual(points);
  await click("Undo move");
  await play();
  await expect.poll(position).toEqual(automatic);
  await expect(page.getByRole("button",{name:"Redo move"})).toHaveCount(0);
  await grip.press("Shift+ArrowDown");
  await grip.press("Shift+ArrowDown");
  await expect.poll(position).toEqual(placed);
  // A merge removes the draft. Undo must restore it without reverting a later layout edit.
  await draft.locator(".tile").first().click();
  await page.locator('[data-meld-id="red-run"] .meld-target').click();
  await expect(page.locator(".meld")).toHaveCount(6);
  const tens=page.locator('[data-meld-id="tens"]');
  await tens.locator(".board-handle").press("Shift+ArrowDown");
  const tensPosition=()=>tens.evaluate(el=>(el as HTMLElement).style.top);
  const moved=await tensPosition();
  await click("Undo move");
  await expect(page.locator(".meld")).toHaveCount(7);
  await expect.poll(position).toEqual(placed);
  expect(await tensPosition()).toEqual(moved);
  await click("Redo move");
  await expect(page.locator(".meld")).toHaveCount(6);
  await click("Undo move");
  await expect.poll(position).toEqual(placed);

});

test("Tidy table keeps an explicit zoom change through Restore layout and reload",async({page})=>{
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),landscapePosition());
  await page.goto("/");
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  await click("Continue game →");
  const menu=page.locator(".more-actions > summary");
  const zoom=page.getByLabel("Board zoom");
  await menu.click();
  await zoom.selectOption("150");
  await menu.click();
  await click("Tidy table");
  await menu.click();
  await expect(zoom).toHaveValue("fit");
  expect(await page.evaluate(()=>localStorage.getItem("runset.zoom"))).toBe("150");
  await zoom.selectOption("125");
  await menu.click();
  await click("Restore layout");
  await expect(page.locator(".game")).toHaveAttribute("data-board-zoom","125");
  await page.reload();
  await click("Continue game →");
  await expect(page.locator(".game")).toHaveAttribute("data-board-zoom","125");
});

test("Escape cancels Free layout gestures before exiting Focus",async({page})=>{
  await page.setViewportSize({width:1440,height:960});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),landscapePosition());
  await page.goto("/");
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  await click("Continue game →");
  await click("Free layout");
  const view=page.locator(".view-picker select");
  await view.selectOption("focus");
  const saved=()=>page.evaluate(()=>localStorage.getItem("runset.save.v1"));
  const before=await saved();
  const handle=page.locator(".board-handle").first();
  await handle.click();
  await expect(handle).toHaveAttribute("aria-pressed","true");
  await page.keyboard.press("Escape");
  await expect(handle).toHaveAttribute("aria-pressed","false");
  await expect(view).toHaveValue("focus");
  const tile=page.locator('.rack [data-tile-id="3"]');
  await tile.click();
  const a=(await tile.boundingBox())!;
  const b=(await page.locator('.table [data-tile-id="2"]').boundingBox())!;
  await page.mouse.move(a.x+18,a.y+20);
  await page.mouse.down();
  await page.mouse.move(b.x+18,b.y+20,{steps:6});
  await expect(page.locator(".board-preview")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".board-preview,.board-ghost,.lifting")).toHaveCount(0);
  await page.mouse.up();
  await expect(tile).toHaveAttribute("aria-pressed","true");
  expect(await saved()).toBe(before);
  await expect(view).toHaveValue("focus");
  await handle.focus();
  await page.keyboard.press("Escape");
  await expect(view).toHaveValue("normal");
  await click("Sweep select");
  await page.keyboard.press("Escape");
  await expect(page.locator(".sweep-control")).toHaveAttribute("aria-pressed","false");
});

test("Reset restores a removed Free layout run and keeps unrelated positions",async({page})=>{
  const game=landscapePosition();
  delete game.turnSeconds;delete game.deadline;
  await page.setViewportSize({width:1440,height:960});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),game);
  await page.goto("/");
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  await click("Continue game →");
  await click("Free layout");
  const red=page.locator('[data-meld-id="red-run"]');
  const tens=page.locator('[data-meld-id="tens"]');
  const slots=()=>page.evaluate(()=>Object.fromEntries(JSON.parse(localStorage.getItem("runset.boardPositions.v1")!).points));
  await red.locator(".board-handle").press("Shift+ArrowDown");
  await red.locator(".board-handle").press("Shift+ArrowDown");
  const before=await slots();
  for(const id of [0,1,2]) await red.locator('[data-tile-id="'+id+'"]').click();
  await tens.locator(".meld-target").click();
  await expect(red).toHaveCount(0);
  await tens.locator(".board-handle").press("Shift+ArrowRight");
  const moved=await slots();
  expect(moved.tens).not.toEqual(before.tens);
  await click("Reset turn");
  await expect(red.locator(".tile")).toHaveCount(3);
  await expect.poll(slots).toEqual({...before,tens:moved.tens});
  await expect(page.getByRole("button",{name:"Undo move"})).toBeDisabled();
  await expect(page.getByRole("button",{name:"Redo move"})).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("runset.save.v1")!).table)).toEqual(game.table);
});

test("Overview filters joker runs without renumbering the board",async({page})=>{
  const game=landscapePosition();
  game.players[0].rack=game.players[0].rack.filter(id=>id!==104);
  game.table[2].tiles.push(104);
  game.turnStart=structuredClone({table:game.table,rack:game.players[0].rack});
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>localStorage.setItem("runset.save.v1",JSON.stringify(s)),game);
  await page.goto("/");
  await page.getByRole("button",{name:"Continue game →"}).click();
  await page.locator(".more-actions > summary").click();
  await page.getByRole("button",{name:"Table overview",exact:true}).click();
  const filter=page.getByLabel("Show melds");
  await filter.selectOption("group");
  const rows=page.locator(".table-overview li");
  await expect(rows).toHaveCount(2);
  await filter.selectOption("joker");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Find group/run 3");
  await expect(rows).toContainText("Joker");
  await rows.locator("button").click();
  await expect(page.locator('.table [data-tile-id="26"]')).toBeFocused();
});
