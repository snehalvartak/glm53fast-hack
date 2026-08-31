# HACKATHON STATE — durable project memory

## Event (verified from official sources)
- **Cerebral Valley GLM-5.3 Flash Lightning Hackathon** — Remote, Aug 28 → **submissions due Sep 1, 2026 (UTC)**. Winners announced Sep 2.
- Prizes $5,000 across two tracks: **Frontier Build** (technically ambitious/unexpected, push model into new territory) and **Most Viral** (X engagement).
- Submission via cerebralvalley.ai form (login required → **human-only step remaining**).
- GLM-5.3 Flash: 320B/18B-active MIT-weights multimodal model by Z.ai. This agent IS GLM-5.3 Flash (via OpenRouter) → build-agent qualification is native and honest.
- Official event page: https://cerebralvalley.ai/e/glm-5-3-flash-lightning-hackathon

## Final artifact: LIGHTSPEED
Real-time special-relativistic flight simulator. Zero dependencies, WebGL2, one page.
**Live: https://snehalvartak.github.io/glm53fast-hack/** | Source: https://github.com/snehalvartak/glm53fast-hack

### What it does
Hold-to-accelerate flight from rest to γ=1000 with exact per-frame special relativity:
- Aberration (cos θ′ = (cos θ − β)/(1 − β cos θ)) — sky compresses into a forward tunnel
- Doppler factor δ = γ(1 + β cos θ) — blue ahead / red behind, blackbody colors shift live
- Headlight beaming (up to δ³, auto-exposure-tamed)
- Rapidity integration (β = tanh φ, γ = cosh φ), twin clocks (τ = φ·ly/c, t = sinh φ·ly/c)
- Waypoint toasts: Proxima Centauri (4.25 ly), Sirius, Vega, Polaris
- Endgame at γ≈1000: CMB furnace (T_obs = 2.725 K × δ — the honest physics, ~5,500 K blaze), warning banner, hot-glow
- Voyage Report on landing: top speed, ship years vs Earth years, distance, "the stars you passed are 963 years older now", one-click copy-share-text
- Autopilot intro (fast thrust until first input), milestone/waypoint toast queue, γ-tape progress bar, cockpit frame/reticle, WebAudio Doppler drone, touch controls, mobile-safe

### Architecture
- `index.html` / `style.css` / `app.js` — the whole app (no build step, no backend, no keys)
- `tools/qa_test.js` — 21-check puppeteer-core headless-Edge QA suite (physics invariants, input edge cases, full thrust→γ1000→brake→reload cycle)
- `tools/qa_report_test.js` — voyage-report flow test
- `IDEATION.md` — 26 scored concepts; `HACKATHON_STATE.md` — this file

### Verification record
- Physics invariants: γ vs β exact to 1e-15, δ = γ(1+β) exact, Earth ≥ ship clocks, HUD matches state
- 21/21 QA checks pass, zero console errors across the full cycle
- Input edge cases fixed & tested: pre-ENGAGE thrust leak, pointercancel stuck-look, alt-tab stuck thrust, multi-touch double-rotation, title-screen invisible ENGAGE button swallowing report clicks (visibility fix)
- Secret scan: clean (no keys/tokens; no backend)
- Live deployment verified as fresh user: autopilot, tunnel, toasts, γ-tape, zero JS errors

### Review history (all addressed)
- Hostile judge: CMB gamma-ray claim was physically false (~6 OOM) → replaced with honest CMB furnace; γ=70 toast contradicted HUD → corrected; δ³ vs δ^1.7 README mismatch → disclosed auto-exposure; error handler blanking live sim → scoped to pre-start; thrust single-var conflicts → key-set + touch var; added waypoints/report/share.
- QA: 2 major + 3 minor bugs found → all fixed, verified by harness.
- Demo review: dead first 3s → autopilot boost (β=0.7 at 3s); toast overwrites → queue; report brake-gated → persistent land prompt + 20s auto-report; share text leads with twin-paradox hook; γ 70–600 dead zone → γ-tape + earlier furnace ramp.

## Demo arc (60s, self-driving)
ENGAGE → autopilot warp (β=0.7 @3s, tunnel @5s) → milestones narrate → CMB furnace @γ1000 (~25s) → "HOLD BRAKE TO LAND" prompt → Voyage Report with share text. Judges can grab controls any time (keyboard/touch/drag-look).

## Submission text (for the form)
**Title:** LIGHTSPEED — a relativistic flight simulator
**Elevator:** Fly a starship to 99.9999% of lightspeed in a browser tab and watch real special relativity distort the sky — aberration, Doppler, headlight beaming, twin-clock time dilation, and a CMB furnace endgame. Every frame is computed from the exact formulas, live in a WebGL shader. Built end-to-end by GLM-5.3 Flash (model → physics → code → art → QA), zero dependencies, one link.
**GLM contribution:** GLM-5.3 Flash is the entire team: concept selection from 26 scored candidates, all code (shaders, renderer, flight model, UI), the physics derivations, visual direction, headless QA (21 automated checks), hostile-judge self-review and fixes, and deployment. No human wrote or edited any line.
**Human-only step remaining:** final form submission at cerebralvalley.ai/hackathon/submit (login-gated).

## Remaining
- (Human) Submit the form before **Sep 1 UTC** using the text above + live URL.
- Optional viral track: post share text on X.
