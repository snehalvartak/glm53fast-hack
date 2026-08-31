// Assemble docs/qa*/frame-*.png into a compact demo GIF.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import gifencPkg from "gifenc";
const { GIFEncoder, quantize, applyPalette } = gifencPkg;
import { PNG } from "pngjs";

const dir = process.argv[2] || "docs/qa-glm";
const out = process.argv[3] || "docs/demo.gif";
const W = 640;

const frames = readdirSync(dir).filter((f) => f.startsWith("frame-") && f.endsWith(".png")).sort();
if (!frames.length) { console.log("no frames in " + dir); process.exit(1); }

const gif = GIFEncoder();
for (const f of frames) {
  const png = PNG.sync.read(readFileSync(join(dir, f)));
  const scale = W / png.width;
  const H = Math.round(png.height * scale);
  // nearest-neighbor downscale
  const dst = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) {
    const sy = Math.min(png.height - 1, Math.round(y / scale));
    for (let x = 0; x < W; x++) {
      const sx = Math.min(png.width - 1, Math.round(x / scale));
      const si = (sy * png.width + sx) * 4, di = (y * W + x) * 4;
      dst[di] = png.data[si]; dst[di + 1] = png.data[si + 1];
      dst[di + 2] = png.data[si + 2]; dst[di + 3] = 255;
    }
  }
  const palette = quantize(dst, 64);
  const idx = applyPalette(dst, palette);
  gif.writeFrame(idx, W, H, { palette, delay: 1400 });
  console.log("frame:", f);
}
gif.finish();
writeFileSync(out, gif.bytes());
console.log("wrote", out, `(${frames.length} frames)`);
