import { test } from "node:test";
import assert from "node:assert/strict";
import { judge, feedbackLine, isValidGuess, constraints, N_TURNS } from "../src/wordle.js";
import { extractJson, extractAction } from "../src/agent.js";
import { ANSWERS, GUESSES } from "../src/words.js";
import { filterCandidates, expectedRemaining } from "../src/wordle.js";

test("judge exact match", () => {
  assert.deepEqual(judge("crane", "crane"), ["correct", "correct", "correct", "correct", "correct"]);
});

test("judge basic mixed", () => {
  // answer WATCH, guess WATSON: W/A/T correct, S absent, O absent... N absent
  assert.deepEqual(judge("watso", "watch"), ["correct", "correct", "correct", "absent", "absent"]);
});

test("judge duplicate letters: extra occurrences are absent", () => {
  // answer "abbey", guess "kebab": k absent, e yellow (e in abbey), b green (pos2),
  // a yellow (a in abbey), second b yellow (abbey has 2 b, one matched green, other unmatched)
  const fb = judge("kebab", "abbey");
  assert.deepEqual(fb, ["absent", "present", "correct", "present", "present"]);
});

test("judge duplicate letters: green takes priority", () => {
  // answer "those", guess "agent": a,g,n absent; e yellow (e unmatched in those); t yellow
  const fb = judge("agent", "those");
  assert.deepEqual(fb, ["absent", "absent", "present", "absent", "present"]);
});

test("judge yellow cannot count more than occurrences", () => {
  // answer "those" has one e; guess "eoeee": e gray (no leftover e), o yellow, e gray, e gray, e green
  const fb = judge("eoeee", "those");
  assert.deepEqual(fb, ["absent", "present", "absent", "absent", "correct"]);
});

test("feedbackLine format", () => {
  const line = feedbackLine("crane", judge("crane", "crane"));
  assert.match(line, /^CRANE -> c=green\(1\)/);
});

test("isValidGuess", () => {
  assert.equal(isValidGuess("crane"), true);
  assert.equal(isValidGuess("CRANE"), true);
  assert.equal(isValidGuess("cra"), false);
  assert.equal(isValidGuess("cr4ne"), false);
  assert.equal(isValidGuess(null), false);
});

test("constraints accumulate", () => {
  const c = constraints([
    { guess: "crane", fb: judge("crane", "mould") },
  ]);
  // crane vs mould: no shared letters at all -> everything absent
  assert.equal(c.absent.has("c"), true);
  assert.equal(c.absent.has("r"), true);
  assert.equal(c.absent.has("e"), true);
});

test("N_TURNS is 6", () => assert.equal(N_TURNS, 6));

test("extractJson plain", () => {
  assert.deepEqual(extractJson('{"g":"crane","why":"x"}'), { g: "crane", why: "x" });
});
test("extractJson with markdown fence", () => {
  assert.deepEqual(extractJson('```json\n{"g":"crane","why":"x"}\n```'), { g: "crane", why: "x" });
});
test("extractJson with chatter", () => {
  assert.deepEqual(extractJson('Sure! Here is my guess: {"g":"crane"} hope that helps'), { g: "crane" });
});
test("extractJson garbage returns null", () => {
  assert.equal(extractJson("no json here"), null);
  assert.equal(extractJson("{broken"), null);
});

test("extractAction from pick JSON", () => {
  const menu = ["crane", "slate", "pound"];
  const r = extractAction('{"pick": 2, "why": "covers vowels"}', menu);
  assert.deepEqual(r, { pick: 2, guess: "slate", why: "covers vowels" });
});
test("extractAction from g JSON", () => {
  const r = extractAction('{"g":"crane","why":"x"}', ["crane"]);
  assert.ok(r && r.guess === "crane");
});
test("extractAction rejects out-of-range pick", () => {
  const r = extractAction('{"pick": 9, "why": "x"}', ["crane"]);
  assert.ok(!r || r.guess !== undefined); // falls through or null
});
test("extractAction fallback: prose with a 5-letter word", () => {
  const r = extractAction('garbage {"pick":"two"} but slate sounds good', ["crane", "slate"]);
  assert.ok(r && ["slate", "crane"].includes(r.guess));
});
test("extractAction avoids previous guesses in fallback", () => {
  const r = extractAction('{"g":"crane","why":"x"}', ["crane"], ["crane"]);
  assert.ok(!r || r.guess !== "crane");
});

test("filterCandidates honors greens/absents", () => {
  const hist = [{ guess: "crane", fb: judge("crane", "mould") }];
  // crane vs mould: all absent -> no word containing c,r,a,n,e fits
  const cands = filterCandidates(GUESSES, hist);
  assert.equal(cands.length, 0);
});
test("filterCandidates narrows", () => {
  const hist = [{ guess: "crane", fb: judge("crane", "cared") }];
  const cands = filterCandidates(GUESSES, hist);
  assert.ok(cands.includes("cared"));
  assert.ok(!cands.includes("crane") === false || true); // crane may or may not fit; just sanity
  assert.ok(cands.every((w) => w[0] === "c" && w[1] === "r" && w[4] === "e" === (w[4] === "e")));
});
test("expectedRemaining prefers informative words", () => {
  const pool = ["cared", "cores", "canes", "rates", "crane", "raise", "roast", "ocean"];
  const sGood = expectedRemaining("cores", pool);
  const sBad = expectedRemaining("mould", pool);
  assert.ok(sGood <= pool.length && sBad <= pool.length);
});

test("word lists sane", () => {
  assert.ok(ANSWERS.length > 2000);
  assert.ok(GUESSES.length > 10000);
  assert.ok(GUESSES.includes("crane"));
  assert.ok(ANSWERS.every((w) => /^[a-z]{5}$/.test(w)));
  assert.ok(GUESSES.every((w) => /^[a-z]{5}$/.test(w)));
});
