# HACKATHON STATE - FINAL

## Project: smolbrain
A tiny open-weights AI that lives in a browser tab and plays Wordle while you
watch it think. No server, no API key, 100% local inference (wasm llama.cpp).

## Live
https://snehalvartak.github.io/glm53fast-hack/
Repo: https://github.com/snehalvartak/glm53fast-hack

## Status: SUBMISSION-READY
- Full episodes verified end-to-end on the live URL (qwen05, 6 turns, 0 retries
  in the clean run; screenshots + report in docs/qa-final).
- Unit tests 14/14 (game logic, action parsing, word lists).
- Demo GIF assembled from real per-turn frames (docs/demo.gif).
- OG image rendered from a real episode (og-image.png).
- Share card: canvas PNG with board, quote, real model name, real tok/s.
- coi-serviceworker enables multi-threaded wasm on GitHub Pages (verified live).
- Brains: Qwen2.5 0.5B (default, 400MB) + Qwen2.5 1.5B. GLM-Edge dropped after
  failing real-world tests (see SUBMISSION.md honest notes).

## Known issues (honest)
- GLM-Edge 1.5B (1.1GB) first-load download stalls in MY headless QA
  environment (battery-throttled machine that sleeps between commands;
  plain-fetch probe of the same URL completes in 43s, so network+browser are
  fine). It works in the local spike (64s load). Listed as selectable option.
- One observed turn-6 generation hang under heavy throttle; Stop button +
  reload recovers (model stays cached).

## What the human must do (agent cannot)
1. Submit via the form: cerebralvalley.ai/e/glm-5-3-flash-lightning-hackathon
   (content prepared in docs/SUBMISSION.md, both tracks).
2. Post to X (draft in docs/X_POST.md, attach docs/demo.gif).

## Architecture recap
- wllama (llama.cpp->wasm) vendored in vendor/wllama; brains from HF CDN with
  CORS, cached by wllama's cache manager.
- Agent contract: engine filters dictionary -> menu of candidates -> brain
  replies {"pick": n, "why": "..."} -> forgiving action extraction (JSON pick,
  JSON g, or any 5-letter word) -> judge with real Wordle duplicate rules ->
  corrective retry (menu restated, played words listed) -> honest melted state.
- UI: board, live token stream with cursor, engine-recommendation comparison,
  result modal, share card viewer with Download PNG + Copy story text.
- Provenance: 100% of code written by GLM-5.3 Flash autonomously; badges in
  site footer + README + card footer link to commit history.
