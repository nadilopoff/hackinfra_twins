// Prueba "mesa con mal wifi": bloquea todo lo que no sea localhost, recorre el tour completo y graba video.
// Uso: node offline-tour.js <playwright-core path> <out dir>
const { chromium } = require(process.argv[2]);
const fs = require("fs");
const path = require("path");
const OUT = process.argv[3];
const PAGE_URL = "http://localhost:3100/?tour=1";

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  const ctx = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    recordVideo: { dir: OUT, size: { width: 1366, height: 768 } },
  });
  const blocked = new Set();
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === "localhost" || u.hostname === "127.0.0.1") return route.continue();
    blocked.add(u.hostname);
    return route.abort("internetdisconnected");
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

  const t0 = Date.now();
  await page.goto(PAGE_URL);
  await page.waitForSelector("[role=dialog] h3", { timeout: 15000 });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: path.join(OUT, "offline-paso-1.png") });

  // ¿El mapa dibujó arcos? Contamos píxeles verdes/amarillos/rojos saturados en el canvas del mapa A.
  const mapStats = await page.evaluate(() => {
    const c = document.querySelector(".maplibregl-canvas");
    if (!c) return { canvas: false };
    const tmp = document.createElement("canvas");
    tmp.width = c.width; tmp.height = c.height;
    const g = tmp.getContext("2d");
    g.drawImage(c, 0, 0);
    const d = g.getImageData(0, 0, tmp.width, tmp.height).data;
    let colored = 0, total = 0;
    for (let i = 0; i < d.length; i += 16) {
      total++;
      const [r, gg, b] = [d[i], d[i + 1], d[i + 2]];
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      if (mx > 120 && mx - mn > 80) colored++;
    }
    return { canvas: true, w: c.width, h: c.height, coloredPct: +(100 * colored / total).toFixed(2) };
  });

  // Tour completo con su ritmo real (avance automático de 30 s por paso).
  const steps = [];
  for (let i = 1; i <= 6; i++) {
    if (i > 1) await page.waitForFunction((n) => document.querySelector("[role=dialog]")?.innerText.includes(`PASO ${n} DE 6`) || document.querySelector("[role=dialog]")?.innerText.includes(`paso ${n} de 6`), i, { timeout: 40000 });
    await page.waitForTimeout(1500);
    const title = await page.textContent("[role=dialog] h3");
    steps.push(title);
    if (i > 1) await page.screenshot({ path: path.join(OUT, `offline-paso-${i}.png`) });
  }
  await page.waitForTimeout(12000);
  const elapsed = Math.round((Date.now() - t0) / 1000);
  const video = page.video();
  await ctx.close();
  const vpath = await video.path();
  fs.renameSync(vpath, path.join(OUT, "tour.webm"));
  await browser.close();
  console.log(JSON.stringify({ blocked: [...blocked], mapStats, steps, elapsed, errors: errors.slice(0, 8) }, null, 2));
})().catch((e) => { console.error("FALLO", e); process.exit(1); });
