/* coi-serviceworker: serves same responses plus COOP/COEP headers.
 * Enables crossOriginIsolated on static hosts (GitHub Pages) that cannot set headers.
 * Based on the well-known coi-serviceworker pattern (MIT). */
if (!self.crossOriginIsolated && typeof self.clients !== "undefined" && typeof self.registration !== "undefined") {
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

  self.addEventListener("fetch", (event) => {
    const r = event.request;
    if (r.cache === "only-if-cached" && r.mode !== "same-origin") return;
    // only intercept navigations (to add COOP/COEP to the document);
    // everything else must bypass the SW - streaming 1 GB model files
    // through respondWith stalls in Chromium
    const url = new URL(r.url);
    if (r.mode !== "navigate" || url.origin !== self.location.origin) return;
    event.respondWith(
      (async () => {
        try {
          if (r.mode === "navigate") {
            const resp = await fetch(r);
            const body = await resp.arrayBuffer();
            return new Response(body, {
              status: resp.status,
              headers: withCoep({
                ...filterHeaders(resp.headers),
                "Cross-Origin-Embedder-Policy": "credentialless",
                "Cross-Origin-Opener-Policy": "same-origin",
              }),
            });
          }
          return await fetch(r);
        } catch (e) {
          return new Response(JSON.stringify({ error: String(e) }), { status: 500 });
        }
      })()
    );
  });
}

function withCoep(headers) {
  const h = new Headers(headers);
  return h;
}

function filterHeaders(headers) {
  const out = {};
  for (const [k, v] of headers.entries()) {
    if (["content-encoding", "content-length", "transfer-encoding"].includes(k.toLowerCase())) continue;
    out[k] = v;
  }
  return out;
}
