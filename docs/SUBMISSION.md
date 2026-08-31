# Submission content

## Track(s)
Both: Frontier Build (primary) + Most Viral.

## Project name
smolbrain

## URL
https://snehalvartak.github.io/glm53fast-hack/

## Repo
https://github.com/snehalvartak/glm53fast-hack

## One-liner
A tiny open-weights AI that lives entirely in your browser tab and plays
Wordle while you watch it think. No server, no API key: llama.cpp compiled to
WebAssembly runs a 0.5B model on your CPU inside a static GitHub Pages URL.

## Description (longer)
smolbrain downloads a small language model straight into the browser (GGUF
weights from Hugging Face, cached locally), then runs an autonomous Wordle
agent fully on-device:

- a JS "engine" computes which of 14,855 dictionary words still fit all clues
- the brain streams a JSON decision (which candidate + why) token by token
- a real Wordle judge (duplicate-letter aware) scores the guess
- malformed output triggers a corrective retry loop - or an honest
  "brain melted" end state
- episodes render into a shareable PNG card with the brain's best quote
- the answer stays hidden during play (spoiler "peek" button for skeptics)
  and is always revealed at the end

Engineering notes:
- multi-threaded wasm inference via SharedArrayBuffer; GitHub Pages cannot
  set COOP/COEP headers, so a service worker injects them at runtime
- cross-origin model downloads bypass the SW (large streamed responses stall
  through respondWith in Chromium)
- live tok/s and model identity are read from real GGUF metadata, never faked

## Why it can win Frontier
It is not a wrapper around an API: the entire inference stack ships inside a
URL. Agentic loop + neuro-symbolic split + systems work around browser
constraints, all verifiable in the repo.

## Why it can win Viral
One click to open, ~60s to first visible thought. Watching a tiny model
confidently explain a terrible Wordle move is inherently screenshot-able, and
the share card is designed for X. The provenance story - the hackathon's own
model (GLM-5.3 Flash) built the whole thing autonomously - is in the footer
of the site itself, with commit history as proof.

## Honest notes
- Small models fail often; the product treats failure as content (retries,
  melted states) rather than hiding it.
- First load downloads 0.4-1.1 GB depending on brain.
- Multithreading is Chromium-first; other browsers fall back to single thread.
- The authoring machine was battery-throttled (~0.2-0.5 tok/s); modern laptops
  run several times faster.
- A GLM-Edge 1.5B brain was tested and dropped: unreliable first-load in
  real-world tests. Qwen2.5 brains (Apache-2.0) proved solid end-to-end.
