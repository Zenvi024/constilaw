#!/usr/bin/env python3
"""Put the crim-style highlighter (hlx.css + hlx.js) into the live desk.

The live desk (https://claude.ai/artifact/8Qy79tVdLwLuCMArSZGDmG) is ahead of build.py, so the source is a snapshot
of the live page with the artifact skeleton stripped (site/dist/consti1-desk-published.html by default).

  python3 site/app/build_highlight.py [desk.html] [out.html]

First run on a page with the older highlighter: removes its CSS (mark.uhl, .hltb) and its script block, then inserts
the new ones. On a page that already has them: replaces what sits between the HLX markers. Saved highlights
(localStorage "c1_hls") keep the same format either way.
"""
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'dist', 'consti1-desk-published.html')
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', 'dist', 'consti1-desk.html')

html = open(SRC, encoding='utf-8').read()
if html.lstrip().lower().startswith('<!doctype'):
    raise SystemExit('Strip the artifact skeleton first (the snapshot should start with <title>).')
css = open(os.path.join(HERE, 'hlx.css'), encoding='utf-8').read().strip()
js = open(os.path.join(HERE, 'hlx.js'), encoding='utf-8').read().strip()
assert '</script' not in js.lower() and '</style' not in css.lower()


def once(pattern, text, repl, what, flags=re.S):
    n = len(re.findall(pattern, text, flags))
    if n != 1:
        raise SystemExit(f'{what}: expected one match, found {n}')
    return re.sub(pattern, lambda m: repl, text, count=1, flags=flags)


# ---- CSS ----
if '/* HLX:CSS BEGIN' in html:
    html = once(r'/\* HLX:CSS BEGIN.*?/\* HLX:CSS END \*/', html, css, 'CSS block')
else:
    before = len(html)
    html = re.sub(r'^(?:mark\.uhl[^\n]*|@keyframes uhlflash[^\n]*|\.hltb[^\n]*)\n', '', html, flags=re.M)
    print(f'removed old highlighter CSS: {before - len(html)} characters')
    anchor = '.hln-msg.bad{color:var(--bad)}\n'
    if html.count(anchor) != 1:
        raise SystemExit('CSS anchor not found exactly once')
    html = html.replace(anchor, anchor + css + '\n', 1)

# ---- JS ----
if '/* HLX:JS BEGIN' in html:
    html = once(r'/\* HLX:JS BEGIN.*?/\* HLX:JS END \*/', html, js, 'JS block')
else:
    html = once(r'/\* ================= highlighter and notes \(saved in this browser only\) ================= \*/\n.*?(?=// blur mode polish:)',
                html, js + '\n', 'old highlighter script')

for must in ('/* HLX:CSS BEGIN', '/* HLX:CSS END */', '/* HLX:JS BEGIN', '/* HLX:JS END */', 'id="hlTb"', 'id="rsDock"', 'id="hlnBtn"'):
    if html.count(must) != 1:
        raise SystemExit(f'check failed: {must!r} appears {html.count(must)} times')
for gone in ('function hlTbShow', 'mark.uhl.c-g{background:var(--uh-g)}', '.hltb .hlsw'):
    if gone in html:
        raise SystemExit(f'old highlighter left behind: {gone!r}')

open(OUT, 'w', encoding='utf-8').write(html)
print(f'wrote {OUT}: {len(html.encode("utf-8")):,} bytes')
