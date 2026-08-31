const puppeteer = require("puppeteer-core");
const OUT = "C:\\Users\\sneha\\AppData\\Local\\Temp\\opencode\\";
(async () => {
  const browser = await puppeteer.launch({
    executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    headless: true,
    args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader",
      "--user-data-dir=C:\\Users\\sneha\\AppData\\Local\\Temp\\opencode\\edgeprofile3", "--window-size=1280,800"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 300)));
  await page.goto("http://localhost:8123/index.html", { waitUntil: "load" });
  await new Promise((r) => setTimeout(r, 1200));
  await page.click("#btn-start");
  await new Promise((r) => setTimeout(r, 2500));
  await page.screenshot({ path: OUT + "rp_autopilot.png" });

  await page.keyboard.down("KeyW");
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const g = await page.evaluate(() => Math.round(Math.cosh(state.phi)));
    if (g >= 1000) break;
  }
  const wallG = await page.evaluate(() => Math.round(Math.cosh(state.phi)));
  const wall = await page.evaluate(() => document.getElementById("warning").hidden);
  await page.screenshot({ path: OUT + "rp_furnace.png" });
  console.log("gamma at wall check:", wallG, "warning visible:", !wall);

  await page.keyboard.up("KeyW");
  await page.keyboard.down("KeyS");
  for (let i = 0; i < 70; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const g = await page.evaluate(() => Math.cosh(state.phi));
    const rep = await page.evaluate(() => !document.getElementById("report").hidden);
    if (rep) { console.log("report appeared at gamma", Math.round(g)); break; }
    if (i === 69) console.log("report never appeared; gamma", Math.round(g));
  }
  await page.keyboard.up("KeyS");
  await page.screenshot({ path: OUT + "rp_report.png" });
  const reportText = await page.evaluate(() => document.getElementById("report-body").innerText);
  console.log("REPORT:", reportText.replace(/\n/g, " | "));
  await page.click("#btn-copy");
  await new Promise((r) => setTimeout(r, 400));
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => "CLIPBOARD-BLOCKED"));
  console.log("SHARE:", String(clip).slice(0, 160));
  await page.click("#btn-continue");
  const repGone = await page.evaluate(() => document.getElementById("report").hidden);
  console.log("report dismissible:", repGone);
  setTimeout(() => process.exit(0), 4000);
  await browser.close();
  console.log("DONE");
})().catch((e) => { console.error("FATAL", e); process.exit(1); });
