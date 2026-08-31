# HACKATHON STATE

## Event
GLM-5.3 Flash Lightning Hackathon (Cerebral Valley), Aug 28 - Sep 1 2026.
Tracks: Frontier Build + Most Viral. Same project may enter both.
Today: Aug 31, 2026. Under ~24h remain. MOVE FAST.

## Hard constraints
- No API keys of any kind. Submission must be zero-backend static site.
- Deploy: GitHub Pages (gh authenticated as snehalvartak). Pages does NOT allow custom
  headers -> use coi-serviceworker to enable crossOriginIsolation for wasm threads.
- Authoring machine is battery-throttled (~1 tok/s wasm inference). QA works but slow.
  Do not misread slowness here as product failure.
- Authoring GPU: Intel HD 520 (no usable WebGPU).

## Selected project (after pivot away from WebGL demos per user instruction)
"smolbrain" - a tiny open-weights AI that lives in a browser tab and plays Wordle.
- Inference: @wllama/wllama 3.6.1 (llama.cpp WASM, multithreaded), models fetched at
  runtime from HF CDN (CORS ok), cached by wllama cache manager.
- Default model: zai GLM-Edge-1.5B chat Q4_K_M (theme tie-in), via
  mradermacher/glm-edge-1.5b-chat-GGUF.
  Fast option: bartowski Qwen2.5-0.5B-Instruct Q4_K_M (374MB).
- Agent loop: game state -> prompt -> streamed JSON action -> validate -> retry once
  on malformed JSON -> observe result. Tiny outputs (~40 tokens/turn).
- Share: canvas-rendered episode card PNG + copyable text.
- Provenance hook: 100% of code written autonomously by GLM-5.3 Flash (this agent).
  Honest, verifiable via git history.

## Proven facts (spike in tests/spike/, do not re-derive)
- wllama v3 API: new Wllama({ default: path/to/wllama.wasm });
  wllama.loadModelFromUrl(url, { n_ctx, n_threads, progressCallback });
  wllama.createChatCompletion({ messages, max_tokens, temperature, stream:true,
  onData(chunk) }) -> Promise<void>, text arrives in chunk.choices[0].delta.content.
- HF CDN fetch works cross-origin (CORS *). COOP/COEP credentialless on own server
  enables multithread (pthreadPoolSize 4 works headless).
- GLM-Edge-1.5B arch IS supported by llama.cpp wasm. Qwen2.5-0.5B too.
- wllama caches model; reload is fast after first download.

## Phase plan
1. Build product (src/, index.html, vendored wllama, coi-serviceworker).
2. Wordle first, excellent. Then tic-tac-toe duel if time.
3. QA: puppeteer e2e full episode + unit tests for game logic.
4. Deploy GH Pages, verify coi-serviceworker + real episode on live URL.
5. README, demo GIF, X post draft, submission form content.

## Integrity notes
- Never fake tokens/sec, engagement, or model identity. Show real model name from metadata.
- Mention first-load download size honestly in UI.
