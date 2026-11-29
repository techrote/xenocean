// Visual witness for fields/devices: node xenocean-src/tests/fields-shots.mjs [kind] [ticks] [outPrefix]
// Loads the dev harness scene, runs ticks, and writes one screenshot per diagnostic view.
import {createRequire} from 'node:module';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const req = createRequire(path.join(process.env.XO_PLAYWRIGHT || 'C:/temp/xo-tools', 'x.js'));
const pw = req('playwright');
const [kind = 'all', ticks = '900', prefix = 'C:/temp/xo-notes/a2-' + kind] = process.argv.slice(2);
const browser = await pw.chromium.launch();
const page = await browser.newPage({viewport: {width: 1280, height: 800}});
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(pathToFileURL(path.resolve('xenocean-v3.html')).href);
await page.waitForTimeout(1500);
const info = await page.evaluate(([kind, n]) => {
  const f = XO.ENV.modules.fields; f.devScene(kind);
  for (let i = 0; i < n; i++) XO.step();
  return {t: f.range('temp'), c: f.range('chem'), l: f.range('light'), speed: f.stats.maxSpeed, perf: XO.ENV.perf};
}, [kind, +ticks]);
console.log(JSON.stringify(info));
for (const v of [null, 'temp', 'chem', 'light', 'flow']) {
  await page.evaluate(v => { XO.ENV.modules.fields.debugView = v; XO.render(); }, v);
  await page.waitForTimeout(120);
  await page.screenshot({path: `${prefix}-${v || 'plain'}.png`});
}
console.log('errors', JSON.stringify(errs));
await browser.close();
