import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu", "--use-angle=metal"],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }),
  k = page.keyboard;
page.on("pageerror", console.error);
const wait = (n) => page.waitForTimeout(n),
  press = (s) => k.press(s),
  hold = async (s, n) => {
    await k.down(s);
    await wait(n);
    await k.up(s);
  };
const state = async () => {
  await press("k");
  let a = await page.evaluate(() => JSON.parse(localStorage.jingxian1));
  console.log(a.z, a.ride, a.status, a.path.length, a.people[0]);
  return a;
};
try {
  await page.goto("http://localhost:4187");
  await page.waitForFunction(() =>
    document.querySelector("footer").innerText.includes("WASD"),
  );
  await k.down("Shift");
  await k.down("w");
  await page.waitForFunction(() =>
    document.querySelector("footer").innerText.includes("箱子"),
  );
  await press("e");
  await page.waitForFunction(() =>
    document.querySelector("aside").innerText.startsWith("↩ 报到点 24 m"),
  );
  await k.up("w");
  await k.up("Shift");
  await wait(600);
  await state();
  await press("f");
  await hold("s", 1600);
  await hold("Space", 320);
  let a = await state();
  assert.ok(a.ride && a.z > -58);
  await k.down("w");
  await page.waitForFunction(() =>
    document.querySelector("aside").innerText.startsWith("↩ 报到点 103 m"),
  );
  await k.up("w");
  await hold("Space", 1220);
  a = await state();
  await press("b");
  await wait(1660);
  await k.down("w");
  await page.waitForFunction(() =>
    /^↩ 报到点 [45] m/.test(document.querySelector("aside").innerText),
  );
  await k.up("w");
  await hold("Space", 1300);
  await press("f");
  const arrived = Date.now();
  a = await state();
  assert.ok(!a.ride);
  await page.waitForFunction(() =>
    /同伴 [012] m/.test(document.querySelector("aside").innerText),
  );
  console.log("wait after dismount", Date.now() - arrived);
  await wait(550);
  await press("e");
  await wait(860);
  await press("e");
  await wait(500);
  assert.equal((await state()).status, 3);
  await page.reload();
  await page.waitForFunction(() =>
    document.querySelector("footer").innerText.includes("WASD"),
  );
  await press("l");
  await wait(400);
  assert.equal((await state()).status, 3);
} finally {
  await browser.close();
}
