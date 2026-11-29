"""Build Forage.

  python3 build.py   -> dist/forage/index.html  Arcade build: window.__ARCADE__=1, links ../fonts.css, strict CSP
                        dist/standalone.html     one self-contained file, fonts inlined, strict CSP
                        dist/demo.html           standalone without the CSP meta, for the claude.ai artifact preview

app.html's /*ENGINE*/ placeholder is filled with words.js, dict.js, engine.js, grid.js, bot.js, levels.js, core.js,
then the i18n tables. Needs only Python 3. src/dict.js and src/words.js come from tools/build_words.py (which needs the
private banned and excluded lists); src/levels.js comes from tools/grade.js. The private lists never ship: the build
refuses if their names, or any of their words outside the packed dictionary data, appear in the output.
"""
import os, re, base64
root=os.path.dirname(os.path.abspath(__file__)); src=os.path.join(root,'src'); dist=os.path.join(root,'dist')
rd=lambda *p: open(os.path.join(*p),encoding='utf-8').read()
i18n=''.join(rd(src,f)+'\n' for f in sorted(os.listdir(src)) if f.startswith('i18n') and f.endswith('.js'))
engine='\n'.join(rd(src,f) for f in ['words.js','dict.js','engine.js','grid.js','bot.js','levels.js','core.js'])+'\n'+i18n
html=rd(src,'app.html').replace('/*ENGINE*/',engine)
assert html.count('<!--FONTS-->')==1 and '/*ENGINE*/' not in html
for name in ['BANNED_SLURS','BANNED_OBSCENE','BANNED_ABUSE','EXCLUDED=`','EXCLUDED_FORAGE','KEPT={']:
    assert name not in html, 'a private word list must not ship: '+name
# no banned word (5+ letters) anywhere in the readable text (the packed base64 data is skipped)
bp=os.path.join(src,'banned.js')
if os.path.exists(bp):
    b=rd(bp); words=set()
    for c in ['BANNED_SLURS','BANNED_OBSCENE','BANNED_ABUSE']:
        m=re.search(r'const '+c+r'=`(.*?)`',b,re.S)
        if m: words.update(w.upper() for w in m.group(1).split() if len(w)>=5)
    text=re.sub(r"'[A-Za-z0-9+/=]{200,}'","''",html).upper()
    hits=[w for w in words if re.search(r'(?<![A-Z])'+w+r'(?![A-Z])',text)]
    assert not hits, f'{len(hits)} banned word(s) found in the page text'
ver=re.search(r"VERSION='([\d.]+)'",html).group(1)
CSP='''<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'">'''
def font_face(fam,weight,f):
    b=base64.b64encode(open(os.path.join(root,'fonts',f),'rb').read()).decode()
    return f'@font-face{{font-family:{fam};font-style:normal;font-weight:{weight};font-display:swap;src:url(data:font/woff2;base64,{b}) format("woff2")}}'
inline='<style>'+font_face('Inter','100 900','inter.woff2')+font_face('"JetBrains Mono"','700','jetbrains-mono-700.woff2')+'</style>'
os.makedirs(os.path.join(dist,'forage'),exist_ok=True)
arcade=html.replace('<!--FONTS-->',CSP+'\n<link rel="stylesheet" href="../fonts.css">\n<script>window.__ARCADE__=1</script>')
open(os.path.join(dist,'forage','index.html'),'w',encoding='utf-8').write(arcade)
standalone=html.replace('<!--FONTS-->',CSP+'\n'+inline)
open(os.path.join(dist,'standalone.html'),'w',encoding='utf-8').write(standalone)
open(os.path.join(dist,'demo.html'),'w',encoding='utf-8').write(html.replace('<!--FONTS-->',inline))
for f in ['forage/index.html','standalone.html','demo.html']:
    t=open(os.path.join(dist,f),encoding='utf-8').read()
    assert 'googleapis' not in t and 'http://' not in t.replace('http://www.w3.org','') and 'https://' not in t, f
    assert 'serviceWorker' not in t, f
kb=lambda s: len(s.encode('utf-8'))//1024
print(f'built dist/ (v{ver}): forage/index.html {kb(arcade)} KB, standalone.html {kb(standalone)} KB, demo.html')
