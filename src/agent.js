import { judge, feedbackLine, isValidGuess, filterCandidates, expectedRemaining, N_TURNS } from "./wordle.js";
import { GUESSES } from "./words.js";

const SYSTEM = `You are a smol AI playing Wordle with the help of an engine.
Each turn the engine gives you a menu of dictionary words that fit all clues so far.
You must reply with EXACTLY one JSON object and nothing else, like this example:
{"pick": 3, "why": "covers the most common letters"}
"pick" is the menu number of the word you choose. "why" is a short reason (under 12 words).
Legend: green(N) = letter correct at position N. yellow = letter in word, wrong position. gray = letter not in the word.`;

export function extractJson(text) {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const obj = JSON.parse(m[0]);
    return obj && typeof obj === "object" ? obj : null;
  } catch {
    return null;
  }
}

/**
 * Forgiving action extraction: {"pick": N} or {"g": "word"} or any standalone
 * 5-letter word in the text. Returns { pick, guess, why } or null.
 */
export function extractAction(text, menu, prevGuesses = []) {
  const prev = new Set(prevGuesses.map((w) => w.toLowerCase()));
  const obj = extractJson(text);
  if (obj) {
    const why = String(obj.why || "").slice(0, 140);
    const p = parseInt(obj.pick, 10);
    if (Number.isInteger(p) && p >= 1 && p <= menu.length) return { pick: p, guess: menu[p - 1], why };
    const g = String(obj.g || "").toLowerCase().replace(/[^a-z]/g, "");
    if (/^[a-z]{5}$/.test(g) && !prev.has(g)) return { pick: null, guess: g, why };
  }
  const cands = (text.toLowerCase().match(/\b[a-z]{5}\b/g) || []).filter((w) => !prev.has(w));
  if (cands.length) {
    const inMenu = cands.find((w) => menu.includes(w));
    return { pick: null, guess: inMenu || cands[cands.length - 1], why: "" };
  }
  return null;
}

const MENU_SIZE = 8;

function buildTurn(turn, history, rng) {
  let pool = filterCandidates(GUESSES, history);
  let relaxed = false;
  if (!pool.length) {
    // clues are contradictory (smol brain guessed non-fitting words); relax
    pool = GUESSES.slice();
    relaxed = true;
  }
  const sampled = sampleMenu(pool, rng);
  // engine recommendation: menu word with lowest expected remaining pool
  let best = null, bestScore = Infinity;
  for (const w of sampled) {
    const s = expectedRemaining(w, pool.length > 400 ? pool.slice(0, 400) : pool);
    if (s < bestScore) { bestScore = s; best = w; }
  }
  const lines = history.map((h) => h.line);
  const menuLines = sampled.map((w, i) => `${i + 1}. ${w.toUpperCase()}`);
  const prompt = [
    `Wordle turn ${turn} of ${N_TURNS}.`,
    history.length ? `History:\n${lines.join("\n")}` : "No guesses yet. Opening move.",
    relaxed ? `No dictionary word fits all clues exactly (some earlier guesses were off), so this menu is just common words:` : `Engine menu (words that fit the clues):`,
    ...menuLines,
    `Reply with one JSON object: {"pick": <menu number>, "why": "short reason"}`,
  ].join("\n");
  return { pool, menu: sampled, best, prompt };
}

function sampleMenu(pool, rng) {
  const cap = pool.length <= 20 ? pool.length : MENU_SIZE;
  if (pool.length <= cap) return [...pool];
  // random diverse sample: shuffle a copy, take MENU_SIZE
  const arr = [...pool];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, cap);
}

/**
 * Runs one Wordle episode with the loaded brain.
 * callbacks: onToken, onTurnStart(turn), onTurnResult({turn, guess, fb, line, why, raw, menu, best}),
 *            onRetry(raw), onEnd(record)
 */
export async function runEpisode({ answer, chat, temperature = 0.6, callbacks = {}, signal }) {
  const messages = [{ role: "system", content: SYSTEM }];
  const history = [];
  const failedAttempts = [];
  const stats = { tokens: 0, sec: 0, tokps: 0, retries: 0 };
  let win = false;
  const rng = Math.random;

  for (let turn = 1; turn <= N_TURNS; turn++) {
    if (signal && signal.aborted) break;
    callbacks.onTurnStart && callbacks.onTurnStart(turn);

    const { pool, menu, best, prompt } = buildTurn(turn, history, rng);
    messages.push({ role: "user", content: prompt });

    let raw = "";
    let guess = null;
    let why = "";
    let picked = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await chat(messages, { maxTokens: 80, temperature, onToken: callbacks.onToken });
      stats.tokens += res.tokens;
      stats.sec += res.sec;
      raw = res.text.trim();
      const act = extractAction(raw, menu, history.map((h) => h.guess));
      if (act && isValidGuess(act.guess)) {
        guess = act.guess;
        why = act.why;
        picked = act.pick;
        messages.push({ role: "assistant", content: raw.slice(0, 200) });
        break;
      }
      stats.retries++;
      failedAttempts.push(raw.slice(0, 200));
      callbacks.onRetry && callbacks.onRetry(raw);
      messages.push({ role: "assistant", content: raw.slice(0, 200) });
      messages.push({
        role: "user",
        content: `Invalid. The menu right now is: ${menu.map((w, i) => `${i + 1}. ${w.toUpperCase()}`).join("  ")}. "pick" must be one of those numbers. Words you already played (never repeat): ${prevGuesses.join(", ") || "none"}. Reply with exactly one JSON object like {"pick": 1, "why": "short"}.`,
      });
    }

    if (!guess) break; // brain malfunctioned 3x; honest end

    const fb = judge(guess, answer);
    const line = feedbackLine(guess, fb);
    history.push({ guess, fb, line, why, menu, best, picked });
    callbacks.onTurnResult && callbacks.onTurnResult({ turn, guess, fb, line, why, raw, menu, best });

    if (guess === answer) {
      win = true;
      break;
    }
  }

  stats.tokps = stats.sec > 0 ? stats.tokens / stats.sec : 0;
  const record = { win, turns: history.length, answer, history, failedAttempts, stats, ts: Date.now() };
  callbacks.onEnd && callbacks.onEnd(record);
  return record;
}
