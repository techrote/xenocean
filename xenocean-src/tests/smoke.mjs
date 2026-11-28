// Quick boot smoke test: node xenocean-src/tests/smoke.mjs [file] [--firefox] [--shot out.png] [--eval "js"]
// Playwright is resolved from XO_PLAYWRIGHT (dir containing node_modules) or C:/temp/xo-tools.
import {createRequire} from 'node:module';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const req = createRequire(path.join(process.env.XO_PLAYWRIGHT || 'C:/temp/xo-tools', 'x.js'));
const pw = req('playwright');
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const file = args.find(a => a.endsWith('.html')) || 'xenocean-v3.html';
const browser = await (args.includes('--firefox') ? pw.firefox : pw.chromium).launch();
const page = await browser.newPage({viewport: {width: +(opt('--w') || 1280), height: +(opt('--h') || 800)}});
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
await page.goto(pathToFileURL(path.resolve(file)).href + (opt('--query') || ''));
await page.waitForTimeout(+(opt('--wait') || 2500));
const ev = opt('--eval');
console.log(JSON.stringify(await page.evaluate(ev ? new Function('return (' + ev + ')') : () => ({diag: XO.ENV.diag(), census: XO.ENV.census()}))));
if (opt('--shot')) await page.screenshot({path: opt('--shot')});
console.log('errors:', JSON.stringify(errs));
await browser.close();
