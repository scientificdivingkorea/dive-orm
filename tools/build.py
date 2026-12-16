#!/usr/bin/env python3
"""Artifact HTML → index.html (웹앱 태그 삽입) + sw.js 버전 갱신.

사용법: python3 tools/build.py <artifact.html>
인자를 빼면 지금 index.html에 다시 적용합니다(여러 번 실행해도 안전).
"""
import hashlib, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
START, END = '<!--pwa-->', '<!--/pwa-->'
BLOCK = START + (
    '<link rel="manifest" href="manifest.webmanifest">'
    '<meta name="theme-color" content="#0a3d62">'
    '<meta name="mobile-web-app-capable" content="yes">'
    '<meta name="apple-mobile-web-app-capable" content="yes">'
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'
    '<meta name="apple-mobile-web-app-title" content="잠수 위험관리">'
    '<link rel="apple-touch-icon" href="icons/icon-180.png">'
    '<link rel="icon" type="image/png" href="icons/icon-192.png">'
    '<script src="pwa.js"></script>'
) + END

src = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'index.html'
html = src.read_text(encoding='utf-8')
html = re.sub(re.escape(START) + '.*?' + re.escape(END), '', html, flags=re.S)
m = re.search(r'<meta charset=[^>]*>', html, flags=re.I) or re.search(r'<head>', html, flags=re.I)
if not m:
    sys.exit('<head> 태그를 찾지 못했습니다')
i = m.end()
html = html[:i] + BLOCK + html[i:]
(ROOT / 'index.html').write_text(html, encoding='utf-8')

h = hashlib.sha256()
for name in ['index.html', 'pwa.js', 'manifest.webmanifest']:
    h.update((ROOT / name).read_bytes())
ver = h.hexdigest()[:10]
sw = ROOT / 'sw.js'
sw.write_text(re.sub(r"const VERSION = '[^']*';", f"const VERSION = '{ver}';", sw.read_text(encoding='utf-8')), encoding='utf-8')
print('index.html 갱신 · sw 버전', ver)
