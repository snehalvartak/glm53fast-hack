// Render og-image.png from the REAL episode captured in docs/qa/report.json.
import { serveAny } from "./spike/server.mjs";
import puppeteer from "puppeteer";
import { readFileSync, writeFileSync } from "node:fs";

const report = JSON.parse(readFileSync(process.argv[2] || "docs/qa/report.json", "utf8"));
if (!report.episode) { console.log("no episode in report"); process.exit(1); }
const episode = report.episode;

const { server, port } = await serveAny(8133);
const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${port}/index.html?qa=1`, { waitUntil: "networkidle2", timeout: 60000 });
await page.waitForFunction("!!window.__qa", { timeout: 15000 });
await page.evaluate((rec) => window.__qa.renderCard(rec), episode);
await page.waitForSelector("#card-img[src^='data:image/png']", { timeout: 10000 });
const dataUrl = await page.evaluate("document.getElementById('card-img').src");
const b64 = dataUrl.split(",")[1];
writeFileSync("og-image.png", Buffer.from(b64, "base64"));
console.log("wrote og-image.png");
await browser.close();
server.close();
process.exit(0);
