"""Build Gilded Crypt.

  python3 build.py   -> dist/gildedcrypt/index.html  Arcade build: window.__ARCADE__=1, links ../fonts.css, strict CSP
                        dist/standalone.html       one self-contained file, fonts inlined, strict CSP
                        dist/demo.html             standalone without the CSP meta, for the claude.ai artifact preview

app.html's /*ENGINE*/ placeholder is filled with maze.js, engine.js, levels.js, core.js, art.js, then the
i18n tables (as the other Arcade games do). Needs only Python 3.
"""
import os, re, base64
root=os.path.dirname(os.path.abspath(__file__)); src=os.path.join(root,'src'); dist=os.path.join(root,'dist')
rd=lambda *p: open(os.path.join(*p),encoding='utf-8').read()
i18n=''.join(rd(src,f)+'\n' for f in sorted(os.listdir(src)) if f.startswith('i18n') and f.endswith('.js'))
engine='\n'.join(rd(src,f) for f in ['maze.js','engine.js','levels.js','core.js','art.js'])
html=rd(src,'app.html').replace('/*ENGINE*/',engine+'\n'+i18n)
assert html.count('<!--FONTS-->')==1 and '/*ENGINE*/' not in html
ver=re.search(r"VERSION='([\d.]+)'",html).group(1)
CSP='''<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'">'''
def font_face(fam,weight,f):
    b=base64.b64encode(open(os.path.join(root,'fonts',f),'rb').read()).decode()
    return f'@font-face{{font-family:{fam};font-style:normal;font-weight:{weight};font-display:swap;src:url(data:font/woff2;base64,{b}) format("woff2")}}'
SEARCH='<meta name="claude:search" content="Gilded Crypt, a playable dungeon maze chase game. Steer a small hero through a stone maze by swiping, take every coin, dodge skeletons and other monsters, and run back up the stairs. Has a campaign, a daily dungeon, puzzles and unlockable heroes, monsters and dungeon styles.">\n'
inline='<style>'+font_face('Inter','100 900','inter.woff2')+font_face('"JetBrains Mono"','700','jetbrains-mono-700.woff2')+'</style>'
os.makedirs(os.path.join(dist,'gildedcrypt'),exist_ok=True)
arcade=html.replace('<!--FONTS-->',CSP+'\n<link rel="stylesheet" href="../fonts.css">\n<script>window.__ARCADE__=1</script>')
open(os.path.join(dist,'gildedcrypt','index.html'),'w',encoding='utf-8').write(arcade)
open(os.path.join(dist,'standalone.html'),'w',encoding='utf-8').write(html.replace('<!--FONTS-->',CSP+'\n'+inline))
open(os.path.join(dist,'demo.html'),'w',encoding='utf-8').write(html.replace('<!--FONTS-->',SEARCH+inline+'\n<script>window.__DEMO__=1</script>'))
for f in ['gildedcrypt/index.html','standalone.html','demo.html']:
    t=open(os.path.join(dist,f),encoding='utf-8').read()
    assert 'googleapis' not in t and 'http://' not in t.replace('http://www.w3.org','') , f
    assert 'serviceWorker' not in t, f
print(f'built dist/ (v{ver}): gildedcrypt/index.html {len(arcade)//1024} KB, standalone.html, demo.html')
