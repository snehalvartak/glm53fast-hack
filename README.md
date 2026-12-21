# smolbrain

**A tiny open-weights AI that lives in your browser tab and plays Wordle while you watch it think.**

No server. No API key. No sign-in. Open the page, download a ~400 MB "brain"
(a 0.5-billion-parameter language model as GGUF), and from then on the entire
agent runs locally on your machine: llama.cpp compiled to WebAssembly, running
multi-threaded inside your tab, streaming its tiny reasoning token by token.

Live: **https://snehalvartak.github.io/glm53fast-hack/**

## Why this is different

Most "AI demos" are a thin client in front of a datacenter. smolbrain is the
opposite: **the whole thing is the client**. The model weights, the inference
runtime, the agent loop, the game engine — all of it ships inside a static
GitHub Pages URL and runs on your hardware.

It is also an honest look at what small models are actually like. A 1.5B brain
is confident, verbose, and frequently wrong — and watching it explain, in
streaming text, why it just wasted a guess on SANGA is the entire show.

## How it works

```
browser tab
  +-- coi-serviceworker  (adds COOP/COEP at runtime -> SharedArrayBuffer on GitHub Pages)
  +-- wllama             (llama.cpp -> WebAssembly, pthreads, worker-isolated)
  |     +-- GGUF weights fetched once from Hugging Face CDN, cached in the browser
  +-- agent loop
  |     1. engine (plain JS) filters the 14,855-word dictionary down to words
  |        consistent with every clue so far (greens/yellows/grays)
  |     2. engine shows the brain a short menu of candidates
  |     3. the brain streams JSON: {"pick": <menu number>, "why": "..."}
  |     4. engine judges the guess (real Wordle rules, duplicate-letter aware),
  |        renders feedback, retries once if the brain emits garbage
  +-- share card          (canvas-rendered PNG of the episode)
```

The split is deliberate: pattern-matching over a dictionary is what classical
code is good at; choosing a strategy and justifying it is what (even a tiny)
language model adds. Neither pretends to be the other. The UI always shows
which word the engine would have played, so you can score the brain yourself.

## The brains

| brain | size | vibe |
|---|---|---|
| Qwen2.5 0.5B (default) | ~0.4 GB | fastest download, maximum chaos |
| Qwen2.5 1.5B | ~1.1 GB | slower, pretends to think harder |

Weights are fetched directly from Hugging Face at runtime and stored in the
browser's Cache Storage on first download - the second visit loads from disk
in seconds (watch for the "cached" marker). If caching failed (private window,
cleared site data), it re-downloads. Model identity shown in the UI is read
from the GGUF metadata; tokens/sec shown is measured live. The answer word
stays hidden during play (there's a spoiler "peek" button if you want to
verify the tiles yourself) and is always revealed when the episode ends.

## Browser support (read this)

**Use Chrome or Edge.** They are the recommended browsers: smolbrain needs
SharedArrayBuffer for multi-threaded wasm inference, and the service-worker
trick that enables it on GitHub Pages is Chromium-first. Other browsers fall
back to single-threaded inference (2-4x slower) or may not run the model at
all. Private/incognito windows do not persist the model cache.

## Honest limitations

- Small models fail a lot — malformed JSON, repeating guesses, confidently
  wrong strategy. The agent handles this with retries and an explicit
  "brain melted" end state rather than hiding it.
- First load downloads a real file (0.4–1.1 GB). It is a whole brain.
- Inference speed depends on your CPU. Modern laptops stream comfortably;
  old ones give you time to make coffee.
- Multithreading needs Chrome/Edge (the service-worker isolation trick is
  Chromium-first). Other browsers fall back to single-threaded inference.
- Your guesses, the answer, and the weights never leave your device.

## Provenance

**100% of the code in this repository was written autonomously by GLM-5.3
Flash** (the model this hackathon celebrates), acting as a coding agent with
no human edits. The full commit history — including dead ends and reverts —
is the proof:

https://github.com/snehalvartak/glm53fast-hack/commits/main

## Development

```sh
npm test        # unit tests (game logic, action parsing) - node --test
npm run qa      # end-to-end: real browser, real model, full episode + screenshots
npm run serve   # local static server with COOP/COEP headers
```

QA runs the real model end-to-end in headless Chromium and saves screenshots
to `docs/qa*/`. See `tests/qa.mjs`.

## License

Original project software is [MITNC-1.0 licensed](LICENSE). MITNC is source-available, not OSI open source. The change does not revoke previously granted rights. The vendored wllama build keeps its own MIT
license; model weights are subject to their own licenses on Hugging Face.
