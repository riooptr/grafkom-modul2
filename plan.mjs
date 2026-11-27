/* Module 2 -- load a floor plan (metres, y-up) and render it as 2D primitives.
 * The single worldToScreen() has the y-flip and origin baked in -- unit-tested
 * in tests.mjs on a known point. */
import { readFileSync } from "node:fs";
import { Framebuffer, polyline, triangle } from "./raster.mjs";

export const CATEGORY_RGB = {
  // viridis 5-step ramp (luminance varies -> CVD- and grayscale-safe, Module 1)
  wall:   [68, 1, 84],
  cella:  [59, 82, 139],
  stair:  [33, 145, 140],
  shrine: [94, 201, 98],
  axis:   [253, 231, 37],
};

export function loadPlan(path = "myplan.json") {
  return JSON.parse(readFileSync(path, "utf8"));
}

/** metres (y-up) -> screen pixels (y-down), given the plan's scale + origin
 * and the framebuffer height. Deterministic; the ONLY place the flip lives. */
export function makeWorldToScreen(plan, H) {
  const s = plan.scale_px_per_m;
  const [ox, oy] = plan.origin_m;
  return ([xm, ym]) => [
    Math.round((xm + ox) * s),
    Math.round(H - 1 - (ym + oy) * s),
  ];
}

export function renderPlan(fb, plan, { fillSilhouette = false } = {}) {
  const w2s = makeWorldToScreen(plan, fb.h);
  if (fillSilhouette && plan.silhouette) {
    const p = plan.silhouette.points.map(w2s);
    // Ear clipping: the traced outline is concave, so a triangle fan is invalid.
    const signed = p.reduce((sum, a, i) => { const b = p[(i + 1) % p.length]; return sum + a[0]*b[1] - b[0]*a[1]; }, 0);
    const verts = signed < 0 ? [...p].reverse() : [...p];
    const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    while (verts.length > 3) {
      let found = false;
      for (let i=0; i<verts.length; i++) {
        const a=verts[(i+verts.length-1)%verts.length], b=verts[i], c=verts[(i+1)%verts.length];
        if (cross(a,b,c) <= 0) continue;
        if (verts.some((q,j) => j!==i && j!==(i+1)%verts.length && j!==(i+verts.length-1)%verts.length && cross(a,b,q)>=0 && cross(b,c,q)>=0 && cross(c,a,q)>=0)) continue;
        triangle(fb,a,b,c,[230,236,245]); verts.splice(i,1); found=true; break;
      }
      if (!found) throw new Error("Cannot triangulate silhouette; check for duplicate or self-intersecting vertices");
    }
    if (verts.length === 3) triangle(fb, ...verts, [230,236,245]);
  }
  let segs = 0;
  for (const pl of plan.polylines) {
    const pts = pl.points.map(w2s);
    const rgb = CATEGORY_RGB[pl.category] || [255, 255, 255];
    polyline(fb, pts, rgb, !!pl.closed);
    segs += pl.points.length - 1 + (pl.closed ? 1 : 0);
  }
  return segs;
}

export function newFramebufferForPlan(plan, w, h) {
  const fb = new Framebuffer(w, h, [18, 18, 22]);
  return fb;
}
