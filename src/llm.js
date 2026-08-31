import { Wllama } from "../vendor/wllama/index.js";

export const BRAINS = [
  {
    id: "qwen05",
    label: "Qwen2.5 0.5B",
    blurb: "smallest & fastest, maximum chaos",
    url: "https://huggingface.co/bartowski/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/Qwen2.5-0.5B-Instruct-Q4_K_M.gguf",
    size: 400_000_000,
    temp: 0.6,
  },
  {
    id: "glm-edge",
    label: "GLM-Edge 1.5B",
    blurb: "the hackathon family's own smol brain",
    url: "https://huggingface.co/mradermacher/glm-edge-1.5b-chat-GGUF/resolve/main/glm-edge-1.5b-chat.Q4_K_M.gguf",
    size: 1_100_000_000,
    temp: 0.7,
  },
  {
    id: "qwen15",
    label: "Qwen2.5 1.5B",
    blurb: "slower, pretends to think harder",
    url: "https://huggingface.co/bartowski/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/Qwen2.5-1.5B-Instruct-Q4_K_M.gguf",
    size: 1_100_000_000,
    temp: 0.7,
  },
];

let wllama = null;
let loadedBrain = null;

export function getLoadedBrain() {
  return loadedBrain;
}

/**
 * Load a brain by id. Resolves with { name, tokpsProbe } metadata.
 * onProgress({ pct, loaded, total }) during download.
 * Cached by wllama after first download: second load is fast.
 */
export async function loadBrain(brainId, onProgress) {
  const brain = BRAINS.find((b) => b.id === brainId);
  if (!brain) throw new Error("unknown brain " + brainId);
  if (wllama && loadedBrain && loadedBrain.id === brainId) return loadedBrain;
  if (wllama) {
    await wllama.exit();
    wllama = null;
  }
  if (!wllama) {
    wllama = new Wllama({ default: new URL("vendor/wllama/wasm/wllama.wasm", location.href).href });
  }
  await wllama.loadModelFromUrl(brain.url, {
    n_ctx: 2048,
    n_threads: Math.max(2, Math.min(4, Math.floor((navigator.hardwareConcurrency || 4) / 2))),
    progressCallback: ({ loaded, total }) => {
      if (onProgress && total) onProgress({ pct: loaded / total, loaded, total });
    },
  });
  const meta = wllama.getModelMetadata();
  loadedBrain = {
    ...brain,
    realName: (meta.meta && meta.meta["general.name"]) || brain.label,
    realSize: (meta.meta && meta.meta["general.size_label"]) || "",
  };
  return loadedBrain;
}

/**
 * Stream a chat completion. Calls onToken(delta) per token.
 * Returns full text. Enforces a total token budget via max_tokens.
 */
export async function chat(messages, { maxTokens = 96, temperature = 0.7, onToken } = {}) {
  if (!wllama || !loadedBrain) throw new Error("no brain loaded");
  let text = "";
  let t0 = performance.now();
  let nTok = 0;
  await wllama.createChatCompletion({
    messages,
    max_tokens: maxTokens,
    temperature,
    stream: true,
    stop_token_ids: undefined,
    onData: (chunk) => {
      const d = chunk.choices?.[0]?.delta?.content;
      if (typeof d === "string") {
        text += d;
        nTok++;
        if (onToken) onToken(d, text);
      }
    },
  });
  const sec = (performance.now() - t0) / 1000;
  return { text, tokens: nTok, sec, tokps: sec > 0 ? nTok / sec : 0 };
}
