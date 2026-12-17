/**
 * Screenshots of the app for the phones of 4petsgo.com, in every language of the site (founder's requests, 02/12 and 04/12/2026).
 *   1. Expo Web in demo mode (no .env) on port 8081;
 *   2. a localStorage state of the demo Owner Julie in the middle of a negotiation, as JSON {state, missionId}
 *      (taken from the E2E right after its "negotiation" step);
 *   3. node scripts/site-app-shots.cjs <state.json> <out-dir> [langs, e.g. it,de]
 *      → <lang>-sitter|nego.png (390 × 797 pt, @2x), the two phones of the « Confiance · Prix » tour;
 *   4. each one gets a 47 pt status bar (its own top colour + img/statusbar-icons.webp, no time: the site draws the
 *      visitor's clock) and goes to site/img/app/<lang>/ (French at site/img/app/) as 780 × 1688 WebP.
 */
const { chromium } = require('playwright'); const fs = require('fs');
// The offers of the state stay open 48 h: take the shots soon after the state is made. Near Christmas, the state's
// stay must start after 26 December, or the demo Pet Sitter Marc (on holiday 24–26 Dec) is not in the negotiation.
(async () => {
  const { state, missionId } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const out = process.argv[3];
  const b = await chromium.launch();
  const langs = process.argv[4] ? process.argv[4].split(',') : ['fr', 'pt', 'en', 'es', 'de', 'it', 'nl'];
  for (const lang of langs) {
    const p = await b.newPage({ viewport: { width: 390, height: 797 }, deviceScaleFactor: 2, locale: 'fr-FR', reducedMotion: 'reduce' });
    await p.goto('http://localhost:8081/'); await p.waitForTimeout(800);
    const st = JSON.parse(state); st.state.language = lang;
    await p.evaluate((s) => localStorage.setItem('4petsgo-local-v1', s), JSON.stringify(st));
    for (const [name, url] of [['sitter', '/sitter/sitter-ines'], ['nego', `/request/${missionId}`]]) {
      await p.goto('http://localhost:8081' + url); await p.waitForTimeout(3500);
      await p.mouse.move(1, 1);
      await p.screenshot({ path: `${out}/${lang}-${name}.png` });
    }
    await p.close();
  }
  await b.close();
})();
