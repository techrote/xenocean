// Shared helpers for A2 tests (fields.test.mjs, devices.test.mjs).
import {createRequire} from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const req = createRequire(path.join(process.env.XO_PLAYWRIGHT || 'C:/temp/xo-tools', 'x.js'));
export const pw = req('playwright');
export const FILE = path.resolve(process.argv.find(a => a.endsWith('.html')) || 'xenocean-v3.html');
export const BROWSER = process.argv.includes('--firefox') ? 'firefox' : 'chromium';

let failures = 0;
export function check(name, ok, info) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info !== undefined ? '  ' + JSON.stringify(info) : ''}`);
  if (!ok) failures++;
}
export const failed = () => failures;

// Deterministic page: seeded Math.random, manual performance clock (advanced by tests), no RAF loop.
export const DETERMINISTIC = () => {
  let a = 12345;
  Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  globalThis.__clock = 1000;
  performance.now = () => globalThis.__clock;
  window.requestAnimationFrame = () => 0;
};

export async function open(file = FILE, {deterministic = false} = {}) {
  const browser = await pw[BROWSER].launch();
  const page = await browser.newPage({viewport: {width: 1280, height: 800}});
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  if (deterministic) await page.addInitScript(DETERMINISTIC);
  await page.goto(pathToFileURL(file).href+'?scene=factory');
  await page.waitForFunction(() => globalThis.XO && XO.W > 0);
  if (!deterministic) await page.waitForTimeout(600);
  return {browser, page, errs};
}

// Build a copy of the built page with the A2 modules removed (baseline for legacy-equivalence tests).
export function strippedCopy(file = FILE) {
  let s = fs.readFileSync(file, 'utf8');
  for (const m of ['fields.js', 'devices.js']) {
    const a = s.indexOf(`// ===== env module: ${m} =====`); if (a < 0) continue;
    const b = s.indexOf('\n})();', a); if (b < 0) throw new Error('module end not found: ' + m);
    s = s.slice(0, a) + s.slice(s.indexOf('\n', b + 1) + 1);
  }
  const out = path.join(os.tmpdir(), 'xo-a2-baseline.html');
  fs.writeFileSync(out, s); return out;
}
