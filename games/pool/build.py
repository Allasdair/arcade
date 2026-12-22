"""Build Pool (stage 1: the bare table).

  python3 build.py   -> dist/standalone.html  one self-contained file, fonts inlined, strict CSP
                        dist/demo.html        the same without the CSP meta, for the claude.ai artifact preview

app.html's /*ENGINE*/ placeholder is filled with tune.js, then physics.js. The Arcade build comes with a later stage. Needs only Python 3.
"""
import os, re, base64
root=os.path.dirname(os.path.abspath(__file__)); src=os.path.join(root,'src'); dist=os.path.join(root,'dist')
rd=lambda *p: open(os.path.join(*p),encoding='utf-8').read()
html=rd(src,'app.html').replace('/*ENGINE*/','\n'.join(rd(src,f) for f in ['tune.js','physics.js']))
assert html.count('<!--FONTS-->')==1 and '/*ENGINE*/' not in html
ver=re.search(r"VERSION='([\d.]+)'",html).group(1)
CSP='''<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'">'''
b64=base64.b64encode(open(os.path.join(root,'fonts','inter.woff2'),'rb').read()).decode()
inline=f'<style>@font-face{{font-family:Inter;font-style:normal;font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,{b64}) format("woff2")}}</style>'
os.makedirs(dist,exist_ok=True)
for name,head in [('standalone.html',CSP+'\n'+inline),('demo.html',inline)]:
    t=html.replace('<!--FONTS-->',head)
    assert 'http://' not in t and 'https://' not in t and 'serviceWorker' not in t, name
    open(os.path.join(dist,name),'w',encoding='utf-8').write(t)
print(f'built dist/ (v{ver}): standalone.html {len(t.encode())//1024} KB, demo.html')
