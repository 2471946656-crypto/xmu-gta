import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu", "--use-angle=metal"],
});
const page = await b.newPage({ viewport: { width: 1920, height: 1080 } }),
  k = page.keyboard;
page.on("pageerror", console.error);
const save = async () => {
    await k.press("k");
    return page.evaluate(() => JSON.parse(localStorage.jingxian1));
  },
  wait = (n) => page.waitForTimeout(n);
const run = async (key, n) => {
  await k.down(key);
  await wait(n);
  await k.up(key);
  await wait(500);
};
const shot = async (n) => page.screenshot({ path: "tests/" + n + ".png" });
const start = async () => {
  await page.goto("http://localhost:5187/");
  await page.waitForFunction(() =>
    document.querySelector("footer").innerText.includes("WASD"),
  );
  await k.down("Shift");
  await run("w", 1850);
  await k.up("Shift");
};
try {
  for (let key of ["q", "walk", "e"]) {
    await start();
    if (key !== "walk") await k.press(key);
    await k.down("Shift");
    await run("w", 5300);
    await k.up("Shift");
    let a = await save();
    console.log(key, a.z, a.status, a.helper, a.people);
    assert.equal(a.status, key === "e" ? 1 : 2);
    if (key === "e") {
      await run("s", 1250);
      await k.press("l");
      let r = await save();
      assert.equal(a.helper, r.helper);
      assert.equal(a.z, r.z);
      console.log("resume", r.z, r.lz);
    }
  }
  await k.press("h");
  await k.press("b");
  await shot("rear");
  await k.press("b");
  await k.down("Shift");
  await run("w", 11200);
  await k.up("Shift");
  await k.down("Shift");
  await run("a", 8800);
  await k.up("Shift");
  let a = await save();
  console.log("lateral", a.x, a.z);
  await k.press("v");
  await run("ArrowLeft", 820);
  await shot("close");
  await run("w", 2200);
  a = await save();
  console.log("pushing wall", a.x);
  assert.ok(a.x >= -27);
  await k.press("v");
  await run("ArrowRight", 1540);
  await shot("wall");
} finally {
  await b.close();
}
