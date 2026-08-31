(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  const scoreEl = document.getElementById("score");
  const livesEl = document.getElementById("lives");
  const overlay = document.getElementById("overlay");
  const overlayMsg = document.getElementById("overlay-msg");

  const STATE = { MENU: 0, PLAYING: 1, GAME_OVER: 2 };
  let state = STATE.MENU;

  // --- Entities ---
  const player = {
    x: W / 2, y: H - 70, w: 34, h: 22,
    speed: 420, vx: 0, invuln: 0,
  };

  let asteroids = [];
  let stars = [];
  let particles = [];
  let popups = [];
  let combo = 0;
  let comboTimer = 0;
  let shake = 0;
  let score = 0;
  let lives = 3;
  let time = 0;
  let spawnTimer = 0;
  let starTimer = 0;
  let best = Number(localStorage.getItem("sfd-best") || 0);

  const keys = {};
  let mouseX = null;

  // --- Input ---
  addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "Space") {
      e.preventDefault();
      if (state !== STATE.PLAYING) startGame();
    }
  });
  addEventListener("keyup", (e) => (keys[e.code] = false));
  canvas.addEventListener("mousemove", (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - r.left) / r.width) * W;
  });
  canvas.addEventListener("touchmove", (e) => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    mouseX = ((e.touches[0].clientX - r.left) / r.width) * W;
  }, { passive: false });
  canvas.addEventListener("touchstart", () => {
    if (state !== STATE.PLAYING) startGame();
  });
  canvas.addEventListener("click", () => {
    if (state !== STATE.PLAYING) startGame();
  });

  // --- Audio (tiny WebAudio blips, no assets) ---
  let audioCtx = null;
  function blip(freq, dur = 0.08, type = "square", vol = 0.15) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      o.connect(g).connect(audioCtx.destination);
      o.start();
      o.stop(audioCtx.currentTime + dur);
    } catch (_) { /* audio unavailable */ }
  }

  // --- Helpers ---
  const rand = (a, b) => a + Math.random() * (b - a);

  function spawnAsteroid() {
    const size = rand(14, 34);
    asteroids.push({
      x: rand(size, W - size), y: -size, r: size,
      vy: rand(120, 180) + time * 6,
      vx: rand(-40, 40),
      rot: rand(0, Math.PI * 2),
      vr: rand(-2, 2),
      verts: Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return { a, d: rand(0.75, 1.05) };
      }),
    });
  }

  function spawnStar() {
    stars.push({ x: rand(30, W - 30), y: -20, vy: rand(90, 140), t: 0 });
  }

  function burst(x, y, color, n = 14, spd = 180) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(spd * 0.3, spd);
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.7), max: 0.7, color });
    }
  }

  function popup(x, y, text, color = "#cfe0ff") {
    popups.push({ x, y, text, color, life: 0.9, max: 0.9 });
  }

  function hitPlayer() {
    if (player.invuln > 0) return;
    lives--;
    combo = 0;
    player.invuln = 1.5;
    shake = 14;
    burst(player.x, player.y, "#ff5d6c", 24, 260);
    blip(140, 0.25, "sawtooth", 0.2);
    updateHUD();
    if (lives <= 0) endGame();
  }

  function startGame() {
    state = STATE.PLAYING;
    asteroids = [];
    stars = [];
    particles = [];
    popups = [];
    combo = 0;
    score = 0;
    lives = 3;
    time = 0;
    player.x = W / 2;
    player.invuln = 1.2;
    spawnTimer = 0;
    starTimer = 0;
    overlay.classList.add("hidden");
    updateHUD();
    blip(660, 0.1); blip(880, 0.12);
  }

  function endGame() {
    state = STATE.GAME_OVER;
    if (score > best) {
      best = score;
      localStorage.setItem("sfd-best", best);
      overlayMsg.textContent = `New best score: ${best}!`;
    } else {
      overlayMsg.textContent = `Score: ${score} · Best: ${best}`;
    }
    overlay.classList.remove("hidden");
    blip(90, 0.5, "sawtooth", 0.2);
  }

  function updateHUD() {
    scoreEl.textContent = String(score);
    livesEl.textContent = "♥".repeat(Math.max(0, lives));
  }

  // --- Update ---
  function update(dt) {
    time += dt;

    // Movement
    let dir = 0;
    if (keys.ArrowLeft || keys.KeyA) dir -= 1;
    if (keys.ArrowRight || keys.KeyD) dir += 1;
    if (dir !== 0) {
      player.vx = dir * player.speed;
      mouseX = null;
    } else if (mouseX !== null) {
      const diff = mouseX - player.x;
      player.vx = Math.abs(diff) < 6 ? 0 : Math.sign(diff) * Math.min(player.speed * 1.4, Math.abs(diff) / dt);
    } else {
      player.vx *= 0.85;
    }
    player.x = Math.max(player.w / 2, Math.min(W - player.w / 2, player.x + player.vx * dt));
    if (player.invuln > 0) player.invuln -= dt;

    if (state !== STATE.PLAYING) {
      updateParticles(dt);
      shake = Math.max(0, shake - dt * 40);
      return;
    }

    // Difficulty ramps with time
    const speedUp = 1 + time * 0.03;

    // Spawning
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnAsteroid();
      spawnTimer = rand(0.35, 0.8) / speedUp;
    }
    starTimer -= dt;
    if (starTimer <= 0) {
      spawnStar();
      starTimer = rand(1.5, 3);
    }

    // Asteroids
    for (let i = asteroids.length - 1; i >= 0; i--) {
      const a = asteroids[i];
      a.y += a.vy * dt;
      a.x += a.vx * dt;
      a.rot += a.vr * dt;
      if (a.x < a.r || a.x > W - a.r) a.vx *= -1;
      if (a.y > H + a.r) { asteroids.splice(i, 1); continue; }
      // Collision with player (circle vs point-ish)
      const dx = a.x - player.x, dy = a.y - player.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < (a.r + 12) * (a.r + 12)) {
        asteroids.splice(i, 1);
        hitPlayer();
      } else if (!a.grazed && d2 < (a.r + 38) * (a.r + 38) && a.y < player.y) {
        // near miss: reward grazing without colliding
        a.grazed = true;
        combo = Math.min(combo + 1, 9);
        comboTimer = 3;
        const gain = 5 * combo;
        score += gain;
        updateHUD();
        popup(a.x, a.y - a.r, `CLOSE +${gain}${combo > 1 ? ` x${combo}` : ""}`, "#8be9fd");
        blip(500 + combo * 60, 0.05, "square", 0.08);
      }
    }

    // Stars
    for (let i = stars.length - 1; i >= 0; i--) {
      const s = stars[i];
      s.y += s.vy * dt;
      s.t += dt;
      if (s.y > H + 20) { stars.splice(i, 1); continue; }
      const dx = s.x - player.x, dy = s.y - player.y;
      if (dx * dx + dy * dy < 26 * 26) {
        stars.splice(i, 1);
        score += 10 * Math.max(1, combo);
        updateHUD();
        burst(s.x, s.y, "#ffd75d", 10, 140);
        popup(s.x, s.y - 14, `+${10 * Math.max(1, combo)}`, "#ffd75d");
        blip(980, 0.07, "triangle", 0.12);
      }
    }

    // Combo decay
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;
    }

    // Survive score: +1 per second
    scoreTick += dt;
    if (scoreTick >= 1) { scoreTick -= 1; score += 1; updateHUD(); }

    updateParticles(dt);
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.y -= 40 * dt;
      p.life -= dt;
      if (p.life <= 0) popups.splice(i, 1);
    }
    shake = Math.max(0, shake - dt * 40);
  }

  let scoreTick = 0;

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  // --- Render ---
  function drawShip() {
    ctx.save();
    ctx.translate(player.x, player.y);
    if (player.invuln > 0 && Math.floor(player.invuln * 10) % 2 === 0) ctx.globalAlpha = 0.35;
    // engine glow
    ctx.fillStyle = "#5da2ff";
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(6, 10);
    ctx.lineTo(0, 18 + Math.random() * 8);
    ctx.closePath();
    ctx.fill();
    // body
    ctx.fillStyle = "#e8f0ff";
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(14, 12);
    ctx.lineTo(0, 6);
    ctx.lineTo(-14, 12);
    ctx.closePath();
    ctx.fill();
    // cockpit
    ctx.fillStyle = "#7aa2ff";
    ctx.beginPath();
    ctx.arc(0, -3, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawAsteroid(a) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = "#3a3f55";
    ctx.strokeStyle = "#6b7392";
    ctx.lineWidth = 2;
    ctx.beginPath();
    a.verts.forEach((v, i) => {
      const x = Math.cos(v.a) * a.r * v.d;
      const y = Math.sin(v.a) * a.r * v.d;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawStar(s) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.t * 2);
    ctx.fillStyle = "#ffd75d";
    ctx.shadowColor = "#ffd75d";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 10 : 4.5;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      i === 0 ? ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function render() {
    ctx.save();
    if (shake > 0) ctx.translate(rand(-shake, shake), rand(-shake, shake));

    // starfield background
    ctx.fillStyle = "#7a8bd0";
    for (const [sx, sy, r] of bgStars) {
      const y = (sy + time * 20 * r) % H;
      ctx.globalAlpha = 0.3 + r;
      ctx.fillRect(sx, y, r, r * 2);
    }
    ctx.globalAlpha = 1;

    stars.forEach(drawStar);
    asteroids.forEach(drawAsteroid);
    particles.forEach((p) => {
      ctx.globalAlpha = p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    });
    ctx.globalAlpha = 1;

    popups.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.font = "bold 16px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p.text, p.x, p.y);
    });
    ctx.globalAlpha = 1;

    if (state === STATE.PLAYING) drawShip();

    ctx.restore();
  }

  // Pre-generated background stars
  const bgStars = Array.from({ length: 90 }, () => [
    rand(0, W), rand(0, H), rand(0.6, 2.2),
  ]);

  // --- Main loop ---
  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
