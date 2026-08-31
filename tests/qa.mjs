import { serveAny } from "./spike/server.mjs";
import puppeteer from "puppeteer";
import { mkdirSync, writeFileSync } from "node:fs";

const brain = process.argv[2] || "qwen05";
const answer = process.argv[3] || "crane";
const base = process.argv[4] || null;
const dir = process.env.QA_DIR || "docs/qa";
mkdirSync(dir, { recursive: true });
const shot = (n) => `${dir}/${n}.png`;

const { server, port } = await serveAny(8123);
const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--unlimited-storage"] });
const page = await browser.newPage();
const logs = [];
page.on("console", (m) => logs.push(`[page] ${m.text()}`));
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
await page.setViewport({ width: 1280, height: 900 });

const t0 = Date.now();
const log = (m) => console.log(`[+${((Date.now() - t0) / 1000).toFixed(0)}s] ${m}`);

await page.goto(base || `http://127.0.0.1:${port}/index.html?qa=1`, { timeout: 60000 });

// wait for coi-serviceworker reload dance + module load
for (let i = 0; i < 60; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  const isolated = await page.evaluate(() => ({ iso: self.crossOriginIsolated, qa: !!window.__qa }));
  if (isolated.iso && isolated.qa) { log(`crossOriginIsolated=true, qa hooks ready`); break; }
  if (i === 59) log("WARN: isolation/qa not detected, continuing anyway");
}
await page.screenshot({ path: shot("01-setup") });

await page.evaluate((b) => window.__qa.pickBrain(b), brain);
await page.evaluate(() => window.__qa.setAnswer("crane"));
log(`waking brain ${brain} (answer=crane)`);
await page.evaluate(() => window.__qa.wake());

// wait for brain ready (or episode already running/failed)
for (let i = 0; i < 1200; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  const st = await page.evaluate(() => ({
    status: document.getElementById("status-text").textContent,
    ep: !!window.__qa.state().episode,
  }));
  if (st.status === "ready" || st.ep || ["thinking", "failed", "solved", "melted"].includes(st.status)) {
    log(`brain ready (status=${st.status})`);
    break;
  }
  if (st.status === "error") { log("FATAL: brain load error"); break; }
  if (i % 30 === 29) log(`still loading... status="${st.status}"`);
}
await page.screenshot({ path: shot("02-game") });

// wait for episode end, capturing a frame per turn for the demo GIF
let episode = null;
let lastTiles = -1, frameN = 0;
for (let i = 0; i < 1800; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  const st = await page.evaluate(() => ({
    ep: window.__qa.state().episode,
    status: document.getElementById("status-text").textContent,
    tiles: document.querySelectorAll("#board .tile:not(:empty)").length,
  }));
  if (st.tiles !== lastTiles && st.tiles > 0) {
    lastTiles = st.tiles;
    await page.screenshot({ path: shot(`frame-${String(++frameN).padStart(2, "0")}`) });
    log(`frame ${frameN} (tiles=${st.tiles})`);
  }
  if (st.ep) { episode = st.ep; break; }
  if (i % 20 === 19) log(`running... status=${st.status} tiles=${st.tiles}`);
}

await page.screenshot({ path: shot("03-end") });

// share card
try {
  await page.click("#btn-share");
  await new Promise((r) => setTimeout(r, 1500));
  await page.screenshot({ path: shot("04-card") });
  log("card rendered");
} catch (e) { log("card render failed: " + e.message); }

const report = { brain, answer, base: base || `http://127.0.0.1:${port}`, episode, ok: !!episode, logs: logs.slice(-80) };
writeFileSync(`${dir}/report.json`, JSON.stringify(report, null, 2));
if (episode) {
  log(`episode done: win=${episode.win} turns=${episode.turns} tokens=${episode.stats.tokens} tokps=${episode.stats.tokps.toFixed(2)} retries=${episode.stats.retries}`);
} else {
  log("FATAL: no episode record");
}
await browser.close();
server.close();
process.exit(episode ? 0 : 1);



