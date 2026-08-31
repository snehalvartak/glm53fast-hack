const puppeteer = require("puppeteer-core");

const OUT = "C:\\Users\\sneha\\AppData\\Local\\Temp\\opencode\\";
const URL = "http://localhost:8123/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const consoleIssues = [];
const results = [];

function check(name, cond, detail) {
  results.push({ name, pass: !!cond, detail: detail || "" });
  console.log((cond ? "PASS  " : "FAIL  ") + name + (detail ? "   | " + detail : ""));
  return !!cond;
}

function monitor(page, tag) {
  page.on("console", (m) => {
    const t = m.type();
    if (t === "error" || t === "warning") {
      consoleIssues.push({ tag, type: t, text: m.text().slice(0, 300) });
    }
    console.log("[" + tag + "][console:" + t + "] " + m.text().slice(0, 200));
  });
  page.on("pageerror", (e) => {
    consoleIssues.push({ tag, type: "pageerror", text: String(e).slice(0, 300) });
    console.log("[" + tag + "][pageerror] " + String(e).slice(0, 300));
  });
}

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
  monitor(page, "main");

  await page.goto(URL, { waitUntil: "load" });
  await sleep(1500);

  const probe = await page.evaluate(() => {
    const c = document.createElement("canvas");
    const g = c.getContext("webgl2");
    let renderer = "n/a";
    try {
      const ext = g.getExtension("WEBGL_debug_renderer_info");
      renderer = ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER);
    } catch (e) {}
    return {
      webgl2: !!g,
      renderer,
      fbHidden: document.getElementById("fallback").hidden,
      dpr: window.devicePixelRatio,
    };
  });
  console.log("PROBE:", JSON.stringify(probe));
  check("WebGL2 available + no fallback", probe.webgl2 && probe.fbHidden, probe.renderer);

  await page.screenshot({ path: OUT + "pp_title.png" });

  // ---------- 1. AUDIO: initAudio must NOT have run before ENGAGE ----------
  const audioBefore = await page.evaluate(() => ({ ctx: !!audio.ctx, started: state.started }));
  check("audio ctx is null before ENGAGE", !audioBefore.ctx, JSON.stringify(audioBefore));

  // ---------- 2. THRUST DURING TITLE SCREEN ----------
  await page.keyboard.down("KeyW");
  await sleep(1500);
  const titleThrust = await page.evaluate(() => ({
    phi: state.phi,
    thrust: state.keys.size + state.touchThrust,
    hudHidden: document.getElementById("hud").hidden,
  }));
  await page.screenshot({ path: OUT + "pp_title_thrust.png" });
  await page.keyboard.up("KeyW");
  check(
    "thrust during title screen does NOT advance physics",
    titleThrust.phi === 0,
    "phi=" + titleThrust.phi + " thrust=" + titleThrust.thrust + " (phi>0 => keyboard works before ENGAGE)"
  );

  // ---------- 3. RESET + ENGAGE ----------
  await page.reload({ waitUntil: "load" });
  await sleep(1000);
  await page.click("#btn-start");
  await sleep(600);
  const postStart = await page.evaluate(() => ({
    hudHidden: document.getElementById("hud").hidden,
    titleGone: document.getElementById("title-screen").classList.contains("gone"),
    audio: !!audio.ctx,
    phi: state.phi,
  }));
  check(
    "after ENGAGE: HUD shown, title gone, audio inited",
    postStart.hudHidden === false && postStart.titleGone && postStart.audio,
    JSON.stringify(postStart)
  );

  await page.screenshot({ path: OUT + "pp_idle.png" });

  // ---------- 4. THRUST TO gamma ~ 60, verify HUD physics consistency ----------
  await page.keyboard.down("KeyW");
  for (let i = 0; i < 15; i++) {
    await sleep(1000);
    const g = await page.evaluate(() => Math.cosh(state.phi));
    if (g >= 60) break;
  }
  await page.keyboard.up("KeyW");
  await sleep(300);
  const phys = await page.evaluate(() => {
    const beta = Math.tanh(state.phi);
    const gamma = Math.cosh(state.phi);
    return {
      phi: state.phi,
      beta,
      gamma,
      deltaAhead: gamma * (1 + beta),
      hudVel: document.getElementById("vel").textContent,
      hudGamma: document.getElementById("gamma").textContent,
      hudDoppler: document.getElementById("doppler").textContent,
      hudTau: document.getElementById("tau").textContent,
      hudEarth: document.getElementById("earth").textContent,
      hudDist: document.getElementById("dist").textContent,
    };
  });
  await page.screenshot({ path: OUT + "pp_beta9s.png" });

  const gErr = Math.abs(phys.gamma - 1 / Math.sqrt(1 - phys.beta * phys.beta)) / phys.gamma;
  const dErr = Math.abs(phys.deltaAhead - phys.gamma * (1 + phys.beta)) / phys.deltaAhead;
  check("state: gamma == 1/sqrt(1-beta^2)", gErr < 1e-9, "relerr=" + gErr.toExponential(2));
  check("state: deltaAhead == gamma*(1+beta)", dErr < 1e-12, "relerr=" + dErr.toExponential(2));
  check(
    "state: earth clock >= ship clock (sinh(phi) >= phi)",
    Math.sinh(phys.phi) >= phys.phi,
    "sinh(phi)-phi=" + (Math.sinh(phys.phi) - phys.phi).toExponential(2)
  );

  const hudG = parseFloat(phys.hudGamma);
  const hudD = parseFloat(phys.hudDoppler);
  check(
    "HUD gamma matches state gamma (<2% err)",
    Math.abs(hudG - phys.gamma) / phys.gamma < 0.02,
    "hud=" + phys.hudGamma + " state=" + phys.gamma.toFixed(2)
  );
  check(
    "HUD doppler matches gamma*(1+beta) (<2% err)",
    Math.abs(hudD - phys.deltaAhead) / phys.deltaAhead < 0.02,
    "hud=" + phys.hudDoppler + " state=" + phys.deltaAhead.toFixed(2)
  );
  const tau = parseFloat(phys.hudTau);
  const earth = parseFloat(phys.hudEarth);
  check("HUD earth clock >= ship clock", earth >= tau, "tau=" + phys.hudTau + " earth=" + phys.hudEarth);

  // ---------- 5. RAPID REPEATED THRUST/BRAKE TOGGLING ----------
  const preTogglePhi = await page.evaluate(() => state.phi);
  for (let i = 0; i < 12; i++) {
    await page.keyboard.down("KeyW");
    await sleep(120);
    await page.keyboard.up("KeyW");
    await sleep(60);
    await page.keyboard.down("KeyS");
    await sleep(120);
    await page.keyboard.up("KeyS");
    await sleep(60);
  }
  const postToggle = await page.evaluate(() => ({ phi: state.phi, thrust: state.keys.size + state.touchThrust, autopilot: state.autopilot }));
  await sleep(400);
  check(
    "rapid W/S toggling leaves thrust=0 and finite phi",
    postToggle.thrust === 0 && isFinite(postToggle.phi) && postToggle.phi >= 0,
    JSON.stringify(postToggle)
  );
  console.log("phi before/after toggling:", preTogglePhi.toFixed(3), postToggle.phi.toFixed(3));

  // ---------- 6. RESIZE DURING FLIGHT ----------
  await page.setViewport({ width: 860, height: 940 });
  await sleep(600);
  const resized = await page.evaluate(() => ({
    cw: canvas.width,
    ch: canvas.height,
    iw: window.innerWidth,
    ih: window.innerHeight,
    dpr: window.devicePixelRatio,
  }));
  await page.screenshot({ path: OUT + "pp_resize.png" });
  await page.setViewport({ width: 1280, height: 800 });
  await sleep(400);
  check(
    "resize updates drawing buffer to innerWidth*dpr",
    Math.abs(resized.cw - resized.iw * resized.dpr) <= 2 && Math.abs(resized.ch - resized.ih * resized.dpr) <= 2,
    "canvas=" + resized.cw + "x" + resized.ch + " inner=" + resized.iw + "x" + resized.ih
  );

  // ---------- 7. DRAG LOOK TO PITCH EXTREMES ----------
  await page.mouse.move(640, 400);
  await page.mouse.down();
  await page.mouse.move(640, 1400, { steps: 20 }); // drag way down -> pitch clamps at -1.35
  const pitchLow = await page.evaluate(() => ({ pitch: state.pitch, yaw: state.yaw }));
  await page.mouse.move(640, -800, { steps: 30 }); // drag way up -> clamps at +1.35
  const pitchHigh = await page.evaluate(() => ({ pitch: state.pitch }));
  await page.mouse.move(100, 400, { steps: 10 }); // sideways yaw at extreme pitch
  await page.mouse.up();
  await sleep(300);
  await page.screenshot({ path: OUT + "pp_look.png" });
  check(
    "pitch clamps within [-1.35, +1.35] at drag extremes",
    pitchLow.pitch >= -1.351 && pitchHigh.pitch <= 1.351,
    "low=" + pitchLow.pitch.toFixed(3) + " high=" + pitchHigh.pitch.toFixed(3)
  );
  console.log("yaw at extreme pitch:", pitchLow.yaw.toFixed(3));

  // ---------- 8. POINTER PATHS ON THRUST/BRAKE BUTTONS ----------
  const ptr = await page.evaluate(() => {
    const out = {};
    const tb = document.getElementById("btn-thrust");
    tb.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 7 }));
    out.afterDown = state.touchThrust;
    tb.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: 7 }));
    out.afterCancel = state.touchThrust;
    tb.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 8 }));
    out.afterDown2 = state.touchThrust;
    tb.dispatchEvent(new PointerEvent("pointerleave", { bubbles: false, pointerId: 8 }));
    out.afterLeave = state.touchThrust;
    return out;
  });
  check(
    "thrust button: pointercancel + pointerleave both release thrust",
    ptr.afterDown === 1 && ptr.afterCancel === 0 && ptr.afterDown2 === 1 && ptr.afterLeave === 0,
    JSON.stringify(ptr)
  );

  // canvas drag: pointerdown then synthetic pointercancel -> does look-stick survive?
  await page.mouse.move(640, 400);
  await page.mouse.down();
  const yawBefore = await page.evaluate(() => state.yaw);
  await page.evaluate(() => {
    canvas.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: 1 }));
  });
  await page.mouse.move(500, 400, { steps: 5 });
  const yawAfter = await page.evaluate(() => state.yaw);
  await page.mouse.up();
  check(
    "canvas pointercancel stops camera drag (no stuck look)",
    Math.abs(yawAfter - yawBefore) < 1e-9,
    "deltaYaw=" + (yawAfter - yawBefore).toFixed(4) + " (nonzero => drag survives pointercancel)"
  );

  // ---------- 9. FULL THRUST TO gamma ~ 1000 (THE WALL) ----------
  await page.keyboard.down("KeyW");
  let wallReached = false;
  for (let i = 0; i < 25; i++) {
    await sleep(1000);
    const g = await page.evaluate(() => Math.cosh(state.phi));
    if (g >= 950) { wallReached = true; break; }
  }
  await page.keyboard.up("KeyW");
  const wall = await page.evaluate(() => ({
    phi: state.phi,
    gamma: Math.cosh(state.phi),
    beta: Math.tanh(state.phi),
    hudVel: document.getElementById("vel").textContent,
    hudGamma: document.getElementById("gamma").textContent,
    hudDoppler: document.getElementById("doppler").textContent,
    hudTau: document.getElementById("tau").textContent,
    hudEarth: document.getElementById("earth").textContent,
    warningHidden: document.getElementById("warning").hidden,
    glow: hotGlow.style.opacity,
  }));
  await page.screenshot({ path: OUT + "pp_wall.png" });
  check("reached gamma >= 950", wallReached, wallReached ? "gamma=" + wall.gamma.toFixed(1) : "TIMEOUT");
  check("CMB warning visible at high gamma", wall.warningHidden === false, "gamma=" + wall.gamma.toFixed(1));
  check("hotGlow engaged at high gamma", parseFloat(wall.glow) > 0.3, "opacity=" + wall.glow);
  check(
    "HUD vel at wall not falsely '1.000000 c'",
    !wall.hudVel.startsWith("1.000000"),
    "vel=" + wall.hudVel + " beta=" + wall.beta.toFixed(9)
  );
  const e2 = parseFloat(wall.hudEarth);
  const t2 = parseFloat(wall.hudTau);
  check("wall: earth >= ship clock", e2 >= t2, "tau=" + wall.hudTau + " earth=" + wall.hudEarth);
  console.log("WALL STATE:", JSON.stringify(wall));

  // ---------- 10. LOOK AROUND AT HIGH GAMMA ----------
  await page.mouse.move(640, 400);
  await page.mouse.down();
  await page.mouse.move(340, 400, { steps: 12 });
  await page.mouse.up();

  // ---------- 11. BRAKE ----------
  await page.keyboard.down("KeyS");
  await sleep(6000);
  const braked = await page.evaluate(() => ({
    gamma: Math.cosh(state.phi),
    hudVel: document.getElementById("vel").textContent,
    warningHidden: document.getElementById("warning").hidden,
  }));
  await page.screenshot({ path: OUT + "pp_brake.png" });
  await page.keyboard.up("KeyS");
  check("braking reduces gamma", braked.gamma < wall.gamma, "gamma=" + braked.gamma.toFixed(2));

  // ---------- 12. FPS at high gamma (SwiftShader, informational) ----------
  const fps = await page.evaluate(
    () =>
      new Promise((res) => {
        let n = 0;
        const t0 = performance.now();
        const loop = () => {
          n++;
          if (performance.now() - t0 < 1000) requestAnimationFrame(loop);
          else res(n);
        };
        requestAnimationFrame(loop);
      })
  );
  console.log("FPS@mid-gamma (SwiftShader):", fps);

  // ---------- 13. RELOAD MID-FLIGHT ----------
  await page.reload({ waitUntil: "load" });
  await sleep(1500);
  const afterReload = await page.evaluate(() => ({
    phi: state.phi,
    thrust: state.keys.size + state.touchThrust,
    hudHidden: document.getElementById("hud").hidden,
    titleVisible: !document.getElementById("title-screen").classList.contains("gone"),
    audio: !!audio.ctx,
    fbHidden: document.getElementById("fallback").hidden,
  }));
  await page.screenshot({ path: OUT + "pp_reload.png" });
  check(
    "reload mid-flight resets cleanly (phi=0, title back, audio reset)",
    afterReload.phi === 0 &&
      afterReload.thrust === 0 &&
      afterReload.hudHidden === true &&
      afterReload.titleVisible &&
      afterReload.audio === false &&
      afterReload.fbHidden === true,
    JSON.stringify(afterReload)
  );

  setTimeout(() => process.exit(0), 5000);
  await browser.close();

  // ---------- SUMMARY ----------
  console.log("\n===== RESULTS =====");
  let fails = 0;
  for (const r of results) if (!r.pass) fails++;
  console.log("checks: " + results.length + ", failures: " + fails);
  console.log("\n===== CONSOLE ISSUES (error/warning/pageerror) =====");
  if (consoleIssues.length === 0) console.log("none");
  for (const c of consoleIssues) console.log("[" + c.tag + "][" + c.type + "] " + c.text);
})().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
