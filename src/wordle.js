// Pure Wordle logic. No DOM. Unit-tested from Node.

export const N_TURNS = 6;

/**
 * Standard Wordle feedback with correct duplicate-letter handling.
 * guess, answer: 5-letter lowercase strings.
 * Returns array of "correct" | "present" | "absent" per position.
 */
export function judge(guess, answer) {
  const res = new Array(5).fill("absent");
  const rest = {};
  for (let i = 0; i < 5; i++) {
    if (guess[i] === answer[i]) res[i] = "correct";
    else rest[answer[i]] = (rest[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (res[i] === "correct") continue;
    if (rest[guess[i]] > 0) {
      res[i] = "present";
      rest[guess[i]]--;
    }
  }
  return res;
}

/**
 * Compact, prompt-friendly rendering of feedback for one guess.
 * e.g. "CRANE: R green(3), A yellow(1) means A exists but not pos1, others gray"
 * We use a terse canonical form the model can learn within one episode:
 * "CRANE -> c=gray r=gray a=green(3) n=gray e=gray"
 */
export function feedbackLine(guess, fb) {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const tag = fb[i] === "correct" ? `green(${i + 1})` : fb[i] === "present" ? "yellow" : "gray";
    parts.push(`${guess[i]}=${tag}`);
  }
  return `${guess.toUpperCase()} -> ${parts.join(" ")}`;
}

export function isValidGuess(g, guessSet) {
  return typeof g === "string" && /^[a-zA-Z]{5}$/.test(g);
}

/**
 * Constraints implied by feedback so far; used to build a tiny state line.
 * Returns { greens: [char|null x5], present: Set, absent: Set }
 */
export function constraints(history) {
  const greens = [null, null, null, null, null];
  const present = new Set();
  const absent = new Set();
  for (const { guess, fb } of history) {
    for (let i = 0; i < 5; i++) {
      if (fb[i] === "correct") greens[i] = guess[i];
      else if (fb[i] === "present") present.add(guess[i]);
      else if (!present.has(guess[i]) && !greens.includes(guess[i])) absent.add(guess[i]);
    }
  }
  return { greens, present, absent };
}

/**
 * Words from the dictionary that fit every clue in history (approximate
 * duplicate-letter handling: greens fixed, no absent letters, all present
 * letters included, present letters not repeating their old position).
 */
export function filterCandidates(guesses, history) {
  const { greens, present, absent } = constraints(history);
  // present letters already satisfied by a green occurrence count once less
  const presentList = [...present].filter((ch) => !greens.includes(ch));
  return guesses.filter((w) => {
    for (let i = 0; i < 5; i++) {
      if (greens[i] && w[i] !== greens[i]) return false;
    }
    for (const ch of absent) if (w.includes(ch)) return false;
    for (const ch of presentList) {
      if (!w.includes(ch)) return false;
      // must not be only at a position where it was seen yellow
      let ok = false;
      for (let i = 0; i < 5; i++) {
        if (w[i] === ch && greens[i] !== ch && w[i] !== greens[i]) { ok = true; break; }
      }
      // (yellow-position exclusion: at least one occurrence outside green slots)
      if (!ok) return false;
    }
    return true;
  });
}

/**
 * Cheap expected-information score: average number of candidates that would
 * remain if w were the guess and the true answer were each candidate c.
 * Lower = more informative. O(menu * pool).
 */
export function expectedRemaining(w, pool) {
  let total = 0;
  for (const c of pool) {
    const fb = judge(w, c);
    const sub = filterCandidates(pool, [{ guess: w, fb }]);
    total += sub.length;
  }
  return total / Math.max(pool.length, 1);
}
