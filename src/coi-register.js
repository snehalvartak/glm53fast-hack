/**
 * Cross-origin isolation service worker.
 * GitHub Pages cannot set COOP/COEP headers, so the SW re-serves responses with
 * them attached. This enables SharedArrayBuffer / wasm multithreading (wllama).
 * Standard technique (coi-serviceworker pattern, MIT). Reloads page once on first
 * registration so headers take effect.
 */
if (!window.crossOriginIsolated && "serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    const swUrl = new URL("coi-serviceworker.js", location.href).href;
    const reg = await navigator.serviceWorker.register(swUrl);
    if (reg.active && !navigator.serviceWorker.controller) {
      // first activation: take control then reload once
      await navigator.serviceWorker.ready;
      location.reload();
    } else if (!reg.active) {
      navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
    }
  });
}
