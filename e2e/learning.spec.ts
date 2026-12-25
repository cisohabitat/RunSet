import {translator} from "../src/i18n/translate";
import messages from "../src/i18n/zh-CN";
import { test, expect } from "@playwright/test";
test("practice gives immediate corrections and highlights the destination", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/");
  await page.getByRole("button", { name: "Learn to play" }).click();
  await page
    .getByRole("button", { name: "red 13", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "For this step" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /New group or run/ }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "This exercise uses" }),
  ).toBeVisible();
  await expect(page.locator(".table .tile")).toHaveCount(0);
  await expect(page.locator(".new-meld[data-coach-target=true]")).toBeVisible();
  for (const name of ["red 10", "blue 10", "orange 10"])
    await page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("button", { name: /New group or run/ }).click();
  await expect(page.getByRole("heading", { name: "Make a run" })).toBeVisible();
});
test("a completed lesson leads to a coached real game and explainable hints", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Learn to play" }).click();
  await page.getByRole("button", { name: "Rearranging", exact: true }).click();
  for (const name of ["red 4", "red 5", "red 6", "red 7"])
    await page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("button", { name: /New group or run/ }).click();
  await page
    .getByRole("button", { name: "Play against one Easy opponent" })
    .click();
  await expect(page.getByLabel("First real game guidance")).toBeVisible();
  await page.getByRole("button", { name: "Got it — hide coaching" }).click();
  await expect(page.getByLabel("First real game guidance")).toHaveCount(0);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.evaluate(async () => {
    const { practiceGame } = await import("/src/engine/practice.ts");
    localStorage.setItem(
      "runset.save.v1",
      JSON.stringify({ ...practiceGame(), coach: true }),
    );
  });
  await page.reload();
  await page.getByRole("button", { name: "Continue game" }).click();
  await page.getByRole("button", { name: "Show a possible move" }).click();
  await expect(page.getByText("Why this works", { exact: true })).toBeVisible();
  await page.getByText("Why this works", { exact: true }).click();
  await expect(page.locator(".hint-reasons li")).not.toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Place hint", exact: true }),
  ).toBeVisible();
});

for(const locale of ["en","zh-CN"] as const)
test(`${locale}: worked examples explain the opening, joker and split without playing`,async({page})=>{
  const t=locale==="en"?(s:string)=>s:translator(messages);
  await page.addInitScript(language=>localStorage.setItem("runset.language",language),locale);
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  const click=(name:string)=>page.getByRole("button",{name:t(name),exact:true}).click();
  await page.getByRole("button",{name:t("Learn to play")}).click();
  for(const [lesson,count] of [["Basics",1],["Jokers",2],["Rearranging",2]] as const){
    if(lesson!=="Basics")await click(lesson);
    const board=page.locator(".table");
    const before=await board.innerText();
    await click("Show me this step");
    await click("Show result");
    expect(await page.locator(".lesson-demo").evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await expect(page.locator(".lesson-demo .tile-demo")).toHaveCount(count);
    if(lesson==="Jokers"){
      await expect(page.locator(".lesson-demo .demo-rack .tile")).toHaveCount(2);
      await expect(page.locator(".lesson-demo .demo-rows:first-of-type .tile").last()).toHaveClass(/joker/);
    }
    await click("Back to practice");
    expect(await board.innerText()).toBe(before);
    if(lesson==="Jokers"){
      await page.locator('.rack [data-tile-id="4"]').click();
      await page.locator("[data-meld-id=practice-wild] .meld-target").click();
      await click("Show me this step");
      await expect(page.locator(".lesson-demo .demo-rack .tile")).toHaveCount(2);
      await click("Show result");
      await expect(page.locator(".lesson-demo .demo-rack")).toHaveCount(0);
      await expect(page.locator(".lesson-demo .tile-demo").last().locator(".tile")).toHaveCount(3);
      await click("Back to practice");
    }
  }
});
