import { test, expect } from "@playwright/test";
import { landscapePosition } from "../e2e/helpers/landscape";
import { translator } from "../src/i18n/translate";
import messages from "../src/i18n/zh-CN";

for (const locale of ["en","zh-CN"]) test(locale+" tabletop keeps saved moves through zoom, Classic and rotation", async ({page}) => {
  const t = locale === "en" ? (s:string)=>s : translator(messages);
  const state=landscapePosition(false,3);
  delete state.turnSeconds;
  delete state.deadline;
  state.players.slice(1).forEach((p,i)=>p.name=["Juniper","Atlas","Cleo"][i]);
  await page.setViewportSize({width:1366,height:900});
  await page.addInitScript(({state,locale})=>{
    localStorage.setItem("runset.language",locale);
    if (!localStorage.getItem("runset.save.v1")) localStorage.setItem("runset.save.v1",JSON.stringify(state));
  },{state,locale});
  await page.goto("/");
  const button=(s:string)=>page.getByRole("button",{name:t(s),exact:true});
  await button("Continue game →").click();
  const game=page.locator("main.game");
  await expect(game).toHaveAttribute("data-tabletop","true");
  const save=()=>page.evaluate(()=>localStorage.getItem("runset.save.v1"));
  const before=await save();
  const area=game.locator(".table");
  const tile=area.locator(".tile").first();
  const initial=(await tile.boundingBox())!.width;
  const bounds=(await area.boundingBox())!;
  for (const side of ["west","east"]) {
    const seat=(await game.locator('[data-seat="'+side+'"]').boundingBox())!;
    expect(side==="west" ? seat.x+seat.width<=bounds.x : seat.x>=bounds.x+bounds.width).toBe(true);
    expect(seat.y+seat.height).toBeLessThanOrEqual(900);
  }
  const menu=game.locator(".more-actions > summary");
  await menu.click();
  await game.locator(".board-guide summary").click();
  await expect(game.locator(".board-guide p").first()).toHaveText(t("Tap a tile, then tap + under a meld or choose New group or run."));
  await game.locator(".board-guide summary").click();
  await button("Two-row rack").click();
  await expect.poll(()=>game.locator(".rack .tile").evaluateAll(nodes=>new Set(nodes.map(n=>n.getBoundingClientRect().top)).size)).toBe(2);
  await button("Two-row rack").click();
  await game.getByLabel(t("Board zoom")).selectOption("150");
  await expect.poll(async()=> (await tile.boundingBox())!.width).toBeGreaterThan(initial);
  await menu.click();
  await game.locator(".view-picker select").selectOption("wide");
  await expect(game.locator(".strip-seat")).toHaveCount(3);
  await expect(game.locator(".strip-seat").first()).toBeVisible();
  await game.locator(".view-picker select").selectOption("normal");
  await button("Free layout").click();
  const grip=game.locator(".board-handle").first();
  await grip.focus();
  await grip.press("ArrowDown");
  await expect(grip).toBeVisible();
  const layout=()=>page.evaluate(()=>localStorage.getItem("runset.boardPositions.v1"));
  const moved=await layout();
  await grip.click();
  await expect(grip).toHaveAttribute("aria-pressed","true");
  await page.setViewportSize({width:900,height:1366});
  await expect(grip).toHaveCount(0);
  await page.setViewportSize({width:1366,height:900});
  await expect(grip).toHaveAttribute("aria-pressed","false");
  expect(await layout()).toBe(moved);
  await button("Auto arrange").click();
  await menu.click();
  await button("Switch to Classic view").click();
  await expect(button("Free layout")).toHaveCount(0);
  await page.reload();
  await button("Continue game →").click();
  await expect(game).not.toHaveAttribute("data-tabletop","true");
  await menu.click();
  await button("Switch to Tabletop mode").click();
  await menu.click();
  await expect(button("Free layout")).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await expect(button("Free layout")).toBeHidden();
  expect(await save()).toBe(before);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("full inventory stays reachable through landscape, portrait and reload",async({page},info)=>{
  const game=landscapePosition();
  delete game.turnSeconds;
  delete game.deadline;
  delete game.match;
  game.coach=false;
  game.table=Array.from({length:8},(_,i)=>({
    id:"row"+i,tiles:Array.from({length:13},(_,n)=>i*13+n),
  }));
  game.players[0].rack=[104];
  game.players[1].rack=[105];
  game.pool=[];
  game.turnStart=structuredClone({table:game.table,rack:[104]});
  await page.setViewportSize({width:1180,height:820});
  await page.addInitScript(s=>{
    localStorage.setItem("runset.language","zh-CN");
    if(!localStorage.getItem("runset.save.v1")) localStorage.setItem("runset.save.v1",JSON.stringify(s));
  },game);
  await page.goto("/");
  const resume=page.getByRole("button",{name:"继续游戏 →"});
  await resume.click();
  const table=page.locator(".table");
  const save=()=>page.evaluate(()=>localStorage.getItem("runset.save.v1"));
  const before=await save();
  await page.locator(".view-picker select").selectOption("focus");
  const fold=page.locator(".fold-rack");
  await expect(fold).toBeInViewport({ratio:.98});
  await fold.click();
  await expect(page.locator(".rack")).toBeHidden();
  await expect(table.locator(".tile")).toHaveCount(104);
  await page.setViewportSize({width:820,height:1180});
  await expect(page.locator(".rack")).toBeVisible();
  await expect(fold).toHaveCount(0);
  await page.setViewportSize({width:1180,height:820});
  await expect(fold).toHaveAttribute("aria-expanded","false");
  await fold.click();
  await expect(page.locator(".rack .tile")).toBeVisible();
  await page.locator(".focus-felt").click();
  expect(await save()).toBe(before);
  await page.locator(".board-arrange").click();
  for(const [width,height] of [[1180,820],[820,1180],[1180,820]]){
    await page.setViewportSize({width,height});
    await expect(page.locator(".board-handle")).toHaveCount(width>height?8:0);
    await expect(table.locator(".tile")).toHaveCount(104);
    await expect.poll(()=>table.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    await expect.poll(()=>table.locator(".meld").evaluateAll(melds=>melds.every((m,i)=>{
      const a=m.getBoundingClientRect();
      return melds.slice(i+1).every(other=>{
        const b=other.getBoundingClientRect();
        return b.bottom<=a.top || b.top>=a.bottom || b.left>=a.right || b.right<=a.left;
      });
    }))).toBe(true);
    await table.locator(".tile").last().scrollIntoViewIfNeeded();
    await expect(table.locator(".tile").last()).toBeInViewport();
    await page.screenshot({path:info.outputPath("inventory-"+width+".png")});
  }
  await page.reload();await resume.click();
  expect(await save()).toBe(before);
  await expect(page.locator(".rack .tile")).toHaveCount(1);
  await expect(page.locator(".table .tile")).toHaveCount(104);
});
