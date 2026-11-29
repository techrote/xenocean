# Xenocean qualification CI

Run the **Xenocean qualification** workflow for a branch or PR. It builds the standalone v3 HTML without touching tracked legacy HTML and uploads source-head SHA, build SHA-256, per-test logs, browser metrics and screenshots.

- Build and focused: Node 22, build syntax, existing isolated regressions, test-file parsing and required-test presence.
- Browser matrix: Linux Chromium and Firefox, Playwright 1.56.1; strict boot and real ticks, existing full workstream suites, scene catalogue staging and protected cells, A–D fluid 10,000-tick checks on 128×96, dry 5,000-tick checks on 256×160, and optics screenshots.
- Reports apply to modules present on the tested commit, not absent workstreams. Run on the combined feature branch after integration for cross-module evidence.
- Failure evidence is retained; no continue-on-error on tests. Hosted performance and screenshots are evidence, not physical acceptance. The dry three-era tunnel/seismic qualification and full optical visual review still require dedicated fixtures/inspection.

Local: install `playwright@1.56.1` under a tool directory, set XO_PLAYWRIGHT to that directory and install chromium/firefox. Run `node xenocean-src/tests/ci-run.mjs --static` and `node xenocean-src/tests/ci-run.mjs --browser chromium` (or firefox).
