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
  await game.getByLabel(t("Board zoom")).selectOption("150");
  await expect.poll(async()=> (await tile.boundingBox())!.width).toBeGreaterThan(initial);
  await menu.click();
  await button("Free layout").click();
  const grip=game.locator(".board-handle").first();
  await grip.focus();
  await grip.press("ArrowDown");
  await expect(grip).toBeVisible();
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
