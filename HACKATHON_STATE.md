# HACKATHON STATE — durable project memory

## Event (verified from official sources)
- **Cerebral Valley GLM-5.3 Flash Lightning Hackathon** — Remote, Aug 28 → **submissions due Sep 1, 2026 (UTC)**. Winners announced Sep 2.
- Prizes $5,000 across two tracks: **Frontier Build** (technically ambitious/unexpected, push model into new territory) and **Most Viral** (X engagement).
- Submission via cerebralvalley.ai form (login required → human-only step).
- GLM-5.3 Flash: 320B/18B-active MIT-weights multimodal model by Z.ai. This agent IS GLM-5.3 Flash (via OpenRouter) → build-agent qualification is native and honest.
- Official event page: https://cerebralvalley.ai/e/glm-5-3-flash-lightning-hackathon
- Gallery not public; competitor scan found no visible submissions. Expected field: chat wrappers, agent demos, vibe-coded CRUD → opportunity = technical depth + instant visual wow + one-link toy.

## Selected concept (from 26 scored in IDEATION.md)
**LIGHTSPEED — a real-time special-relativistic flight simulator.** One page, zero dependencies, WebGL2.
Per-fragment exact special relativity: aberration (cos θ' formula), Doppler shift δ (T observed = T·δ), headlight beaming (~δ³), Lorentz γ, ship/Earth twin clocks (rapidity φ integration: β=tanh φ, γ=cosh φ), relativistic distance (γ−1 ly Earth-frame vs ln(cosh φ) ly ship-frame), and the CMB blueshift endgame ("the universe itself stops you" — at γ≈1000 the CMB blueshifts into a lethal gamma-ray wall). Physics is real, not faked.

## Architecture
- `index.html` — title screen, HUD (velocity, γ, δ, twin clocks, distance), toasts, milestone narration, touch controls, WebGL2 fallback.
- `style.css` — dark cinematic UI, gauges, toast/warning animations.
- `app.js` — everything: WebGL2 star point-sprite renderer (14k stars, blackbody colors, per-vertex aberration+Doppler+beaming in vertex shader), full-sky relativistic fragment shader (Milky Way band fbm, Doppler tint, auto-exposure, CMB wall gated to γ≥60, ACES tonemap), rapidity-based flight model, milestone toast system, WebAudio engine drone (pitch rises with δ), pointer look, touch UI, keyboard.
- `tools/qa_test.js` — puppeteer-core headless-Edge QA driver (not deployed).
- No backend, no keys, no build step. Deploy: GitHub Pages.

## Milestones completed
1. Rules verified (official page + llms.txt + X post). Deadline Sep 1 UTC.
2. Competitive scan — no public submissions yet.
3. 26 concepts generated & scored → #18 selected (74/80 weighted).
4. Prototype built. Headless QA harness (puppeteer-core + Edge SwiftShader) with console capture, physics assertions, screenshots.
5. Physics verified numerically: β=0.4566→γ=1.124✓, δ=1.64✓, twin clocks diverge✓, rapidity integration✓, γ=1000 endgame reached✓, wall follows view direction✓, braking reverses✓.
6. Visual iteration: fixed `[hidden]` CSS override bug; fixed CMB term flooding sky white at γ=9 (re-gated to γ≥60); added auto-exposure; star tunnel strengthened (δ^1.7); band sharpened; saturation-boost pass; dt cap raised.

## Demo arc (60s)
HOOK: starfield sky (real Milky Way band) → ACTION: hold W → TRANSFORMATION: blue shift, aberration tunnel, clocks diverge → WOW: γ=1000 CMB gamma wall + "brake, and go home" → RESULT: release S, sky relaxes back. Milestone toasts narrate the physics at β=0.5/0.9/0.99, γ=7/70/250/600/1000.

## Remaining
- Commit + push + GitHub Pages deploy + live verification.
- Hostile judge / QA / demo / security reviews (subagents).
- Submission text (description, GLM contribution, demo instructions).
- Human-only step: final form submission on cerebralvalley.ai (login required).
