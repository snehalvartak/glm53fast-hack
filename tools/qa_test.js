const puppeteer = require("puppeteer-core");

(async () => {
  const browser = await puppeteer.launch({
    executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    headless: true,
    args: [
      "--enable-unsafe-swiftshader",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--window-size=1280,800",
      "--no-first-run",
      "--user-data-dir=C:\\Users\\sneha\\AppData\\Local\\Temp\\opencode\\edgeprofile",
    ],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  page.on("console", (m) => console.log("[console:" + m.type() + "]", m.text().slice(0, 300)));
  page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 500)));

  await page.goto("http://localhost:8123/index.html", { waitUntil: "load" });
  await new Promise((r) => setTimeout(r, 1500));

  const probe = await page.evaluate(() => {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    return {
      webgl2: !!gl,
      webgl1: !!c.getContext("webgl"),
      renderer: (() => {
        try {
          const gl2 = c.getContext("webgl2");
          const ext = gl2.getExtension("WEBGL_debug_renderer_info");
          return ext ? gl2.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl2.getParameter(gl2.RENDERER);
        } catch (e) { return "n/a"; }
      })(),
      fbHidden: document.getElementById("fallback").hidden,
    };
  });
  console.log("PROBE:", JSON.stringify(probe));

  await page.screenshot({ path: "C:\\Users\\sneha\\AppData\\Local\\Temp\\opencode\\pp_title.png" });

  // click start
  await page.click("#btn-start");
  await new Promise((r) => setTimeout(r, 1200));
  await page.screenshot({ path: "C:\\Users\\sneha\\AppData\\Local\\Temp\\opencode\\pp_idle.png" });

  // hold thrust for ~4 seconds
  await page.keyboard.down("KeyW");
  await new Promise((r) => setTimeout(r, 4000));
  await page.screenshot({ path: "C:\\Users\\sneha\\AppData\\Local\\Temp\\opencode\\pp_beta4s.png" });
  await new Promise((r) => setTimeout(r, 5000));
  await page.screenshot({ path: "C:\\Users\\sneha\\AppData\\Local\\Temp\\opencode\\pp_beta9s.png" });

  const state1 = await page.evaluate(() => ({
    vel: document.getElementById("vel").textContent,
    gamma: document.getElementById("gamma").textContent,
    doppler: document.getElementById("doppler").textContent,
    tau: document.getElementById("tau").textContent,
    earth: document.getElementById("earth").textContent,
  }));
  console.log("STATE@9s:", JSON.stringify(state1));

  // keep thrusting to the wall — hold until gamma > 200 or 40s more
  for (let i = 0; i < 8; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    const s = await page.evaluate(() => document.getElementById("gamma").textContent);
    const g = parseFloat(s);
    console.log("gamma poll:", s);
    if (g > 200) break;
  }
  await page.screenshot({ path: "C:\\Users\\sneha\\AppData\\Local\\Temp\\opencode\\pp_wall.png" });
  const state2 = await page.evaluate(() => ({
    vel: document.getElementById("vel").textContent,
    gamma: document.getElementById("gamma").textContent,
    warningHidden: document.getElementById("warning").hidden,
  }));
  console.log("STATE@wall:", JSON.stringify(state2));

  // look around while at high gamma (tunnel should follow the view direction)
  await page.mouse.move(640, 400);
  await page.mouse.down();
  await page.mouse.move(340, 400, { steps: 12 });
  await page.mouse.up();
  await page.screenshot({ path: "C:\\Users\\sneha\\AppData\\Local\\Temp\\opencode\\pp_look.png" });

  await page.keyboard.up("KeyW");
  await page.keyboard.down("KeyS");
  await new Promise((r) => setTimeout(r, 6000));
  await page.screenshot({ path: "C:\\Users\\sneha\\AppData\\Local\\Temp\\opencode\\pp_brake.png" });
  const state3 = await page.evaluate(() => ({
    vel: document.getElementById("vel").textContent,
    gamma: document.getElementById("gamma").textContent,
  }));
  console.log("STATE@brake6s:", JSON.stringify(state3));
  await page.keyboard.up("KeyS");

  await browser.close();
  console.log("DONE");
})().catch((e) => { console.error("FATAL", e); process.exit(1); });

