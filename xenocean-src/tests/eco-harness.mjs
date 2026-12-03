// Shared helpers for tests/ecology.test.mjs and tests/eras.test.mjs (A3).
// - build(): runs the director build into a temp file (never touches xenocean-v3.html).
// - buildBaseline(): same inlining as build.mjs but WITHOUT ecology.js/eras.js (legacy comparison).
// - open(file, {deterministic}): Playwright page; deterministic mode seeds Math.random, freezes performance.now and
//   disables the rAF loop so tests drive step() themselves.
import {createRequire} from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, '..');
const req = createRequire(path.join(process.env.XO_PLAYWRIGHT || 'C:/temp/xo-tools', 'x.js'));
export const pw = req('playwright');
export const args = process.argv.slice(2);
export const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xo-a3-'));

export function build() {
  const out = path.join(tmp, 'xo-full.html');
  execFileSync(process.execPath, [path.join(src, 'build.mjs'), '--out', out], {stdio: 'pipe'});
  return out;
}
export function buildBaseline(exclude = ['ecology.js', 'eras.js']) {
  const manifest = JSON.parse(fs.readFileSync(path.join(src, 'env', 'manifest.json'), 'utf8'));
  let core = fs.readFileSync(path.join(src, 'core.html'), 'utf8').replace(/\r\n/g, '\n');
  const parts = [];
  for (const e of manifest.modules) {
    if (exclude.includes(e.file)) continue;
    const f = path.join(src, 'env', e.file); if (!fs.existsSync(f)) continue;
    const s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
    parts.push(e.bare ? `// ===== env module: ${e.file} =====\n${s}\n` : `// ===== env module: ${e.file} =====\n(function(){'use strict';\n${s}\n})();\n`);
  }
  core = core.replace('/*@@ENV_MODULES@@*/', () => parts.join('\n'));
  const out = path.join(tmp, 'xo-baseline.html'); fs.writeFileSync(out, core); return out;
}

const DETERMINISTIC = `(() => {
  let a = 0x2545F491;
  Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  performance.now = () => 0;
  window.requestAnimationFrame = () => 0;
  try { localStorage.clear(); } catch (e) {}
})();`;

export async function open(file, o = {}) {
  const engine = o.firefox ? pw.firefox : pw.chromium;
  const browser = await engine.launch();
  const page = await browser.newPage({viewport: {width: 1280, height: 800}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  if (o.deterministic) await page.addInitScript(DETERMINISTIC);
  await page.goto(pathToFileURL(file).href+'?scene=factory');
  await page.waitForFunction(() => globalThis.XO && XO.N > 0);
  if (!o.deterministic) await page.evaluate(() => { XO.paused = true; });
  return {browser, page, errors, close: () => browser.close()};
}

let failures = 0;
export const results = [];
export function check(name, ok, detail) {
  results.push({name, ok: !!ok, detail});
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  ' + JSON.stringify(detail) : ''}`);
}
export function done() {
  console.log(`\n${results.length - failures}/${results.length} checks passed`);
  try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (e) { /* ignore */ }
  process.exitCode = failures ? 1 : 0;
}
