// Genera docs/FICHA_BREVE.pdf (A4, 1 página) desde docs/ficha/ficha.html.
// Uso: node docs/ficha/make_pdf.cjs <ruta a playwright-core>   (usa Chrome del sistema)
const path = require("path");
const { chromium } = require(process.argv[2] || "playwright-core");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const p = await b.newPage();
  await p.goto("file://" + path.join(__dirname, "ficha.html"));
  const h = await p.evaluate(() => document.body.scrollHeight);
  const out = path.join(__dirname, "..", "FICHA_BREVE.pdf");
  await p.pdf({ path: out, format: "A4", printBackground: true, preferCSSPageSize: true });
  await p.setViewportSize({ width: 794, height: 1123 });
  await p.screenshot({ path: path.join(process.env.SHOT_DIR || __dirname, "ficha-preview.png"), fullPage: true });
  console.log("alto del body (px a 96 dpi):", h, "· A4 = 1123 px ·", out);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
