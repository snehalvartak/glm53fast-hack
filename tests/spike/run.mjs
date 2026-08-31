import { serve } from "./server.mjs";
import puppeteer from "puppeteer";

const model = process.argv[2] || "qwen05b";
const server = await serve(8123);
const browser = await puppeteer.launch({
  headless: true,
  args: ["--no-sandbox", "--allow-cross-origin-auth-prompt", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
page.on("console", (m) => console.log("[page]", m.text()));
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
await page.goto(`http://127.0.0.1:8123/tests/spike/spike.html?model=${model}&threads=${process.argv[3] || 4}`, { timeout: 600000 });

try {
  await page.waitForFunction("window.spikeLog && window.spikeLog.textContent.includes('SPIKE_DONE')", { timeout: 590000, polling: 2000 });
  const result = await page.evaluate("window.result");
  console.log("RESULT", JSON.stringify(result, null, 2));
} catch (e) {
  console.log("TIMEOUT/ERROR:", e.message);
  const txt = await page.evaluate("window.spikeLog ? window.spikeLog.textContent : 'no log'");
  console.log("LOG TAIL:", txt.slice(-2000));
}
await browser.close();
server.close();
process.exit(0);
