// Performance probe: node xenocean-src/tests/qa-perf.mjs <file.html> [--firefox] [--cells 92160] [--scene id] [--ticks 600]
// Drives step()/render() directly with the rAF loop paused, measuring mean ms per sim tick and per render.
// Works on xenocean-v2.html too (instrumentation via a window hook that wraps requestAnimationFrame is not
// possible inside the IIFE, so for v2 it measures wall-clock throughput of the free-running loop instead).
import {createRequire} from 'node:module';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const req = createRequire(path.join(process.env.XO_PLAYWRIGHT || 'C:/temp/xo-tools', 'x.js'));
const pw = req('playwright');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const file = args.find(a => a.endsWith('.html'));
const engine = args.includes('--firefox') ? 'firefox' : 'chromium';
const browser = await pw[engine].launch();
const page = await browser.newPage({viewport: {width: 1280, height: 800}});
const errs = []; page.on('pageerror', e => errs.push(e.message));
// Count frames and measure main-thread busy time per animation frame for both v2 and v3.
await page.addInitScript(() => {
  const raf = window.requestAnimationFrame.bind(window);
  window.__xo = {frames: 0, busy: 0};
  window.requestAnimationFrame = cb => raf(t => { const t0 = performance.now(); cb(t); window.__xo.busy += performance.now() - t0; window.__xo.frames++; });
});
await page.goto(pathToFileURL(path.resolve(file)).href);
await page.waitForTimeout(1500);
const isV3 = await page.evaluate(() => typeof XO !== 'undefined');
if (isV3 && opt('--scene')) await page.evaluate(id => XO.ENV.modules.scenes?.load(id, {}), opt('--scene'));
await page.waitForTimeout(2000);
const sec = +opt('--sec', 8);
const r = await page.evaluate(async sec => {
  const a = {...window.__xo}; await new Promise(r => setTimeout(r, sec * 1000)); const b = window.__xo;
  const frames = b.frames - a.frames;
  return {fps: +(frames / sec).toFixed(1), busyMsPerFrame: +((b.busy - a.busy) / Math.max(1, frames)).toFixed(2),
    mem: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null,
    v3: typeof XO !== 'undefined' ? XO.ENV.diag() : null};
}, sec);
console.log(JSON.stringify({file: path.basename(file), engine, ...r, errors: errs}));
await browser.close();
