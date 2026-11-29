#!/usr/bin/env python3
"""Turn an `expo export -p web` folder into a relocatable preview page (claude.ai artifact).

Usage: EXPO_PUBLIC_DEMO=1 npx expo export -p web --output-dir <dist>
       python3 scripts/web-preview.py <dist> <out>
Writes <out>/index.html (page body only, no <html>/<head>) and <out>/files.json (the other files to publish).
"""
import glob, json, os, re, shutil, sys

src, out = sys.argv[1], sys.argv[2]
shutil.rmtree(out, ignore_errors=True)
shutil.copytree(src, out)
os.chdir(out)
os.rename('_expo', 'bundle')  # names starting with "_" are reserved by the artifact host
d = 'bundle/static/js/web'
renamed = {}
for f in os.listdir(d):
    if '[' in f:
        n = f.replace('[', '').replace(']', '')
        os.rename(f'{d}/{f}', f'{d}/{n}')
        renamed[f] = n
url_builder = "const{url:t}=(0,u.default)();return t?new URL(e,t).toString():`//${e.replace(/^\\/+/,'')}`}"
patched = False
for f in glob.glob(f'{d}/*.js'):
    s = open(f).read()
    for a, b in renamed.items():
        s = s.replace(a, b)
    s = s.replace('"/_expo/', '"bundle/').replace('"/assets/', '"assets/')
    if url_builder in s:
        # Async route chunks: resolve against the page's <base>, not the site root.
        s = s.replace(url_builder, "return new URL(e.replace(/^\\/+/,''),document.baseURI).toString()}")
        patched = True
    open(f, 'w').write(s)
if not patched:
    sys.exit('chunk URL builder not found: the Expo runtime changed, update scripts/web-preview.py')
html = open('index.html').read()
scripts = [renamed.get(x, x).replace('_expo/', 'bundle/') for x in re.findall(r'<script src="/([^"]+)" defer></script>', html)]
page = '''<title>4PetsGo</title>
<style>
  html, body { height: 100%; background: #F6F1EA; }
  body { overflow: hidden; }
  #root { display: flex; height: 100%; flex: 1; }
  /* On a large screen, show the app at iPhone size in the middle of the page. */
  @media (min-width: 640px) {
    body { background: #DDE5D6; }
    #root { max-width: 430px; height: min(932px, calc(100% - 48px)); margin: 24px auto; border-radius: 36px; overflow: hidden; box-shadow: 0 24px 60px rgba(47, 43, 40, 0.22); }
  }
</style>
<noscript>JavaScript est nécessaire pour utiliser 4PetsGo.</noscript>
<div id="root"></div>
<script>
  // The app's files sit next to this page: resolve them from here, then start the router at "/".
  (function () {
    var dir = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
    var base = document.createElement('base');
    base.href = dir;
    document.head.insertBefore(base, document.head.firstChild);
    try { history.replaceState(null, '', '/'); } catch (e) {}
  })();
</script>
''' + ''.join(f'<script src="{x}" defer></script>\n' for x in scripts)
open('index.html', 'w').write(page)
for junk in ('metadata.json',):
    if os.path.exists(junk):
        os.remove(junk)
files = sorted(os.path.relpath(p, '.') for p in glob.glob('**/*', recursive=True) if os.path.isfile(p) and p != 'index.html')
json.dump(files, open('files.json', 'w'))
os.rename('files.json', '../web-preview-files.json')
print(f'{len(files)} files')
