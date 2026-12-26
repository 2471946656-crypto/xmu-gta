import { chromium } from "playwright-core";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-gpu", "--use-angle=metal"],
});
const page = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto("http://localhost:5187");
await page.waitForFunction(() =>
  document.querySelector("footer").innerText.includes("WASD"),
);
console.log(
  await page.evaluate(async () => {
    let { world, renderer } = await import("/src/world.ts"),
      T = await import("/node_modules/.vite/deps/three.js");
    let m = world.getObjectByName("NaiLong");
    return [
      renderer.info.render,
      ...["NaiLong", "Joint_36", "Joint_44", "Joint_51", "Joint_57"].map(
        (name) => {
          let o = m.getObjectByName(name);
          let box = new T.Box3().setFromObject(o, true);
          return [name, box.min.toArray(), box.max.toArray()];
        },
      ),
    ];
  }),
);
await b.close();
