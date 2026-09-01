// Record a real demo video of the live site and cut it into docs/demo.mp4.
// Real footage: intro -> download -> token streaming -> turns -> result -> share card.
import { serveAny } from "./spike/server.mjs";
import puppeteer from "puppeteer";
import ffmpegPath from "ffmpeg-static";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const BASE = process.argv[2] || "https://snehalvartak.github.io/glm53fast-hack/?qa=1";
const OUTDIR = "docs/vid";
mkdirSync(OUTDIR, { recursive: true });

const log = (m) => console.log(`[vid ${((Date.now() - T0) / 1000).toFixed(0)}s] ${m}`);
const T0 = Date.now();
const ev = {}; // event -> recording-relative seconds

const { server, port } = await serveAny(8140);
const browser = await puppeteer.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--unlimited-storage", "--autoplay-policy=no-user-gesture-required"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
page.on("pageerror", (e) => log("pageerror: " + e.message));
await page.goto(BASE, { timeout: 60000 });
for (let i = 0; i < 60; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  if (await page.evaluate(() => !!window.__qa).catch(() => false)) break;
}
log("page ready");

// title/end card
const cardPage = await browser.newPage();
await cardPage.setViewport({ width: 1280, height: 800 });
await cardPage.setContent(`<body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:radial-gradient(1000px 500px at 70% -10%,#1b1533,#0a0a10);color:#eceaf6;font-family:Segoe UI,sans-serif;text-align:center">
<div>
<div style="font-family:Consolas,monospace;font-weight:800;font-size:56px"><span style="color:#ff8fab">smol</span>brain</div>
<div style="color:#9b98b0;font-size:22px;margin-top:10px">a tiny AI that lives in your browser tab</div>
<div style="color:#5d5a74;font-size:16px;margin-top:26px;font-family:Consolas,monospace">no server &middot; no API key &middot; llama.cpp in wasm &middot; 100% local</div>
<div style="color:#ffd166;font-size:18px;margin-top:18px;font-family:Consolas,monospace">snehalvartak.github.io/glm53fast-hack</div>
</div></body>`);
await new Promise((r) => setTimeout(r, 500));
await cardPage.screenshot({ path: join(OUTDIR, "endcard.png") });
log("end card rendered");

// start recording on the main page
const tStart = Date.now();
const at = (name) => { ev[name] = (Date.now() - tStart) / 1000; log(`EVENT ${name} @ ${ev[name].toFixed(1)}s`); };
const recorder = await page.screencast({ path: join(OUTDIR, "full.webm") });
at("record-start");

// show intro for a beat
await new Promise((r) => setTimeout(r, 4000));
await page.evaluate(() => window.__qa.pickBrain("qwen05"));
await page.evaluate(() => window.__qa.setAnswer("crane"));
at("wake-click");
await page.evaluate(() => window.__qa.wake());

// wait until download mostly done
for (let i = 0; i < 900; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  const s = await page.evaluate(() => document.getElementById("dl-label").textContent).catch(() => "");
  if (s.includes("wasm") || s.includes("warming") || s.includes("online")) { at("download-done"); break; }
  if (s.includes("cached")) { at("download-done"); break; }
  if (i % 15 === 14) log("dl: " + s.slice(0, 80));
}
// warmup + turn 1 streaming
for (let i = 0; i < 1800; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  const st = await page.evaluate(() => ({
    tiles: document.querySelectorAll("#board .tile:not(:empty)").length,
    status: document.getElementById("status-text").textContent,
  }));
  if (st.tiles >= 5 && !ev.turn1) at("turn1");
  if (st.tiles >= 10 && !ev.turn2) at("turn2");
  if (st.tiles >= 15 && !ev.turn3) { at("turn3"); break; }
  if (st.status === "failed" || st.status === "melted" || st.status === "solved") { at("ended-early"); break; }
}
// let turn 3's reason display for a moment, then stop the agent
await new Promise((r) => setTimeout(r, 8000));
at("stop-click");
await page.evaluate(() => document.getElementById("btn-stop").click());
// wait for result modal
for (let i = 0; i < 900; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  const open = await page.evaluate(() => document.getElementById("overlay").classList.contains("open")).catch(() => false);
  if (open) { at("modal"); break; }
}
await new Promise((r) => setTimeout(r, 5000));
at("share-click");
await page.click("#btn-share").catch(() => {});
await new Promise((r) => setTimeout(r, 4000));
await recorder.stop();
at("record-end");
log("recording complete; events: " + JSON.stringify(ev));
await browser.close();
server.close();

// ---------- ffmpeg edit ----------
if (!existsSync(join(OUTDIR, "full.webm"))) { console.log("no recording"); process.exit(1); }
const dur = ev["record-end"];
const cuts = [
  { a: ev["record-start"], b: ev["wake-click"], speed: 1 },
  { a: ev["wake-click"], b: ev["download-done"] || ev["wake-click"] + 10, speed: 10 },
  { a: ev["download-done"] || ev["wake-click"], b: ev["turn1"] || ev["download-done"], speed: 3 },
  { a: ev["turn1"] || 0, b: ev["turn3"] || ev["turn1"], speed: 12 },
  { a: ev["turn3"] || 0, b: Math.min(ev["stop-click"] || dur, (ev["turn3"] || 0) + 25), speed: 1.5 },
  { a: ev["stop-click"] || dur - 10, b: dur, speed: 1.5 },
];
let idx = 0;
const listFile = join(OUTDIR, "list.txt");
const lines = [];
for (const c of cuts) {
  if (!(c.b > c.a)) continue;
  idx++;
  const outFile = join(OUTDIR, `cut${idx}.mp4`);
  const ss = c.a.toFixed(2), to = c.b.toFixed(2);
  execFileSync(ffmpegPath, ["-y", "-ss", ss, "-to", to, "-i", join(OUTDIR, "full.webm"),
    "-vf", `setpts=PTS/${c.speed},fps=30,scale=1280:800`, "-an", "-c:v", "libx264",
    "-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p", outFile], { stdio: "pipe" });
  log(`cut${idx}: ${ss}-${to}s @${c.speed}x`);
  lines.push(`file '${outFile.replace(/\\/g, "/")}'`);
}
// end card
execFileSync(ffmpegPath, ["-y", "-loop", "1", "-i", join(OUTDIR, "endcard.png"),
  "-t", "4", "-vf", "scale=1280:800,fps=30", "-an", "-c:v", "libx264", "-preset", "veryfast",
  "-crf", "26", "-pix_fmt", "yuv420p", join(OUTDIR, "endcard.mp4")], { stdio: "pipe" });
lines.push(`file '${join(OUTDIR, "endcard.mp4").replace(/\\/g, "/")}'`);
writeFileSync(listFile, lines.join("\n"));
execFileSync(ffmpegPath, ["-y", "-f", "concat", "-safe", "0", "-i", listFile, "-c", "copy",
  "docs/demo.mp4"], { stdio: "pipe" });
log("WROTE docs/demo.mp4");
process.exit(0);
