// Focused A2 review regressions. Build first, then:
// node xenocean-src/tests/fields-review.test.mjs [xenocean-v3.html] [--firefox]
import {open, check, failed} from './fields-lib.mjs';

const {browser, page, errs} = await open(undefined, {deterministic: true});
try {
  const r = await page.evaluate(() => {
    const f = XO.ENV.modules.fields;
    f.devScene('all');
    const before = {jobs: f.stats.jobs, light: f.stats.lightRuns, flow: f.stats.flowRuns};
    f.addSource({id: 'review-scheduler', field: 'chem', x: .4, y: .3, r: .03, rate: 1, budget: 2});
    for (let i = 0; i < 600; i++) XO.step();
    const s = f.source('review-scheduler');
    return {jobs: f.stats.jobs - before.jobs, light: f.stats.lightRuns - before.light,
      flow: f.stats.flowRuns - before.flow, spent: s.spent,
      ledger: XO.ENV.ledger.get('field.chem')?.byCause['src:review-scheduler'] || 0};
  });
  check('postStep drives the field generator and all scheduled job types', r.jobs > 0 && r.light > 0 && r.flow > 0 && r.spent > 0, r);
  check('resumed source work is ledgered once', Math.abs(r.spent - r.ledger) < 1e-8 && r.spent <= 2, r);
  check('scene-active scheduler has no page/ENV handler errors', errs.length === 0, errs);
} finally {
  await browser.close();
}
console.log(failed() ? `${failed()} FAILED` : 'ALL PASS');
process.exitCode = failed() ? 1 : 0;
