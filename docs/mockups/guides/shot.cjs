const { chromium } = require('playwright'); const path=require('path');
(async () => { const b = await chromium.launch(); const d=__dirname;
for (const [f,n,w,h] of [['index.html','guides-computador',1280,900],['prix.html','guide-preco-computador',1280,900],['prix.html','guide-preco-telemovel',390,844]]) {
const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }); await p.goto('file://'+path.join(d,f)); await p.screenshot({ path: path.join(d, n+'.png'), fullPage: true }); }
await b.close(); })();
