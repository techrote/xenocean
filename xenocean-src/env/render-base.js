// render-base: substance rendering (owner: A4 optics/visual workstream). Runs at render order 0,
// before optics.js (order 10). Only cells with envSub != 0 are touched, so the legacy tank (no
// scene, envSub all zero) is pixel-identical to v2.
//
// Each substance is tinted toward its colour (themed: pulled toward the active pixel theme's hue
// mapping so scenes stay coherent with the Colourway) and gets cheap, deterministic fine-scale
// detail from per-cell hashes and the core's own position-space surface texture (soilTex,
// surfaceFine, surfaceFacet): strata banding for regolith/sediment, crystalline facets for ice,
// glinting seams for minerals, brushed panels + rivets for hull metal, a specular streak for glass,
// edge highlights for pipes, angular facets for rock. A substance may force a style with
// desc.detail = 'strata'|'ice'|'mineral'|'metal'|'glass'|'pipe'|'rock'|'none' and scale it with desc.detailAmt.
const K_NONE = 0, K_STRATA = 1, K_ICE = 2, K_MINERAL = 3, K_METAL = 4, K_GLASS = 5, K_PIPE = 6, K_ROCK = 7;
const KIND_BY_NAME = {none: K_NONE, strata: K_STRATA, ice: K_ICE, mineral: K_MINERAL, metal: K_METAL, glass: K_GLASS, pipe: K_PIPE, rock: K_ROCK};
const tint = new Float32Array(256 * 4); // themed r,g,b,mix per substance
const kindOf = new Uint8Array(256), typeOf = new Int16Array(256), grainOf = new Float32Array(256), amtOf = new Float32Array(256);
let builtTheme = -1, builtCount = 0;
function kindFor(s) {
  if (s.detail && KIND_BY_NAME[s.detail] != null) return KIND_BY_NAME[s.detail];
  // env-core accepts both declarative tag arrays and Sets.
  const t = s.tags instanceof Set ? s.tags : new Set(s.tags || []);
  if (t.has('ice')) return K_ICE;
  if (t.has('mineral')) return K_MINERAL;
  if (t.has('glass')) return K_GLASS;
  if (t.has('pipe')) return K_PIPE;
  if (t.has('structure')) return K_METAL;
  if (t.has('granular') || t.has('regolith')) return K_STRATA;
  if (t.has('rock')) return K_ROCK;
  return K_NONE;
}
function themed(rgb) {
  // Blend the substance colour with its mapping through the active pixel theme (keeps identity:
  // ice stays icy, but warms/cools with the Colourway).
  try {
    const theme = PIXEL_THEMES[P.pixelTheme];
    if (!theme || !theme.h) return rgb;
    const hx = '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    const m = pixelRGB(hx);
    return rgb.map((v, k) => v + (m[k] - v) * .4);
  } catch (e) { return rgb; }
}
function rebuild() {
  tint.fill(0); kindOf.fill(0);
  for (const s of ENV.substances) if (s.rgb) {
    const k = s.id * 4, c = themed(s.rgb);
    tint[k] = c[0]; tint[k + 1] = c[1]; tint[k + 2] = c[2]; tint[k + 3] = s.mix;
    kindOf[s.id] = kindFor(s); typeOf[s.id] = s.type ?? -1; grainOf[s.id] = s.grain ?? .12; amtOf[s.id] = s.detailAmt ?? 1;
  }
  builtTheme = P.pixelTheme; builtCount = ENV.substances.length;
}
rebuild();
ENV.on('sceneLoaded', rebuild);

// per-row strata tone table (deterministic, independent of Math.random)
let strataTab = new Int8Array(0);
function ensureStrata() {
  const n = H + 64;
  if (strataTab.length === n) return;
  strataTab = new Int8Array(n);
  let band = 0, left = 0, tone = 0;
  for (let y = 0; y < n; y++) {
    if (left-- <= 0) { band++; const h = ENV.hashSeed('strata', band); left = 2 + h % 6; tone = ((h >>> 8) % 37) - 18; }
    strataTab[y] = tone;
  }
}

ENV.on('render', d => {
  if (builtTheme !== P.pixelTheme || builtCount !== ENV.substances.length) rebuild();
  const sub = envSub, wld = world;
  const tex = soilTex, fine = surfaceFine, facet = surfaceFacet;
  const texOK = tex && tex.length === N && fine && fine.length === N && facet && facet.length === N;
  let any = false;
  for (let i = 0; i < N; i++) {
    const s = sub[i]; if (!s) continue;
    const k = s * 4, m = tint[k + 3]; if (!m) continue;
    const t = wld[i];
    // only tint when the cell still holds the material the substance belongs to (protects against stale subs)
    const st = typeOf[s]; if (st >= 0 && st !== t) continue;
    if (!any) { any = true; ensureStrata(); }
    const p = i << 2, h = (Math.imul(i, 2654435761) >>> 24) & 255;
    // keep a little of the legacy shading/texture for pixel grain
    const g = 1 + grainOf[s] * (h / 255 - .5);
    let r = d[p] + (tint[k] * g - d[p]) * m, gg = d[p + 1] + (tint[k + 1] * g - d[p + 1]) * m, b = d[p + 2] + (tint[k + 2] * g - d[p + 2]) * m;
    const kind = kindOf[s];
    if (kind && texOK) {
      const x = i % W, y = (i - x) / W, f = fine[i], q = tex[i] - 128;
      let v = 0, wr = 0, wb = 0;
      if (kind === K_STRATA) {
        // wavy horizontal strata + angular grain flecks
        v = strataTab[(y + 32 + (q >> 3)) | 0] * .8 + (f - 128) * .09;
        if (f > 247) v += 26; else if (f < 5) v -= 22;
      } else if (kind === K_ICE) {
        const fc = facet[i];
        v = fc === -57 ? 20 : fc * .22;          // bright fracture lines between crystal facets
        if (f > 250) { v += 38; wb = 10; }        // occasional sparkle
        v += q * .06;
      } else if (kind === K_MINERAL) {
        const sv = Math.sin(x * .29 + y * .17 + q * .06);
        if (sv > .9) { v = 46 * (sv - .9) * 10; wr = 14; } // metallic seam glints
        else v = facet[i] * .2 + (f - 128) * .08;
      } else if (kind === K_METAL) {
        const px = x & 15, py = y % 10;
        if (px === 0 || py === 0) v = -26;          // panel seams
        else if ((px === 2 || px === 13) && (py === 2 || py === 7)) v = 34; // rivets
        else if ((px === 2 || px === 13) && (py === 3 || py === 8)) v = -12; // rivet shadow
        else v = (((Math.imul(y, 2246822519) ^ Math.imul(x >> 3, 3266489917)) >>> 28) - 7.5) * 1.2 + (py === 1 ? 8 : 0); // brushed rows
      } else if (kind === K_GLASS) {
        const dg = ((x + ((y * 3) >> 2)) % 31 + 31) % 31;
        v = dg < 2 ? 52 : dg < 4 ? 18 : dg === 9 ? 14 : -4; // specular streaks
        if (y > 0 && sub[i - W] !== s) v += 22;               // top rim
      } else if (kind === K_PIPE) {
        const up = y > 0 && sub[i - W] === s, dn = y < H - 1 && sub[i + W] === s;
        const lf = x > 0 && sub[i - 1] === s, rt = x < W - 1 && sub[i + 1] === s;
        if (!up && dn) v = 40; else if (up && !dn) v = -30;   // horizontal run: top highlight, bottom shade
        else if (!lf && rt) v = 30; else if (lf && !rt) v = -24; // vertical run
        if ((lf || rt) && x % 24 === 0) v -= 20; else if ((up || dn) && !(lf || rt) && y % 24 === 0) v -= 20; // flanges
      } else if (kind === K_ROCK) {
        v = facet[i] * .28 + (f - 128) * .07 + q * .05;
      }
      v *= amtOf[s];
      r += v + wr; gg += v; b += v + wb;
    }
    d[p] = r; d[p + 1] = gg; d[p + 2] = b;
  }
}, 0);
ENV.register('renderBase', {rebuild, kinds: Object.keys(KIND_BY_NAME)});
