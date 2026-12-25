# Turns every painting in tools/src-art into the portraits and event plates the game loads, and lists them inside people.js.
#   pip install pillow opencv-python-headless==4.12.0.88     then     python tools/people.py
# Drop a file in and run this again. Names decide the use:
#   leader-e2-03  cmdr-e2-01     a leader or a commander for era 2 (0 stone to iron, 1 medieval, 2 industrial, 3 orbital)
#   people-21-e2                 the leader of faction 21 (its place in FACTIONS) in era 2
#   scene-KEY  or a wide picture an event plate
# set: which delivery a painting came in. Worlds made before it keep choosing from the older sets, so nobody in a save changes face.
# INFO holds what a name cannot say: sex ('f' or 'm', so that names suit faces) and the words a screen reader speaks.
import glob, json, os, re
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = HERE + '/src-art'; ART = HERE + '/../art'
INFO = {
    'early-clan-leader': dict(era=0, sex='f', alt='A broad-shouldered woman with long dark curls, a woven shawl and a necklace of teeth, before thatched huts at dusk'),
    'industrial-statesman': dict(era=2, sex='m', alt='A grey-bearded man in a black frock coat and high collar, before a window on factory chimneys'),
    'orchard-director': dict(era=2, eras=[2, 3], people=21, sex='m', alt='A stern grey-haired man in a high-collared green uniform stitched with a tree, before a glass garden dome'),
    'veyran-envoy': dict(era=3, people=4, sex='f', alt='A dark-haired woman in crimson robes with gold sunbursts, before a window on a planet from orbit'),
    'leader-e1-01': dict(sex='f', alt='A dark-haired queen in a plain steel crown and a black velvet cloak bordered with gold leaves'),
    'leader-e1-02': dict(sex='m', alt='A bearded marshal with a scarred cheek, in polished shoulder armour over undyed cloth'),
    'leader-e1-03': dict(sex='m', alt='A young merchant prince in a feathered black cap and a gold chain, before a hazy harbour'),
    'leader-e1-04': dict(sex='f', alt='A stern grey-haired abbess in a dark veil, holding books and scrolls'),
    'leader-e1-05': dict(sex='f', alt='A young duchess with a jewelled hairpin and a dark cloak woven with pale flowers'),
    'leader-e1-06': dict(sex='m', alt='A grey-bearded ruler in an ivory turban and a dark cloak held by a bronze brooch'),
    'leader-e0-02': dict(sex='m', alt='An old king with a grey beard, in a bronze helm with a red crest and a bronze collar'),
    'leader-e0-03': dict(sex='f', alt='A young woman with long dark braids, a bronze headband and undyed linen'),
    'leader-e0-04': dict(sex='m', alt='A red-bearded war chief with a scar across one eye, in heavy furs'),
    'leader-e2-02': dict(sex='m', alt='A general with a short beard, in a grey greatcoat with brass buttons'),
    'leader-e2-03': dict(sex='f', alt='A composed stateswoman with waved dark hair, in a grey suit and pearl earrings'),
    'leader-e3-01': dict(sex='f', alt='A silver-streaked admiral in a dark suit with a metal sealing collar'),
    'leader-e3-02': dict(sex='f', alt='An elderly woman with silver curls and slim glowing implants at her temples, in ivory and black robes'),
    'leader-e3-03': dict(alt='A young person with short dark hair, in a high grey collar and an ivory wrap'),
    'cmdr-e0-01': dict(sex='f', alt='A short-haired field commander in a dented bronze shoulder guard and rough linen'),
    'cmdr-e0-02': dict(sex='m', alt='A scarred horse-lord in a plumed helm, with furs over laced leather'),
    'cmdr-e1-01': dict(sex='f', alt='A silver-haired veteran in battered steel armour and a red wool scarf'),
    'cmdr-e1-02': dict(sex='m', alt='A young captain with loose dark hair, in a studded coat with a helmet on the shoulder'),
    'cmdr-e2-01': dict(sex='f', alt='A tired, unbending officer with greying hair, in a heavy dark greatcoat'),
    'cmdr-e2-02': dict(sex='m', alt='A broad, weathered officer with a scarred brow, in a cloth cap and field coat'),
    'cmdr-e3-01': dict(sex='f', alt='A shaven-headed commander with a scarred cheek, in scuffed powered armour with amber lights'),
    'cmdr-e3-02': dict(sex='f', alt='A freckled, fair-haired commander in a worn ivory pressure suit'),
    'cmdr-e3-03': dict(set=2, sex='m', alt='A close-cropped commander with a scarred cheek, in a blue-grey uniform edged with worn bronze'),
    'cmdr-e3-04': dict(set=2, sex='m', alt='A silver-haired admiral with a heavy moustache and a scarred brow, in a high-collared greatcoat'),
    'scene-battle': dict(alt='Two armies meet in a misty valley at sunrise, watched by a leader on a hill'),
    'scene-council': dict(alt='Five councillors argue over a map by candlelight while someone stands at the window'),
    'scene-siege': dict(alt='A walled city at night under the moon, with the tents of an army before its gate'),
    'cmdr-e2-03': dict(set=3, sex='m', alt='A young officer with short dark hair, in a grey-green greatcoat with bronze buttons'),
    'cmdr-e2-04': dict(set=3, sex='f', alt='A freckled officer with auburn hair pinned back, in a dark tunic with leather straps'),
    'leader-e3-04': dict(set=3, sex='m', alt='A silver-haired man in round spectacles and a pale cloak traced with bronze circuits'),
    'leader-e3-05': dict(set=3, sex='m', alt='A bearded man with cropped curls, in an ivory coat with plum lapels and bronze trim'),
    'people-00-e0': dict(set=3, sex='m', alt='A smiling trader with long dark curls, holding brass scales and a clay tally'),
    'people-00-e1': dict(set=3, sex='f', alt='A merchant with a teal headscarf and a medallion of scales, holding a leather ledger'),
    'scene-colony': dict(alt='Glass domes full of gardens under a red cliff, with a great planet rising'),
    'scene-contact': dict(alt='Three envoys greet three tall strangers in a hall above a green world'),
    'scene-crisis': dict(alt='People on a terrace watch dark angular ships cross the night sky over a harbour city'),
    'first-settlement': dict(scene='settlement', alt='People raising the first mud and timber houses beside a river at sunrise'),
    'first-orbital-launch': dict(scene='launch', alt='A crowd on a hill watching the first rocket climb above a coastal city'),
}
try:
    import cv2
    CV = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
except (ImportError, AttributeError): CV = None

def face(f): # centre of the largest face in the upper half, as fractions; the usual framing if none is found
    if CV:
        g = cv2.cvtColor(np_of(f), cv2.COLOR_RGB2GRAY); h, w = g.shape
        l = [(b, (x + a / 2) / w, (y + b / 2) / h) for x, y, a, b in CV.detectMultiScale(g, 1.05, 6, minSize=(w // 6, w // 6)) if y + b / 2 < h * .5]
        if l: return tuple(round(float(q), 3) for q in max(l)[1:])
    print('  no face found, using the usual framing:', f); return .55, .22
def np_of(f): import numpy; return numpy.asarray(Image.open(f).convert('RGB'))
def fit(im, w, h, cy=.5): # cover w x h, keeping cy in view
    r = max(w / im.width, h / im.height); im = im.resize((max(w, round(im.width * r)), max(h, round(im.height * r))), Image.LANCZOS); x = (im.width - w) // 2; y = min(im.height - h, max(0, round(im.height * cy - h / 2))); return im.crop((x, y, x + w, y + h))
def save(im, name, q): os.makedirs(os.path.dirname(f'{ART}/{name}'), exist_ok=True); im.save(f'{ART}/{name}', quality=q, method=6); made.add(os.path.normpath(f'{ART}/{name}'))

made = set(); people = []; scenes = {}
for f in sorted(glob.glob(SRC + '/*.*')):
    k = os.path.splitext(os.path.basename(f))[0]
    if not re.fullmatch(r'[\w-]+', k) or not f.lower().endswith(('.webp', '.png', '.jpg', '.jpeg')): print('skipped', f); continue
    i = INFO.get(k, {}); im = Image.open(f).convert('RGB')
    if 'scene' in i or k.startswith('scene-') or im.width > im.height:
        s = i.get('scene') or k.removeprefix('scene-'); save(fit(im, 1280, 720), f'scenes/{s}.webp', 78); save(fit(im, 640, 360), f'scenes/{s}-s.webp', 74); scenes[s] = i.get('alt', ''); continue
    m = re.fullmatch(r'(leader|cmdr)-e([0-3])-\w+', k); n = re.fullmatch(r'people-(\d+)-e([0-3])', k)
    if not (m or n or 'era' in i): print('skipped, the name says no era:', k); continue
    x, y = face(f); W, H = im.size; s = W * .66; # the detector leans towards the turned side of the head
    a = min(max(0, W * (x - .045) - s / 2), W - s); b = max(0, H * y - s * .44)
    save(im.crop((round(a), round(b), round(a + s), round(b + s))).resize((280, 280), Image.LANCZOS), f'people/{k}-s.webp', 82); save(fit(im, 720, 900), f'people/{k}.webp', 80)
    e = i.get('era', int((m or n)[2]) if m or n else 0)
    people.append({'k': k, 'e': i.get('eras', [e]), 'x': x, 'y': y, **({'p': i.get('people', int(n[1]) if n else 0)} if n or 'people' in i else {}), **({'cmd': 1} if m and m[1] == 'cmdr' else {}), **({'n': i['set']} if 'set' in i else {}), **({'sex': i['sex']} if 'sex' in i else {}), 'alt': i.get('alt', '')})
for f in glob.glob(ART + '/people/*.webp') + glob.glob(ART + '/scenes/*.webp'):
    if os.path.normpath(f) not in made: os.remove(f) # its painting is gone
p = HERE + '/../people.js'; s = open(p).read(); a, z = '// <art>', '// </art>'
body = 'const PAINTED = [\n' + ''.join('  ' + json.dumps(q, ensure_ascii=False) + ',\n' for q in people) + '];\nconst PLATES = ' + json.dumps(dict(sorted(scenes.items())), ensure_ascii=False, indent=2) + ';\n'
open(p, 'w').write(s[:s.index(a)] + a + ' written by tools/people.py, do not edit between these marks\n' + body + s[s.index(z):])
print(len(people), 'portraits,', len(scenes), 'scenes,', sum(os.path.getsize(f) for f in made) // 1024, 'KB')
