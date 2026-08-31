import { judge, feedbackLine, isValidGuess, N_TURNS } from "./wordle.js";

const SYSTEM = `You are a word-guessing AI playing Wordle. Every reply must be EXACTLY one JSON object and nothing else, like this example:
{"g":"slate","why":"common letters to start"}
Legend for history: green(N) = that letter is correct at position N. yellow = letter is in the word but at a different position. gray = letter is not in the word at all.`;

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

function turnPrompt(turn, history) {
  const lines = history.map((h) => h.line);
  return [
    `Wordle turn ${turn} of ${N_TURNS}.`,
    history.length ? `History:\n${lines.join("\n")}` : "No guesses yet.",
    `Pick a NEW 5-letter English word that fits the history. Reply with one JSON object: "g" = your 5-letter word, "why" = short reason.`,
  ].join("\n");
}

/**
 * Runs one Wordle episode with the loaded brain.
 * callbacks:
 *   onToken(delta, fullText)     - live stream of the model's current output
 *   onTurnStart(turn)            - before generation of a turn
 *   onTurnResult({guess, fb, line, why, raw, retries})  - after a valid guess is judged
 *   onRetry(rawText)             - model emitted garbage; retrying
 *   onEnd({win, turns, answer, stats})
 * Returns the episode record.
 */
export async function runEpisode({ answer, chat, temperature = 0.7, callbacks = {}, isGuessValid, signal }) {
  const messages = [{ role: "system", content: SYSTEM }];
  const history = [];
  const failedAttempts = [];
  const stats = { tokens: 0, sec: 0, tokps: 0, retries: 0 };
  let win = false;

  for (let turn = 1; turn <= N_TURNS; turn++) {
    if (signal && signal.aborted) break;
    callbacks.onTurnStart && callbacks.onTurnStart(turn);

    messages.push({ role: "user", content: turnPrompt(turn, history) });

    let raw = "";
    let guess = null;
    let why = "";

    for (let attempt = 0; attempt < 3; attempt++) {
      const prevGuesses = history.map((h) => h.guess.toUpperCase());
      const res = await chat(messages, { maxTokens: 96, temperature, onToken: callbacks.onToken });
      stats.tokens += res.tokens;
      stats.sec += res.sec;
      raw = res.text.trim();
      const obj = extractJson(raw);
      const g = obj ? String(obj.g || "").toLowerCase() : "";
      if (isValidGuess(g) && !prevGuesses.includes(g.toUpperCase()) && (!isGuessValid || isGuessValid(g))) {
        guess = g;
        why = String(obj.why || "").slice(0, 140);
        messages.push({ role: "assistant", content: raw.slice(0, 200) });
        break;
      }
      stats.retries++;
      failedAttempts.push(raw.slice(0, 200));
      callbacks.onRetry && callbacks.onRetry(raw);
      messages.push({ role: "assistant", content: raw.slice(0, 200) });
      messages.push({
        role: "user",
        content: `Invalid: not JSON with a NEW English 5-letter word. Words already used: ${prevGuesses.join(", ") || "none"}. Reply with one JSON object: {"g":"a different 5-letter word","why":"short"}`,
      });
    }

    if (!guess) {
      // model malfunctioned 3x: honest end
      break;
    }

    const fb = judge(guess, answer);
    const line = feedbackLine(guess, fb);
    history.push({ guess, fb, line, why });
    callbacks.onTurnResult && callbacks.onTurnResult({ turn, guess, fb, line, why, raw });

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
