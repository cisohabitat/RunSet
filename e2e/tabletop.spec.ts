import { test, expect } from "@playwright/test";
import { landscapePosition } from "./helpers/landscape";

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
  const tile=(await page.locator('.rack [data-tile-id="3"]').boundingBox())!;
  await drag(tile.x+20,tile.y+20,area.x+600,area.y+224);
  await expect(page.locator('.table [data-tile-id="3"]')).toBeVisible();
  await expect.poll(async()=>JSON.parse((await saved())!).history?.length).toBe(1);
  const touch=await page.context().newCDPSession(page);
  const send=(type:"touchStart"|"touchMove"|"touchEnd",x:number,y:number)=>
    touch.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y}]});
  const next=(await page.locator('.rack [data-tile-id="4"]').boundingBox())!;
  const dest=(await page.locator('.table [data-tile-id="3"]').boundingBox())!;
  await send("touchStart",next.x+18,next.y+18);
  await send("touchMove",dest.x+18,dest.y+18);
  await send("touchEnd",0,0);
  await expect(page.locator('.meld:has([data-tile-id="3"]) [data-tile-id="4"]')).toBeVisible();
  await page.getByRole("button",{name:"Undo move"}).click();
  await expect(page.locator('.rack [data-tile-id="4"]')).toBeVisible();
  await page.getByRole("button",{name:"Auto arrange"}).click();
  await page.getByRole("button",{name:"Undo move"}).click();
  await expect(page.locator('.rack [data-tile-id="3"]')).toBeVisible();
});
