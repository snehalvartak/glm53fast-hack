# Ideation — 26 Concepts, Scored

Tracks: **Frontier Build** (technically insane, unexpected, push GLM into new territory) and **Most Viral** (X engagement). Deadline Sep 1 UTC. One day of build time. GLM-5.3 Flash (this agent) builds everything; artifact must be a zero-backend, one-link, instantly-loadable experience (GitHub Pages deploy, no secrets, no API keys at runtime — judges click and it works).

Scores 1–10. W = weighted total (Originality x2, Technical x2, Visual x2, Viral x2, Reliability x2, Feasibility/time x1.5, Demo-arc x1.5).

| # | Concept | Orig | Tech | Vis | Viral | Reliab | Feas | Demo | W | Verdict |
|---|---------|------|------|-----|-------|--------|------|------|---|---------|
| 1 | Infinite-zoom procedural city (canvas) | 5 | 6 | 7 | 6 | 7 | 5 | 6 | 59 | Done before |
| 2 | One-file browser OS (terminal, WM, apps) | 3 | 7 | 5 | 5 | 8 | 6 | 5 | 56 | Saturated |
| 3 | Game of Life that computes Life | 7 | 8 | 5 | 5 | 6 | 4 | 5 | 56 | Niche, slow wow |
| 4 | Microphone-sculpted 3D terrain | 4 | 6 | 7 | 6 | 7 | 6 | 6 | 59 | Common |
| 5 | DOM elements fall into physics world | 5 | 6 | 6 | 7 | 8 | 7 | 6 | 63 | "Google gravity" exists |
| 6 | Soft-body creature zoo from typed words | 6 | 7 | 7 | 7 | 6 | 5 | 7 | 64 | Physics risk |
| 7 | One-file WebGL path tracer (real-time GI) | 6 | 9 | 8 | 6 | 7 | 5 | 6 | 66 | Shader-risk, seen often |
| 8 | Procedural universe: planet→city→room seamless zoom | 7 | 8 | 8 | 7 | 6 | 3 | 7 | 66 | Too big for 1 day |
| 9 | 1M-agent GPU flocking that spells your text | 6 | 9 | 9 | 9 | 5 | 5 | 8 | 67 | GPGPU fragile; strong |
| 10 | Emergent city traffic, 10k autonomous cars | 6 | 8 | 7 | 7 | 7 | 4 | 7 | 64 | Big build |
| 11 | Black-hole gravitational lensing shader (Interstellar) | 6 | 9 | 10 | 8 | 7 | 6 | 8 | 68 | Strong; shadertoy precedent |
| 12 | Falling-sand reaction sandbox | 4 | 6 | 7 | 8 | 8 | 7 | 7 | 62 | Very common |
| 13 | Evolution gym: creatures evolve to walk, hall of fame | 6 | 8 | 6 | 8 | 6 | 5 | 8 | 65 | Similar demos exist |
| 14 | Hyperbolic-plane arcade (non-Euclidean maze game) | 8 | 7 | 6 | 5 | 7 | 5 | 6 | 64 | Hard to read visually |
| 15 | 4D toy: slice/rotate tesseracts, 4D minesweeper | 8 | 8 | 6 | 6 | 7 | 5 | 5 | 65 | Confusing in 10s test |
| 16 | Powers-of-Ten scroll: Planck → observable universe | 6 | 6 | 8 | 7 | 8 | 6 | 7 | 66 | Content-heavy |
| 17 | 13KB demoscene intro (cinematic 3D in one tiny file) | 8 | 9 | 8 | 7 | 7 | 5 | 7 | 67 | Size story needs explaining |
| 18 | Real-time relativistic flight simulator (correct aberration, Doppler, beaming, time dilation, CMB endgame) | 9 | 9 | 9 | 8 | 8 | 6 | 9 | 74 | **SELECTED** |
| 19 | GPU murmuration only (subset of 9) | 6 | 9 | 9 | 8 | 5 | 5 | 8 | 66 | Merged into 9 |
| 20 | Scroll-driven "life of a photon" narrative | 7 | 6 | 8 | 7 | 8 | 6 | 7 | 66 | Passive |
| 21 | Generative piano: each key seeds an infinite composition | 5 | 6 | 7 | 7 | 8 | 7 | 7 | 64 | Common |
| 22 | Terrain erosion fluid sim you can terraform | 6 | 8 | 8 | 6 | 6 | 4 | 6 | 63 | Compute-heavy |
| 23 | Ant-colony pheromone mandalas (GPU) | 5 | 8 | 9 | 6 | 6 | 6 | 6 | 65 | Pretty but static arc |
| 24 | "Atlas of Emergence": 30 curated one-screen sims | 6 | 7 | 8 | 7 | 8 | 5 | 6 | 66 | Diffuse wow |
| 25 | Orbital n-body sandbox with slingshot puzzle levels | 5 | 7 | 7 | 6 | 8 | 6 | 7 | 63 | Common |
| 26 | Time-lapse universe: Big Bang → heat death in 90s interactive | 8 | 7 | 9 | 7 | 6 | 4 | 8 | 68 | Scope risk |

## Selected: #18 — RELATIVISTIC FLIGHT SIMULATOR

One HTML file. WebGL. Hold a key to accelerate a starship toward *c*. Real special-relativistic rendering, computed per-fragment in a shader:

- **Relativistic aberration** — stars crowd toward your direction of motion (cos θ' = (cos θ − β)/(1 − β cos θ))
- **Relativistic Doppler shift** — colors shift blue ahead, red behind; stars behind you leave your view
- **Headlight beaming** — intensity boost ~δ³ ahead
- **Time dilation HUD** — twin clocks (ship vs Earth) visibly diverge; live γ
- **The punchline endgame** — at ultra-relativistic β the CMB blueshifts from microwaves into a lethal gamma-ray wall: "the universe itself stops you." Real physics, memorable narrative arc.

**Why it wins the tests:**
- 10-second test: hold W → the entire sky visibly warps within 2 seconds.
- Wow test: "Wait — is this *real* relativity?" Yes. Exact formulas, no fakery.
- 60-second demo: accelerate → colors invert → stars compress into a tunnel → clocks diverge → gamma wall → decelerate back to the quiet night sky.
- Viral: "I flew a spaceship to 99.99% the speed of light in my browser" is a one-line share. No explanation needed. No login, no install.
- Reliability: one static file, no backend, no keys, graceful WebGL2 fallback.

GLM-5.3 Flash contribution: 100% of the code, physics derivations, art direction, and iteration were authored by this GLM-5.3 Flash agent.
