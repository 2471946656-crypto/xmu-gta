// python3 tools/slot --budget 2800,1500,480 node tests/interaction-prompts.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const server = await createServer({ server: { host: "127.0.0.1", open: false } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || (process.platform === "win32" ? "msedge" : "chrome"),
    args: ["--enable-gpu"],
  });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => document.querySelector("footer")?.innerText.includes("WASD"));
  const results = await page.evaluate(async () => {
    const { world } = await import("/src/world.ts");
    const press = code => {
      for (const type of ["keydown", "keyup"]) {
        window.dispatchEvent(new KeyboardEvent(type, { code }));
      }
    };
    const save = () => {
      press("KeyK");
      return JSON.parse(localStorage.getItem("jingxian1"));
    };
    const base = { ...save(), status: 3 };
    // Seed only this temporary browser context. Use the game's actual L/F/K handlers.
    async function attempt(x, z, bx, bz, ride = false) {
      localStorage.setItem("jingxian1", JSON.stringify({ ...base, x, z, bx, bz, ride }));
      press("KeyL");
      await new Promise(requestAnimationFrame);
      const offered = document.querySelector("footer").textContent.includes("借用凤凰");
      press("KeyF");
      const state = save();
      return { offered, riding: state.ride, x: state.x };
    }
    const far = await attempt(10.82, -68.8, 10.82, -71.6);
    const near = await attempt(10.82, -69.1, 10.82, -71.6);
    // The direct segment cuts across the corner of the east gate's plinth.
    const corner = await attempt(9, 3.25, 9.85, 1.75);
    const parked = await attempt(10.7, 0, 9.77, 0);
    const car = world.children.find(o => o.userData.ready && o.position.x > 0);
    const occupied = await attempt(1, car.position.z, car.position.x, car.position.z);
    const exit = await attempt(1, car.position.z, 1, car.position.z, true);
    const trapped = await attempt(car.position.x, car.position.z, car.position.x, car.position.z, true);
    const clear = await attempt(10.82, -71.6, 10.82, -71.6, true);
    async function handoff(distance) {
      const people = [[11.35, -37 + distance], ...base.people.slice(1)];
      localStorage.setItem("jingxian1", JSON.stringify({
        ...base, x: 11.35, z: -37, helper: 0, status: 1, people,
      }));
      press("KeyL");
      await new Promise(requestAnimationFrame);
      const offered = document.querySelector("footer").textContent.startsWith("E");
      press("KeyE");
      return { offered, status: save().status };
    }
    const waiting = await handoff(4);
    const arrived = await handoff(2);
    return { far, near, corner, parked, occupied, exit, trapped, clear, waiting, arrived };
  });
  console.log(results);
  assert.deepEqual(errors, []);
  const { far, near, corner, parked, occupied, exit, trapped, clear } = results;
  for (const sample of [far, corner, occupied]) {
    assert.ok(!sample.offered && !sample.riding, "Inaccessible bike should not be offered or mounted");
  }
  for (const sample of [near, parked]) {
    assert.ok(sample.offered && sample.riding, "Reachable bike should remain usable");
  }
  assert.ok(!exit.riding && exit.x < 1, "Dismount on the side away from traffic");
  assert.ok(trapped.riding, "Stay mounted when both exits are obstructed");
  assert.ok(!clear.riding && clear.x > 10.82, "Use the usual side when clear");
  assert.deepEqual(results.waiting, { offered: false, status: 1 });
  assert.deepEqual(results.arrived, { offered: true, status: 2 });
} finally {
  await browser?.close();
  await server.close();
}
