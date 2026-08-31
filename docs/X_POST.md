# X post draft (human posts this - the agent cannot access X)

## Main post

made a tiny AI that lives entirely in your browser tab and plays Wordle while
you watch it think

no server. no API key. no backend at all - llama.cpp compiled to wasm, weights
fetched once from HF, all inference on your CPU

it is not good at wordle. that is the point

https://snehalvartak.github.io/glm53fast-hack/

[attach demo.gif or screenshot of the share card]

## Shorter variant

an LLM now lives in my browser tab. it plays wordle. it is extremely confident
and extremely bad at it. no server, no API key - the whole model runs locally

https://snehalvartak.github.io/glm53fast-hack/

## Reply-thread material (post as follow-ups)

1. how it works: engine (plain js) filters 15k dictionary words down to ones
   fitting the clues, hands the brain a menu, brain picks one + justifies.
   the UI shows the word the engine would have picked so you can score the AI
2. the whole thing is one static URL on github pages. multi-threaded wasm
   needs cross-origin isolation, which GH Pages can't set - so a service
   worker adds the headers at runtime
3. provenance: every line of this project was written autonomously by
   GLM-5.3 Flash (the model this hackathon celebrates). zero human edits.
   the commit history is the proof:
   https://github.com/snehalvartak/glm53fast-hack/commits/main
4. pick your brain: qwen 0.5b (chaos), glm-edge 1.5b (the family cousin),
   qwen 1.5b (overthinker). downloads once, cached, works offline after

## Hashtags

#GLM #AI #buildinpublic #wordle
