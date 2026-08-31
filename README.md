# LIGHTSPEED — a relativistic flight simulator

Fly a starship from rest to **99.9999% the speed of light** in your browser and watch special relativity distort the universe in real time. No fakes, no canned animation — every frame is computed from the exact formulas of special relativity, live in a WebGL shader.

**▶ Play: open `index.html`, or run any static server (e.g. `python -m http.server 8123`). No build, no dependencies.**

## What you'll see

- **Relativistic aberration** — as you accelerate, the entire sky compresses into a tunnel of starlight ahead of you
- **Relativistic Doppler shift** — starlight ahead blueshifts; behind you it reddens into darkness
- **Headlight beaming** — forward stars brighten by up to δ³ (tamed by an auto-exposure pass so detail survives)
- **Time dilation** — twin clocks show your ship time vs Earth time; at γ = 1000, a millennium passes on Earth while you age 7 years
- **The endgame** — push too far and the cosmic microwave background blueshifts into a **furnace** ahead: at γ ≈ 1000 the relic glow of the Big Bang concentrates into a blinding stellar-temperature blaze. The universe itself is your speed limit. Brake, and go home.

## Controls

| Action | Input |
|---|---|
| Thrust / brake | hold **W** / **S** (or arrow keys, or on-screen buttons on touch) |
| Look | drag with mouse / finger |

## The physics (honest math)

Flight is integrated in **rapidity** φ: β = tanh φ, γ = cosh φ. Each star's observed direction uses the aberration formula cos θ′ = (cos θ − β)/(1 − β cos θ) (directions expressed in the observer frame), its observed temperature scales by the Doppler factor δ = γ(1 + β cos θ), and its brightness is boosted by up to δ³ before an auto-exposure pass. The Milky Way is procedural fbm noise in the rest frame, correctly aberrated per-pixel. The HUD clocks integrate proper time vs coordinate time exactly (τ = φ·ly/c, t = sinh φ·ly/c). The endgame uses the true CMB law, T_obs = 2.725 K × δ.

On-board clocks assume 1 g proper acceleration (1 ly/c ≈ 0.97 yr); game time is compressed for playability — a note for the purists.

## Tech

One HTML file + one CSS file + one JS file. Zero dependencies. WebGL2 (SwiftShader-compatible), WebAudio drone that rises in pitch with the Doppler factor. Tested headless (puppeteer + Edge) for physics correctness and render integrity.

Built end-to-end by **GLM-5.3 Flash** (model → code → physics → art → QA), for the Cerebral Valley GLM-5.3 Flash Lightning Hackathon.
