/* Module 2 -- compare two rasters (PPM; PNG if `pngjs` is installed).
 *   node compare.mjs A.ppm B.ppm [--diff out/diff.ppm --scale 6]
 * Prints size, identical-pixel count, PSNR, SSIM, max |diff|; optionally
 * writes an amplified difference image. A missing decoder is reported, never
 * counted as a match. */
import { Framebuffer } from "./raster.mjs";
import { psnr, ssim, pixelStats } from "./metrics.mjs";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export async function load(path) {
  const lp = path.toLowerCase();
  if (lp.endsWith(".ppm")) return Framebuffer.readPPM(path);
  if (lp.endsWith(".png")) {
    // Decode non-interlaced 8-bit RGB/RGBA PNG without an extra dependency.
    const buf = readFileSync(path);
    if (!buf.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) throw new Error("invalid PNG signature");
    let pos = 8, width, height, channels, idat = [];
    while (pos < buf.length) {
      const n = buf.readUInt32BE(pos), type = buf.toString("ascii", pos + 4, pos + 8), data = buf.subarray(pos + 8, pos + 8 + n);
      if (type === "IHDR") {
        width = data.readUInt32BE(0); height = data.readUInt32BE(4);
        if (data[8] !== 8 || ![2,6].includes(data[9]) || data[12] !== 0) throw new Error("PNG must be non-interlaced 8-bit RGB or RGBA");
        channels = data[9] === 6 ? 4 : 3;
      }
      if (type === "IDAT") idat.push(data);
      pos += n + 12;
      if (type === "IEND") break;
    }
    const raw = inflateSync(Buffer.concat(idat)), stride = width * channels;
    const pixels = Buffer.alloc(height * stride);
    const paeth = (a,b,c) => { const p=a+b-c, x=Math.abs(p-a), y=Math.abs(p-b), z=Math.abs(p-c); return x<=y && x<=z ? a : y<=z ? b : c; };
    for (let y=0; y<height; y++) {
      const filter=raw[y*(stride+1)];
      if (filter > 4) throw new Error("invalid PNG filter");
      for (let x=0; x<stride; x++) {
        const i=y*stride+x, left=x>=channels ? pixels[i-channels] : 0, up=y ? pixels[i-stride] : 0, ul=y && x>=channels ? pixels[i-stride-channels] : 0;
        const predictor = filter===0 ? 0 : filter===1 ? left : filter===2 ? up : filter===3 ? Math.floor((left+up)/2) : paeth(left,up,ul);
        pixels[i]=(raw[y*(stride+1)+1+x]+predictor)&255;
      }
    }
    const fb = new Framebuffer(width, height);
    for (let p=0; p<width*height; p++) for (let c=0; c<3; c++) fb.data[p*3+c]=pixels[p*channels+c];
    return fb;
  }
  throw new Error(`unsupported file type: ${path}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
const files = process.argv.slice(2).filter((s) => !s.startsWith("--"));
if (files.length < 2) {
  console.error("usage: node compare.mjs A B [--diff out.ppm --scale N]");
  process.exit(1);
}
const A = await load(files[0]);
const B = await load(files[1]);
if (A.w !== B.w || A.h !== B.h) {
  console.error(`size mismatch: ${A.w}x${A.h} vs ${B.w}x${B.h} -- ` +
    `set renderer.setPixelRatio(1) and an explicit size before exporting.`);
  process.exit(2);
}
const st = pixelStats(A, B);
const p = psnr(A, B);
console.log(`same size ${A.w}x${A.h}   identical pixels: ${st.identical}/${st.total}   ` +
  `PSNR: ${p === Infinity ? "inf" : p.toFixed(1)} dB   SSIM: ${ssim(A, B).toFixed(3)}   ` +
  `max |diff|: ${st.maxAbs}`);

const di = process.argv.indexOf("--diff");
if (di >= 0) {
  const si = process.argv.indexOf("--scale");
  const scale = si >= 0 ? +process.argv[si + 1] : 6;
  const D = new Framebuffer(A.w, A.h);
  for (let i = 0; i < D.data.length; i++)
    D.data[i] = Math.min(255, Math.abs(A.data[i] - B.data[i]) * scale);
  D.writePPM(process.argv[di + 1]);
  console.log(`wrote ${process.argv[di + 1]} (|A-B| x${scale})`);
}

}
