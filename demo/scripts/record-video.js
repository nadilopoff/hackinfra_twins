// Graba el video de respaldo contra producción: pantalla principal (1600x900) + celular del juez (390x844).
// Uso: node record.js <playwright-core path> <dir de salida>
const { chromium } = require(process.argv[2]); const D = process.argv[3];
const U = "https://nudocero.vercel.app";
const T0 = Date.now(); const mark = {}; const t = (k) => { mark[k] = (Date.now() - T0) / 1000; console.log(k, mark[k]); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const mctx = await b.newContext({ viewport: { width: 1600, height: 900 }, recordVideo: { dir: D + "/rec/main", size: { width: 1600, height: 900 } } });
  t("mainCtx");
  const main = await mctx.newPage(); const errs = []; main.on("pageerror", e => errs.push("main: " + e.message));
  await main.goto(U, { waitUntil: "networkidle" }); t("mainLoaded");
  await sleep(4000);
  await main.evaluate(async () => {
    const el = document.querySelector('[aria-label="Módulo interactivo del gemelo digital nud0"]');
    const y = el.getBoundingClientRect().top + scrollY - 100; const s = scrollY;
    for (let i = 1; i <= 40; i++) { scrollTo(0, s + (y - s) * (1 - Math.pow(1 - i / 40, 3))); await new Promise(r => setTimeout(r, 25)); }
  });
  await sleep(1200);
  for (const k of ["a", "b", "c"]) { await main.keyboard.press(k); t("act-" + k); await sleep(11500); await main.screenshot({ path: D + `/shots/act-${k}.png` }); }
  const qr = main.locator('button[title^="Abrir código QR"]').first(); await qr.click(); t("qrOpen"); await sleep(1500);
  const code = (await main.content()).match(/juez\?s=([A-Z0-9]{6})/)[1]; console.log("code", code);
  await sleep(3500);
  const pctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, recordVideo: { dir: D + "/rec/phone", size: { width: 390, height: 844 } } });
  t("phoneCtx");
  const phone = await pctx.newPage(); phone.on("pageerror", e => errs.push("phone: " + e.message));
  await phone.goto(U + "/juez?s=" + code, { waitUntil: "networkidle" }); t("phoneLoaded");
  await sleep(2500);
  await main.keyboard.press("Escape"); await sleep(400);
  if (await main.locator("text=Escanea desde tu celular").isVisible()) {
    const close = main.locator('button:has(svg.lucide-x)').first(); if (await close.count()) await close.click();
  }
  await phone.getByText("Menos molestia en la obra").first().click(); t("objective"); await sleep(2000);
  await phone.getByText("Quiero el acceso directo desde Vespucio").first().click(); t("access"); await sleep(2000);
  await phone.screenshot({ path: D + "/shots/phone-choice.png" });
  await phone.getByRole("button", { name: /Aplicar/ }).first().click(); t("apply");
  for (let i = 0; i < 6; i++) { await sleep(4000); await main.screenshot({ path: D + `/shots/after-apply-${i}.png` }); }
  await phone.screenshot({ path: D + "/shots/phone-result.png" });
  await phone.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "smooth" })); await sleep(1500);
  await phone.getByText("¿Y para la gente?").first().click(); t("social");
  await sleep(6000); await main.screenshot({ path: D + "/shots/social-0.png" });
  await sleep(7000); await main.screenshot({ path: D + "/shots/social-1.png" });
  await phone.screenshot({ path: D + "/shots/phone-social.png" });
  t("phoneEnd");
  await main.goto(U + "/nud0/presentacion", { waitUntil: "networkidle" }); t("pres");
  // Termina en la portada: el logo en mosaico se arma (~5 s) y queda quieto ~1,5 s. Sin scroll: no entra a «Problema».
  await sleep(5200); t("logoReady"); await main.screenshot({ path: D + "/shots/pres-logo.png" });
  await sleep(1700); t("end");
  const mv = main.video(), pv = phone.video();
  await pctx.close(); await mctx.close();
  require("fs").writeFileSync(D + "/marks.json", JSON.stringify({ mark, main: await mv.path(), phone: await pv.path(), errs }, null, 1));
  console.log("errs", errs); await b.close();
})().catch(e => { console.error("FALLO", e); process.exit(1); });
