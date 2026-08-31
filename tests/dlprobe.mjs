// Isolate the 1.1GB download: plain fetch + stream reader in headless chromium.
import { serve } from "./spike/server.mjs";
import puppeteer from "puppeteer";

const url = "https://huggingface.co/mradermacher/glm-edge-1.5b-chat-GGUF/resolve/main/glm-edge-1.5b-chat.Q4_K_M.gguf";
const server = await serve(8127);
const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--unlimited-storage"] });
const page = await browser.newPage();
page.on("console", (m) => console.log("[page]", m.text()));
page.on("pageerror", (e) => console.log("[err]", e.message));
await page.goto("http://127.0.0.1:8127/tests/spike/spike.html?model=qwen05", { waitUntil: "domcontentloaded" });

const t0 = Date.now();
await page.evaluate(async (url) => {
  window.probe = { bytes: 0, done: false, error: null };
  try {
    const resp = await fetch(url);
    console.log("status " + resp.status + " len=" + resp.headers.get("content-length"));
    const reader = resp.body.getReader();
    let bytes = 0, last = Date.now();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (Date.now() - last > 10000) {
        last = Date.now();
        console.log(`probe: ${(bytes / 1e6).toFixed(0)} MB in ${((Date.now() - window.__t0) / 1000).toFixed(0)}s`);
      }
    }
    window.probe.bytes = bytes;
  } catch (e) { window.probe.error = String(e); console.log("probe error " + e); }
  window.probe.done = true;
}, url).catch((e) => console.log("eval err", e.message));
await page.evaluate("window.__t0 = Date.now()").catch(() => {});

for (let i = 0; i < 100; i++) {
  await new Promise((r) => setTimeout(r, 3000));
  const st = await page.evaluate(() => window.probe ? { done: window.probe.done, bytes: window.probe.bytes, error: window.probe.error } : null).catch(() => null);
  if (st && (st.done || st.error)) {
    console.log(`PROBE_RESULT bytes=${st.bytes} err=${st.error} time=${((Date.now() - t0) / 1000).toFixed(0)}s`);
    break;
  }
  if (i === 99) console.log("PROBE_TIMEOUT 300s");
}
await browser.close();
server.close();
process.exit(0);
