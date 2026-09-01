import { BRAINS, loadBrain, chat, getLoadedBrain } from "./llm.js";
import { runEpisode } from "./agent.js";
import { N_TURNS } from "./wordle.js";
import { ANSWERS, GUESSES } from "./words.js";

const $ = (id) => document.getElementById(id);
const els = {
  status: $("status"), statusText: $("status-text"),
  setup: $("setup"), brainList: $("brain-list"), btnWake: $("btn-wake"),
  dlBar: $("dl-bar"), dlBarInner: $("dl-bar").firstElementChild, dlLabel: $("dl-label"),
  game: $("game"), board: $("board"), verdict: $("verdict"),
  who: $("who"), speed: $("speed"), turns: $("turns"),
  live: $("live"), liveLbl: $("live-lbl"), liveText: $("live-text"),
  btnNew: $("btn-new"), btnSwitch: $("btn-switch"), btnStop: $("btn-stop"),
  btnPeek: $("btn-peek"), peek: $("peek"),
  overlay: $("overlay"), resultH: $("result-h"), resultP: $("result-p"),
  btnShare: $("btn-share"), btnAgain: $("btn-again"),
  cardHolder: $("card-holder"), cardImg: $("card-img"), cardClose: $("card-close"),
  cardDownload: $("card-download"), cardCopy: $("card-copy"),
};

let selectedBrain = localStorage.getItem("smolbrain.pick") || BRAINS[0].id;
let episode = null;
let abortCtl = null;
let forcedAnswer = null;
let currentAnswer = null;
let liveTokens = 0;
let liveT0 = 0;

function setStatus(text, cls) {
  els.statusText.textContent = text;
  els.status.className = cls || "";
}

/* ---------- setup screen ---------- */
function renderBrains() {
  els.brainList.innerHTML = "";
  for (const b of BRAINS) {
    const card = document.createElement("div");
    card.className = "brain" + (b.id === selectedBrain ? " selected" : "");
    card.innerHTML = `
      <span class="pick"></span>
      <div class="name">${b.label}</div>
      <div class="blurb">${b.blurb}</div>
      <div class="meta"><span>${(b.size / 1e9).toFixed(1)} GB download</span><span>local</span></div>`;
    card.onclick = () => {
      selectedBrain = b.id;
      localStorage.setItem("smolbrain.pick", b.id);
      renderBrains();
    };
    els.brainList.appendChild(card);
  }
}
renderBrains();

els.btnWake.onclick = async () => {
  els.btnWake.disabled = true;
  els.dlBar.style.display = "block";
  els.dlLabel.style.display = "block";
  setStatus("downloading brain", "busy");
  const brain = BRAINS.find((b) => b.id === selectedBrain);
  const t0 = performance.now();
  const fmt = (s) => (s >= 60 ? `${Math.floor(s / 60)}m${Math.round(s % 60)}s` : `${Math.round(s)}s`);
  try {
    const loaded = await loadBrain(selectedBrain, (p) => {
      if (p.phase === "cache") {
        els.dlBarInner.style.width = "100%";
        els.dlLabel.textContent = `${brain.label}: already cached, loading from disk...`;
      } else if (p.phase === "storing") {
        els.dlBarInner.style.width = "99%";
        els.dlLabel.textContent = `storing in browser cache for next time...`;
      } else if (p.phase === "cached") {
        els.dlBarInner.style.width = "100%";
        els.dlLabel.textContent = `cached \u2713 - next visit loads instantly from disk`;
      } else if (p.phase === "cache-failed") {
        els.dlLabel.textContent = `(could not cache - it will re-download next visit)`;
      } else if (p.phase === "wasm") {
        els.dlBarInner.style.width = "100%";
        els.dlLabel.textContent = `compiling + loading brain into wasm (cached for next time)`;
      } else {
        els.dlBarInner.style.width = ((p.pct || 0) * 100).toFixed(1) + "%";
        const bits = [
          `${brain.label}: ${(p.pct * 100).toFixed(0)}%`,
          `${(p.loaded / 1e6).toFixed(0)}/${p.total ? (p.total / 1e6).toFixed(0) + " MB" : "?"}`,
          `${(p.mbps || 0).toFixed(1)} MB/s`,
        ];
        if (p.etaSec != null) bits.push(`eta ${fmt(p.etaSec)}`);
        bits.push(`elapsed ${fmt((performance.now() - t0) / 1000)}`);
        els.dlLabel.textContent = bits.join("  \u00B7  ");
      }
    });
    // warm-up probe (small generation) so first real turn isn't slow
    setStatus("waking brain", "busy");
    els.dlLabel.textContent = "warming up (cached after this)";
    const tw = performance.now();
    await chat([{ role: "user", content: "Say OK." }], { maxTokens: 12, temperature: 0 });
    setStatus("ready", "ready");
    els.dlLabel.textContent = `brain online in ${fmt((performance.now() - t0) / 1000)} (load ${fmt((performance.now() - tw) / 1000)})`;
    els.who.textContent = loaded.realName || loaded.label;
    startGame();
  } catch (e) {
    console.error(e);
    els.dlLabel.textContent = "failed: " + (e.message || e) + " \u2014 reload the page and try again";
    setStatus("error", "");
    els.btnWake.disabled = false;
  }
};

/* ---------- board ---------- */
function buildBoard() {
  els.board.innerHTML = "";
  for (let r = 0; r < N_TURNS; r++) {
    const row = document.createElement("div");
    row.className = "row";
    for (let c = 0; c < 5; c++) {
      const tile = document.createElement("div");
      tile.className = "tile";
      row.appendChild(tile);
    }
    els.board.appendChild(row);
  }
}

function paintTurn(turn, guess, fb) {
  const row = els.board.children[turn - 1];
  for (let i = 0; i < 5; i++) {
    const tile = row.children[i];
    tile.textContent = guess[i] || "";
    tile.classList.add(fb[i]);
  }
}

function clearBoard() {
  buildBoard();
  els.verdict.innerHTML = "";
}

/* ---------- live stream ---------- */
function liveStart(label) {
  liveTokens = 0;
  liveT0 = performance.now();
  els.live.style.display = "block";
  els.liveLbl.textContent = label;
  els.liveText.textContent = "";
  const cur = document.createElement("span");
  cur.className = "cursor";
  els.liveText.appendChild(cur);
}
function liveToken(delta) {
  liveTokens++;
  const cur = els.liveText.querySelector(".cursor");
  cur.insertAdjacentText("beforebegin", delta);
  const sec = (performance.now() - liveT0) / 1000;
  if (sec > 0.4) els.speed.textContent = `${(liveTokens / sec).toFixed(1)} tok/s`;
}
function liveEnd() {
  els.live.style.display = "none";
  const sec = (performance.now() - liveT0) / 1000;
  els.speed.textContent = `${(liveTokens / Math.max(sec, 0.01)).toFixed(1)} tok/s`;
}

/* ---------- game flow ---------- */
async function startGame() {
  episode = null;
  els.setup.style.display = "none";
  els.game.style.display = "grid";
  clearBoard();
  els.turns.innerHTML = "";
  els.btnStop.style.display = "inline-block";
  setStatus("thinking", "busy");

  const answer = forcedAnswer || ANSWERS[Math.floor(Math.random() * ANSWERS.length)];
  currentAnswer = answer;
  els.peek.style.display = "none";
  abortCtl = new AbortController();

  await runEpisode({
    answer,
    chat,
    temperature: getLoadedBrain().temp,
    signal: abortCtl.signal,
    callbacks: {
      onTurnStart: (turn) => {
        liveStart(`turn ${turn}: thinking\u2026`);
        els.verdict.textContent = `turn ${turn} of ${N_TURNS}`;
      },
      onToken: (delta) => liveToken(delta),
      onRetry: () => {
        const t = document.createElement("div");
        t.className = "turn";
        t.innerHTML = `<div class="t-head"><span class="retry-badge">garbage output, retrying</span></div>`;
        els.turns.appendChild(t);
      },
      onTurnResult: ({ turn, guess, fb, why, best }) => {
        liveEnd();
        paintTurn(turn, guess, fb);
        const t = document.createElement("div");
        t.className = "turn";
        const whyTxt = why ? escapeHtml(why) : "";
        const engineNote = best && best !== guess
          ? `<div class="raw">engine would have played ${best.toUpperCase()}</div>`
          : best === guess ? `<div class="raw">matches the engine's pick</div>` : "";
        t.innerHTML = `
          <div class="t-head">
            <span class="t-n">turn ${turn}</span>
            <span style="font-family:var(--mono);font-weight:700;letter-spacing:0.15em">${guess.toUpperCase()}</span>
          </div>
          ${whyTxt ? `<div class="why">\u201C${whyTxt}\u201D</div>` : ""}
          ${engineNote}`;
        els.turns.appendChild(t);
        els.turns.scrollTop = els.turns.scrollHeight;
      },
      onEnd: (rec) => {
        liveEnd();
        els.btnStop.style.display = "none";
        episode = rec;
        if (rec.win) {
          els.verdict.innerHTML = `<span class="win">SOLVED in ${rec.turns}/${N_TURNS}</span>`;
          setStatus("solved", "ready");
        } else if (rec.failedAttempts.length && rec.turns > 0) {
          els.verdict.innerHTML = `<span class="lose">brain melted after turn ${rec.turns} &mdash; word was ${rec.answer.toUpperCase()}</span>`;
          setStatus("melted", "");
        } else {
          els.verdict.innerHTML = `<span class="lose">the word was ${rec.answer.toUpperCase()}</span>`;
          setStatus("failed", "");
        }
        setTimeout(showResult, 700);
      },
    },
  }).catch((e) => {
    console.error(e);
    liveEnd();
    setStatus("error", "");
    els.verdict.textContent = "brain crashed: " + (e.message || e);
  });
}

function showResult() {
  const rec = episode;
  if (!rec) return;
  els.resultH.textContent = rec.win
    ? `Solved in ${rec.turns}/${N_TURNS}`
    : rec.failedAttempts.length && rec.turns > 0
      ? `Brain melted (${rec.turns}/${N_TURNS})`
      : `Failed after ${rec.turns}`;
  els.resultH.className = rec.win ? "win" : "lose";
  const brain = getLoadedBrain();
  els.resultP.innerHTML = rec.win
    ? `The ${esc(brain.realName)} brain chewed through ${rec.stats.tokens} tokens at ${rec.stats.tokps.toFixed(1)} tok/s &mdash; all inside this tab. The word was <b>${rec.answer.toUpperCase()}</b>.`
    : `The word was <b>${rec.answer.toUpperCase()}</b>. The ${esc(brain.realName)} brain is ${rec.stats.tokens} tokens older and no wiser. It happens. Small brain, big dreams.`;
  els.overlay.classList.add("open");
}

els.btnShare.onclick = () => renderCard(episode);
els.btnAgain.onclick = () => { els.overlay.classList.remove("open"); startGame(); };
els.btnNew.onclick = () => startGame();
els.btnSwitch.onclick = () => {
  if (abortCtl) abortCtl.abort();
  els.game.style.display = "none";
  els.setup.style.display = "block";
  els.btnWake.disabled = false;
  setStatus("idle", "");
};
els.btnStop.onclick = () => { if (abortCtl) abortCtl.abort(); };
els.btnPeek.onclick = () => {
  els.peek.style.display = "block";
  els.peek.textContent = "the word is: " + (currentAnswer || "(revealed at the end)");
};
els.cardClose.onclick = () => els.cardHolder.classList.remove("open");

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function esc(s) { return escapeHtml(String(s)); }

/* ---------- share card (canvas) ---------- */
const CARD_W = 1000, CARD_H = 1250;

function renderCard(rec) {
  if (!rec) return;
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W; canvas.height = CARD_H;
  const g = canvas.getContext("2d");
  const brain = getLoadedBrain() || { realName: "Qwen2.5 0.5B", label: "Qwen2.5 0.5B" };

  // bg
  const grad = g.createLinearGradient(0, 0, 0, CARD_H);
  grad.addColorStop(0, "#161028");
  grad.addColorStop(1, "#0a0a10");
  g.fillStyle = grad; g.fillRect(0, 0, CARD_W, CARD_H);

  // wordmark
  g.fillStyle = "#ff8fab";
  g.font = "800 64px Consolas, monospace";
  g.fillText("smolbrain", 70, 120);
  g.fillStyle = "#9b98b0";
  g.font = "28px Segoe UI, sans-serif";
  g.fillText("a tiny AI that lives in your tab", 70, 168);

  // model + verdict
  g.fillStyle = "#eceaf6";
  g.font = "700 42px Segoe UI, sans-serif";
  const verdict = rec.win ? `SOLVED IN ${rec.turns}/6` : `FAILED (the word was ${rec.answer.toUpperCase()})`;
  g.fillStyle = rec.win ? "#3fd68f" : "#ff8fab";
  g.font = "800 54px Segoe UI, sans-serif";
  g.fillText(verdict, 70, 268);
  g.fillStyle = "#9b98b0";
  g.font = "30px Consolas, monospace";
  g.fillText(`${brain.realName || brain.label} \u2022 ${rec.stats.tokps.toFixed(1)} tok/s \u2022 ${rec.stats.tokens} tokens`, 70, 318);

  // board
  const cell = 92, gap = 10, bx = (CARD_W - (5 * cell + 4 * gap)) / 2, by = 380;
  const rows = rec.history.length;
  for (let r = 0; r < rows; r++) {
    const { guess, fb } = rec.history[r];
    for (let c = 0; c < 5; c++) {
      const x = bx + c * (cell + gap), y = by + r * (cell + gap);
      g.fillStyle = fb[c] === "correct" ? "#3fd68f" : fb[c] === "present" ? "#ffd166" : "#2b2b3d";
      roundRect(g, x, y, cell, cell, 14);
      g.fill();
      g.fillStyle = fb[c] === "correct" ? "#06281a" : fb[c] === "present" ? "#332600" : "#c9c7dd";
      g.font = "800 48px Consolas, monospace";
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(guess[c].toUpperCase(), x + cell / 2, y + cell / 2 + 2);
      g.textAlign = "left"; g.textBaseline = "alphabetic";
    }
  }

  // funniest why + per-turn lines
  const whys = rec.history.filter((h) => h.why);
  let y = by + rows * (cell + gap) + 78;
  const quote = whys.length ? whys[whys.length - 1].why : "";
  if (quote) {
    g.fillStyle = "#eceaf6";
    g.font = "italic 36px Georgia, serif";
    wrapText(g, `\u201C${quote}\u201D`, 70, y, CARD_W - 140, 46);
    y += 80;
  }
  g.font = "26px Consolas, monospace";
  for (const h of rec.history) {
    if (y > CARD_H - 210) break;
    g.fillStyle = "#7d7a94";
    g.fillText(`${h.guess.toUpperCase().padEnd(8, " ")}`, 70, y);
    g.fillStyle = "#5d5a74";
    g.fillText((h.why ? `"${h.why.slice(0, 58)}"` : "(no explanation, classic)").slice(0, 74), 210, y);
    y += 42;
  }

  // footer
  g.fillStyle = "#5d5a74";
  g.font = "26px Consolas, monospace";
  g.fillText("100% in-browser \u2022 no server \u2022 no API", 70, CARD_H - 100);
  g.fillStyle = "#ffd166";
  g.fillText("github.com/snehalvartak/glm53fast-hack", 70, CARD_H - 62);
  g.fillStyle = "#3a3750";
  g.font = "22px Consolas, monospace";
  g.fillText("built autonomously by GLM-5.3 Flash", 70, CARD_H - 28);

  const url = canvas.toDataURL("image/png");
  els.cardImg.src = url;
  els.cardHolder.classList.add("open");
  let lastBlob = null;
  canvas.toBlob((blob) => { lastBlob = blob; });

  els.cardDownload.onclick = () => {
    const a = document.createElement("a");
    a.href = url; a.download = "smolbrain-episode.png";
    a.click();
  };
  els.cardCopy.onclick = async () => {
    const brain = getLoadedBrain();
    const verdict = rec.win ? `solved Wordle in ${rec.turns}/6` : `failed Wordle (answer was ${rec.answer.toUpperCase()})`;
    const lines = rec.history.map((h) => `${h.guess.toUpperCase()} \u2014 ${h.why || "(no explanation, classic)"}`);
    const text = [
      `a ${brain.realName || brain.label} brain (1.5B params, running entirely inside my browser tab) just ${verdict}.`,
      ``,
      ...lines,
      ``,
      `no server. no API. the model lives in the tab: https://snehalvartak.github.io/glm53fast-hack/`,
      `100% of the code was written by GLM-5.3 Flash, autonomously.`,
    ].join("\n");
    try { await navigator.clipboard.writeText(text); els.cardCopy.textContent = "copied!"; } catch {}
  };
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function wrapText(g, text, x, y, maxW, lineH) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const w of words) {
    const test = line + w + " ";
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, x, yy);
      line = w + " ";
      yy += lineH;
    } else line = test;
  }
  g.fillText(line, x, yy);
}

/* QA hooks: allow automation to drive the game deterministically */
if (new URLSearchParams(location.search).has("qa")) {
  window.__qa = {
    pickBrain: (id) => { selectedBrain = id; localStorage.setItem("smolbrain.pick", id); renderBrains(); },
    wake: () => els.btnWake.click(),
    start: startGame,
    state: () => ({ episode, brain: getLoadedBrain() ? getLoadedBrain().id : null }),
    setAnswer: (w) => { forcedAnswer = w; },
    renderCard: (rec) => renderCard(rec),
  };
}
