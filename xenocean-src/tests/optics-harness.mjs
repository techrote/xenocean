// Optics dev harness (A4). Scenes are absent in this tree, so this paints scene-like geometry into
// the legacy tank, installs a fake scene object with env.light/env.optics, and screenshots each look.
// Usage: node xenocean-src/tests/optics-harness.mjs [xenocean-v3.html] [--out dir] [--only name] [--firefox]
// Exports LOOKS + installLook(page, name) for other tests.
import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import {pathToFileURL, fileURLToPath} from 'node:url';

export const LOOKS = {
  // Europa-like: ice roof, dark abyss, probe lamp with caustic filaments, marine snow, sparse glow colonies + pulses
  abyss: {name: 'Dev · subglacial abyss', fluid: 'brine', env: {
    light: {mode: 'lamps', ambient: .1, lamps: [{x: .3, y: .14, r: .45, dir: [.35, 1], spread: 24, color: [200, 232, 255], intensity: 1.2, beam: .8, caustics: .9, sweep: 14, sweepRate: .05}]},
    optics: {attenuation: 2.6, scatter: .6, particles: 'marine', bloom: 1}}},
  // Enceladus-like: ice roof, mineral chimneys (emissive), warm vent glow, mineral flecks
  vents: {name: 'Dev · vent gardens', fluid: 'brine', env: {
    light: {mode: 'top', intensity: .35, color: [170, 210, 255], ambient: .12},
    optics: {attenuation: 2.2, scatter: .55, particles: ['mineral', 'marine'], bloom: 1.2, shafts: .25, caustics: 0}}},
  // Titan-like: hydrocarbon sea below an orange aerosol atmosphere
  titan: {name: 'Dev · Kraken Mare shore', fluid: 'none', env: {
    light: {mode: 'top', dir: [.25, 1], intensity: .85, color: [255, 196, 130], ambient: .2},
    optics: {attenuation: .3, waterAtt: 9, spectrum: 'hydrocarbon', haze: {color: [222, 140, 60], density: .42, top: 0, bottom: .5, bands: 3, drift: .05}, particles: 'organic', scatter: .4, shafts: .35, caustics: 0}}},
  // TRAPPIST-1e terminator: red-dwarf side light with a day→night gradient
  reddwarf: {name: 'Dev · red-dwarf terminator', fluid: 'water', env: {
    light: {mode: 'side', dir: [1, .3], color: [255, 112, 70], intensity: 1.3, gradient: {from: 1, to: .25}, ambient: [.12, .13, .22]},
    optics: {attenuation: 1.5, scatter: .35, particles: 'marine', shafts: .8, caustics: .4, bloom: 1}}},
  // Shallow lit ocean (LHS 1140 b open patch): strong top light, shafts and caustics
  shallow: {name: 'Dev · open ocean patch', fluid: 'water', env: {
    light: {mode: 'top', dir: [.15, 1], color: [235, 250, 255], intensity: 1.25, ambient: .22},
    optics: {attenuation: 1.2, scatter: .35, particles: 'marine', shafts: 1, caustics: 1, bloom: .8}}},
  // Crustdust: vacuum, harsh sun, strata, dust motes
  crust: {name: 'Dev · Lua Crustdust', fluid: 'none', env: {
    light: {mode: 'top', dir: [.5, 1], color: [255, 252, 245], intensity: 1.2, ambient: .14},
    optics: {attenuation: 0, emptyAtt: 0, particles: 'dust', scatter: .3, shafts: 0, caustics: 0, bloom: .8}}},
  // Facility: metal hull, glass, pipes, scanning lamps
  facility: {name: 'Dev · Lua Facility', fluid: 'water', env: {
    light: {mode: 'lamps', ambient: .2, lamps: [{x: .25, y: .3, r: .3, dir: [0, 1], spread: 30, color: [255, 236, 200], beam: .6, sweep: 20, sweepRate: .08}, {x: .72, y: .3, r: .3, dir: [0, 1], spread: 26, color: [170, 255, 220], beam: .6, sweep: 16, sweepRate: .06}]},
    optics: {attenuation: .8, emptyAtt: .3, particles: 'dust', scatter: .25, bloom: 1}}},
  // TOI critical cell: scatter + refract API demo inside a round viewport
  critical: {name: 'Dev · critical cell', fluid: 'continuum', env: {
    light: {mode: 'top', intensity: .9, color: [230, 238, 255], ambient: .2},
    optics: {attenuation: 1, scatter: .3, particles: 'marine', shafts: .3, caustics: 0}}},
};

// In-page geometry builders (stringified into the page).
const BUILD = function (look) {
  const {W, H, T, ENV} = XO, world = XO.world, sub = XO.envSub, S = ENV.SUB;
  const put = (x, y, t, s = 0) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = x + y * W; world[i] = t; sub[i] = s; };
  const rng = ENV.rng(1234), n2 = rng.noise2, n1 = rng.noise1;
  for (const c of XO.crActors) c.dead = true;
  const fill = (fn) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const r = fn(x, y, x / W, y / H); if (r) put(x, y, r[0], r[1] || 0); } };
  const iceRoof = (depth) => fill((x, y, u, v) => v < depth * (.7 + .6 * n1(u * 9)) + .02 * n2(u * 30, v * 30) ? [T.ROCK, v < depth * .5 ? S.HP_ICE : S.ICE] : null);
  if (look === 'abyss' || look === 'vents') {
    fill(() => [T.EMPTY]);
    iceRoof(look === 'abyss' ? .16 : .12);
    fill((x, y, u, v) => v > .86 - .06 * n1(u * 6) ? [T.ROCK, v > .95 ? S.BEDROCK : S.BASALT] : v > .80 - .05 * n1(u * 5 + 3) ? [T.SOIL, S.SEDIMENT] : null);
    const vents = look === 'vents' ? [.22, .5, .78] : [.62];
    for (const vx of vents) {
      const h = look === 'vents' ? .3 : .12, base = .84;
      for (let y = base * H; y > (base - h) * H; y--) { const w = 2 + (y - (base - h) * H) / H * 18; for (let x = -w; x <= w; x++) put(vx * W + x + 2 * Math.sin(y * .2), y, T.ROCK, S.MINERAL); }
      for (let k = 0; k < 40; k++) { const a = rng.range(0, 6.28), r = rng.range(4, 26); put(vx * W + Math.cos(a) * r, (base - .02) * H + Math.sin(a) * r * .4, T.GLOW); }
    }
    for (let k = 0; k < 18; k++) { const x = rng.range(10, W - 10), y = H * .79; for (let j = 0; j < 6; j++) put(x + j % 3, y - j, j > 3 ? T.GLOW : T.TENDRIL); }
  } else if (look === 'titan') {
    fill(() => [T.EMPTY]);
    fill((x, y, u, v) => {
      const shore = .5 + .1 * n1(u * 4) - u * .25; // dunes rising to the right
      if (v > .9) return [T.ROCK, S.ICE];
      if (v > shore + .3 + .05 * n1(u * 11)) return [T.SAND, S.ORGANIC_SAND];
      if (u > .55 && v > .38 + .3 * (1 - u) + .03 * Math.sin(u * 60)) return [T.SAND, S.ORGANIC_SAND];
      if (v > .55) return [T.WATER, S.HYDROCARBON];
      return null;
    });
  } else if (look === 'reddwarf' || look === 'shallow') {
    fill(() => [T.EMPTY]);
    fill((x, y, u, v) => v > .78 - .1 * n1(u * 5) - .08 * n2(u * 12, 1) ? [v > .92 ? T.ROCK : T.SOIL, v > .92 ? S.BASALT : S.SEDIMENT] : null);
    // rock ledges / reef stacks
    for (const [cx, cy, rw, rh] of [[.3, .5, .1, .025], [.62, .38, .08, .02], [.82, .6, .06, .14]]) fill((x, y, u, v) => Math.abs(u - cx) < rw * (1 - Math.abs(v - cy) / rh) && Math.abs(v - cy) < rh ? [T.ROCK, S.BASALT] : null);
    for (let k = 0; k < 26; k++) { const x = rng.range(8, W - 8) | 0; let y = H * .7 | 0; while (y < H - 1 && world[x + (y + 1) * W] === T.EMPTY) y++; const h = rng.int(14) + 6; for (let j = 0; j < h; j++) put(x + Math.round(Math.sin(j * .5) * 1.5), y - j, j % 5 === 4 ? T.BLOOM : j % 3 ? T.FROND : T.STEM); }
    if (look === 'reddwarf') for (let k = 0; k < 10; k++) { const x = rng.range(W * .7, W - 8) | 0, y = H * .74 | 0; for (let j = 0; j < 5; j++) put(x, y - j, T.GLOW); }
  } else if (look === 'crust') {
    fill((x, y, u, v) => {
      const surf = .32 + .04 * n1(u * 7) - .05 * Math.max(0, 1 - Math.abs(u - .4) * 8);
      if (v < surf) return [T.EMPTY];
      if (v > .93) return [T.ROCK, S.BEDROCK];
      const d = v - surf;
      if (n2(u * 14, v * 22) > .78) return [T.ROCK, S.BASALT];
      if (Math.abs(v - (.6 + .1 * n1(u * 3))) < .006 + .004 * n1(u * 20)) return [T.ROCK, S.MINERAL];
      return [d < .05 ? T.SAND : T.SOIL, d < .05 ? S.DUST : d < .2 ? S.REGOLITH : S.COMPACT];
    });
    // tunnels / chambers
    const tun = (x0, y0, x1, y1, r) => { for (let s = 0; s <= 1; s += .004) { const x = x0 + (x1 - x0) * s, y = y0 + (y1 - y0) * s + 6 * Math.sin(s * 9); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r) put(x * W / 1 + a, y * H + b, T.EMPTY); } };
    tun(.15, .4, .45, .55, 3); tun(.45, .55, .75, .48, 3); tun(.6, .45, .62, .75, 3);
    for (const [cx, cy] of [[.45, .56], [.62, .76]]) for (let k = 0; k < 14; k++) put(cx * W + rng.range(-6, 6), cy * H + rng.range(-2, 2), T.GLOW);
  } else if (look === 'facility') {
    fill((x, y, u, v) => v < .12 || v > .9 ? [T.ROCK, S.REGOLITH] : [T.EMPTY]);
    fill((x, y, u, v) => (v > .12 && v < .16) || (v > .86 && v < .9) || (u % .5 < .015 && v > .12 && v < .9) ? [T.ROCK, S.METAL] : null);
    fill((x, y, u, v) => (u % .5 > .015 && u % .5 < .022 && v > .16 && v < .86) ? [T.ROCK, S.GLASS] : null);
    fill((x, y, u, v) => (Math.abs(v - .2) < .012 && u > .05 && u < .95) || (Math.abs(u - .47) < .008 && v > .2 && v < .86) ? [T.ROCK, S.PIPE] : null);
    fill((x, y, u, v) => v > .72 && v < .86 && (u % .5) > .03 ? (u < .5 ? [T.WATER, S.BRINE] : [T.SOIL, S.REGOLITH]) : null);
    for (let k = 0; k < 16; k++) { const x = rng.range(W * .06, W * .44) | 0, y = H * .72 | 0; for (let j = 0; j < 10; j++) put(x, y - j, j > 7 ? T.GLOW : T.STEM); }
  } else if (look === 'critical') {
    fill(() => [T.EMPTY]);
    fill((x, y, u, v) => { const d = Math.hypot((u - .5) * W, (v - .5) * H) / H; return d > .42 && d < .46 ? [T.ROCK, S.METAL] : d >= .46 ? [T.ROCK, S.BASALT] : v > .55 ? [T.WATER, S.SUPERCRITICAL] : null; });
  }
  ENV.recountRegions();
};

export async function installLook(page, name, extra = {}) {
  const look = LOOKS[name];
  await page.evaluate(([name, look, build, extra]) => {
    XO.setParam('plasmaVoidWeight', .12); XO.setParam('plasmaCoolantWeight', .2);
    new Function('return (' + build + ')')()(name);
    const scene = {id: 'dev-' + name, name: look.name, fluid: look.fluid, env: look.env, dev: true};
    XO.ENV.scene = scene; XO.ENV.emit('sceneLoaded', scene);
    if (name === 'critical') {
      const o = XO.ENV.modules.optics, W = XO.W, H = XO.H;
      // opalescence peaks in a soft band around the (former) meniscus
      o.scatter((x, y) => { const d = Math.hypot(x - W / 2, y - H / 2) / H; if (d > .42) return 0; const b = Math.exp(-((y / H - .55) ** 2) / .004); return b * (.6 + .4 * Math.sin(x * .07 + y * .05)); }, 1, {sparkle: .9});
      o.refract((x, y) => { const v = y / H; return v > .38 && v < .7 ? 1 : 0; }, 1);
    }
    if (extra.pulses) {
      const o = XO.ENV.modules.optics;
      for (let k = 0; k < 6; k++) o.pulse(XO.W * (.2 + k * .12), XO.H * .74, 10 + k * 2, k % 2 ? [90, 255, 230] : [170, 120, 255], 3, {ring: k % 2 === 0});
    }
  }, [name, look, BUILD.toString(), extra]);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const req = createRequire(path.join(process.env.XO_PLAYWRIGHT || 'C:/temp/xo-tools', 'x.js'));
  const pw = req('playwright');
  const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  const file = args.find(a => a.endsWith('.html')) || 'xenocean-v3.html';
  const out = opt('--out') || 'C:/temp/xo-notes/optics';
  fs.mkdirSync(out, {recursive: true});
  const names = opt('--only') ? opt('--only').split(',') : Object.keys(LOOKS);
  const browser = await (args.includes('--firefox') ? pw.firefox : pw.chromium).launch();
  const errs = [];
  for (const name of names) {
    const page = await browser.newPage({viewport: {width: 1280, height: 800}});
    page.on('pageerror', e => errs.push(name + ': ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errs.push(name + ': ' + m.text()); });
    await page.goto(pathToFileURL(path.resolve(file)).href+'?scene=factory');
    await page.waitForTimeout(600);
    await page.evaluate(()=>{XO.ENV.setFeature('flashy',true);XO.ENV.setFeature('reducedFlash',false);});
    await installLook(page, name, {pulses: name === 'abyss' || name === 'vents'});
    await page.waitForTimeout(+(opt('--wait') || 2500));
    await page.screenshot({path: path.join(out, name + '.png')});
    const stats = await page.evaluate(() => ({o: XO.ENV.modules.optics.stats(), renderMs: XO.ENV.perf.renderMs}));
    await page.evaluate(() => { XO.ENV.setFeature('flashy', false); });
    await page.waitForTimeout(300);
    await page.screenshot({path: path.join(out, name + '-realism.png')});
    await page.evaluate(() => { XO.ENV.setFeature('realism', false); });
    await page.waitForTimeout(300);
    await page.screenshot({path: path.join(out, name + '-flat.png')});
    console.log(name, JSON.stringify(stats));
    await page.close();
  }
  console.log('errors:', JSON.stringify(errs));
  await browser.close();
}
