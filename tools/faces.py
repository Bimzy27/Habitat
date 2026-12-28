"""python3 tools/faces.py [folder with the original fonts]: cuts the title fonts for Chinese, Japanese and Korean down to the characters the app uses.
Run it after changing src/words/ja, ko or zh-*. Without it a new character shows in the phone's own font, which is no harm but looks out of place.
Needs `pip install fonttools brotli`. Missing originals are fetched from Google Fonts on GitHub. All of them are under the Open Font License."""
import json, os, sys, urllib.request
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

here = os.path.dirname(os.path.abspath(__file__)); src = os.path.join(here, '..', 'src'); store = sys.argv[1] if len(sys.argv) > 1 else '/tmp/faces'; os.makedirs(store, exist_ok=True)
FROM = 'https://raw.githubusercontent.com/google/fonts/main/ofl/'
FONTS = {'ja': 'delagothicone/DelaGothicOne-Regular.ttf', 'ko': 'blackhansans/BlackHanSans-Regular.ttf', 'zh-CN': 'notosanssc/NotoSansSC%5Bwght%5D.ttf', 'zh-TW': 'notosanstc/NotoSansTC%5Bwght%5D.ttf'}
for lang, where in FONTS.items():
    words = os.path.join(src, 'words', lang + '.json')
    if not os.path.exists(words): continue
    file = os.path.join(store, os.path.basename(where))
    if not os.path.exists(file): urllib.request.urlretrieve(FROM + where, file)
    font = TTFont(file, recalcTimestamp=False)
    if 'fvar' in font: font = instancer.instantiateVariableFont(font, {'wght': 900})
    # Latin letters and digits stay in Lilita One, so names and numbers look the same everywhere.
    # The foods and long explanations are never titles, but what is short may turn up as one.
    text = ''.join(v for k, v in json.load(open(words, encoding='utf8')).items() if len(v) < 60 and not k.endswith('@food'))
    keep = sorted({ord(c) for c in text if ord(c) > 0x2E7F or 0x1100 <= ord(c) < 0x1200})
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'palt']; o.hinting = False; o.name_IDs = [0, 1, 2, 13, 14]
    s = subset.Subsetter(o); s.populate(unicodes=keep); s.subset(font); font.flavor = 'woff2'
    out = os.path.join(src, 'assets', 'faces', lang + '.woff2'); font.save(out); print(lang, len(keep), 'characters', os.path.getsize(out) // 1024, 'KB')
