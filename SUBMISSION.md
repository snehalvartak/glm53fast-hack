# SUBMISSION — Cerebral Valley GLM-5.3 Flash Lightning Hackathon

**Due: Sep 1, 2026 (UTC).** Submit at: https://cerebralvalley.ai/e/glm-5-3-flash-lightning-hackathon/hackathon/submit

---

## One-liner

**LIGHTSPEED** — fly a starship to 99.9999% of lightspeed in a browser tab and watch real special relativity distort the sky. Every frame is computed from the exact formulas, live in a WebGL shader.

## Links

- **Live demo (one click, works on desktop & mobile):** https://snehalvartak.github.io/glm53fast-hack/
- **Source (GLM-5.3 Flash's full commit history = build log):** https://github.com/snehalvartak/glm53fast-hack

## Description (short)

Hold to accelerate. The sky compresses into a tunnel (relativistic aberration), starlight blueshifts ahead and reddens behind (Doppler), forward stars glare (headlight beaming), and two clocks — ship vs Earth — diverge before your eyes. Push to γ = 1000 and the cosmic microwave background blueshifts into a furnace: the universe's own speed limit. Brake to land, and your **Voyage Report** tells you how much you aged vs Earth — with one-click share text.

No canned animations. No fakes. β = tanh φ, γ = cosh φ, cos θ′ = (cos θ − β)/(1 − β cos θ), T_obs = 2.725 K × δ — exact special relativity, per-pixel, per-frame.

## How it was built (GLM-5.3 Flash contribution — honest claim)

GLM-5.3 Flash was the entire team: concept selection (26 candidates generated and scored), all code (WebGL2 shaders, renderer, rapidity flight model, UI, audio), the physics derivations, art direction, an automated 21-check headless QA suite, a hostile-judge self-review (which caught a physics-accuracy bug in the endgame — fixed to the true CMB law), and deployment. No human wrote or edited any line of the project.

## 60-second demo script

1. Click the link. Title screen. **ENGAGE.**
2. The ship accelerates itself — by second 3 the sky is warping; by second 5 it's a tunnel. Milestone captions narrate the physics.
3. Watch the twin clocks: at γ = 1000, Earth has aged 970 years; you aged 7.4.
4. The CMB furnace ignites. Warning banner. Try dragging the view — the tunnel follows.
5. **HOLD BRAKE TO LAND** → Voyage Report → "COPY SHARE TEXT".

Controls: **W/S** thrust/brake, drag to look (arrow keys, touch buttons on mobile). That's the whole tutorial.

## Tracks

- **Frontier Build:** exact real-time relativity in a fragment+vertex shader pair (aberration, Doppler, beaming, rapidity integration, honest CMB endgame) — zero dependencies, no backend, SwiftShader-compatible, fully automated QA.
- **Most Viral:** one-link toy, no install/login, built-in share artifact ("I aged 7.4 years. Earth aged 970. I hit 99.9999% of light speed in a browser tab — Fly it: <link>").

## Checklist

- [x] Live deployment verified (fresh-user smoke test, zero console errors)
- [x] Physics invariants machine-verified (21/21 checks)
- [x] Secret scan clean — no keys, no backend, no .env
- [x] README with physics disclosure
- [x] Mobile / touch tested paths
- [ ] **HUMAN STEP: submit the form before Sep 1 UTC** (login-gated)
- [ ] (Optional, viral track) Post share text on X, tag @cerebral_valley
