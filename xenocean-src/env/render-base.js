// render-base: baseline substance tinting so scene materials read correctly before optics.js exists.
// Owner: optics/visual workstream. Runs at render order 0; optics.js adds layers at higher orders.
const tint = new Float32Array(256 * 4); // r,g,b,mix per substance
function rebuild() {
  tint.fill(0);
  for (const s of ENV.substances) if (s.rgb) { const k = s.id * 4; tint[k] = s.rgb[0]; tint[k + 1] = s.rgb[1]; tint[k + 2] = s.rgb[2]; tint[k + 3] = s.mix; }
}
rebuild();
ENV.on('sceneLoaded', rebuild);
ENV.on('render', d => {
  const sub = envSub;
  for (let i = 0; i < N; i++) {
    const s = sub[i]; if (!s) continue;
    const k = s * 4, m = tint[k + 3]; if (!m) continue;
    const p = i * 4, t = world[i];
    // only tint when the cell still holds the material the substance belongs to (protects against stale subs)
    const st = ENV.substances[s].type; if (st >= 0 && st !== t) continue;
    // keep a little of the legacy shading/texture for pixel grain
    const g = 1 + ENV.substances[s].grain * ((((i * 2654435761) >>> 24) & 255) / 255 - .5);
    d[p] = (d[p] + (tint[k] * g - d[p]) * m); d[p + 1] = (d[p + 1] + (tint[k + 1] * g - d[p + 1]) * m); d[p + 2] = (d[p + 2] + (tint[k + 2] * g - d[p + 2]) * m);
  }
}, 0);
ENV.register('renderBase', {rebuild});
