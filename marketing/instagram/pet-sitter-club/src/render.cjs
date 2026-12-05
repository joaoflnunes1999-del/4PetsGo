const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  await p.goto('file://' + process.argv[2] + '/slides.html'); await p.waitForTimeout(2500);
  for (const id of ['s1','s2','s3','s5','s4']) await p.locator('#'+id).screenshot({ path: `${process.argv[2]}/out/${id}.png` });
  await b.close(); })();
