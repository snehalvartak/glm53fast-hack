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

const MODEL_CACHE = "smolbrain-models-v1";

async function getCachedModel(url) {
  try {
    if (!("caches" in window)) return null;
    const cache = await caches.open(MODEL_CACHE);
    return await cache.match(url);
  } catch (e) {
    console.info("[smolbrain] cache read unavailable:", e && e.message);
    return null;
  }
}

async function putCachedModel(url, blob) {
  try {
    if (!("caches" in window)) throw new Error("Cache API unavailable");
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
    const cache = await caches.open(MODEL_CACHE);
    const headers = { "Content-Type": "application/octet-stream" };
    await cache.put(url, new Response(blob, { headers }));
    console.info(`[smolbrain] model cached (${(blob.size / 1e6).toFixed(0)} MB) - next visit loads from disk`);
    return true;
  } catch (e) {
    console.info("[smolbrain] cache write failed (model will re-download next visit):", e && e.message);
    return false;
  }
}

/**
 * Download the model ourselves: precise progress (MB, MB/s, ETA), stall
 * detection, and our own Cache API storage (wllama's built-in downloader
 * goes silent for long stretches on big files - looks frozen).
 */
async function fetchModelWithProgress(url, onProgress) {
  const cached = await getCachedModel(url);
  if (cached) {
    onProgress && onProgress({ phase: "cache", pct: 1, loaded: 1, total: 1 });
    return await cached.blob();
  }

  const resp = await fetch(url);
  if (!resp.ok || !resp.body) throw new Error(`download failed: HTTP ${resp.status}`);
  const total = Number(resp.headers.get("content-length")) || 0;

  const reader = resp.body.getReader();
  const parts = [];
  let loaded = 0;
  let t0 = performance.now();
  let lastTick = t0;
  let lastLoaded = 0;
  let speedMbps = 0;

  while (true) {
    let chunk;
    try {
      chunk = await reader.read();
    } catch (e) {
      throw new Error("download interrupted: " + e.message);
    }
    if (chunk.done) break;
    parts.push(chunk.value);
    loaded += chunk.value.length;

    const now = performance.now();
    if (now - lastTick > 500) {
      speedMbps = (loaded - lastLoaded) / ((now - lastTick) / 1000) / 1e6;
      lastTick = now;
      lastLoaded = loaded;
      const elapsed = (now - t0) / 1000;
      const eta = total && speedMbps > 0.01 ? Math.max(0, (total - loaded) / 1e6 / speedMbps) : null;
      onProgress && onProgress({
        phase: "download",
        pct: total ? loaded / total : 0,
        loaded,
        total,
        mbps: speedMbps,
        etaSec: eta,
        elapsedSec: elapsed,
      });
    }
  }

  const blob = new Blob(parts);
  onProgress && onProgress({ phase: "storing", pct: 0.99, loaded, total: total || loaded });
  const cachedOk = await putCachedModel(url, blob);
  onProgress && onProgress({ phase: cachedOk ? "cached" : "cache-failed", pct: 0.99, loaded, total: total || loaded });
  return blob;
}

/**
 * Load a brain by id. Resolves with brain metadata.
 * onProgress receives { phase, pct, loaded, total, mbps, etaSec } updates.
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

  const blob = await fetchModelWithProgress(brain.url, onProgress);
  onProgress && onProgress({ phase: "wasm", pct: 1, loaded: blob.size, total: blob.size });

  await wllama.loadModel([blob], {
    n_ctx: 2048,
    n_threads: Math.max(2, Math.min(4, Math.floor((navigator.hardwareConcurrency || 4) / 2))),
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
