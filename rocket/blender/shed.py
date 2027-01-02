"""The workshop: a garage of scrap sheet in the desert, seen from the front (-Y), which is left open.
Room is 10 high, 21 wide, back wall at y=6.5; the rocket stands at the origin. The game adds glass, sunbeams, plants and the view.
Groups: room, bench, turntable, lamp. Run: python shed.py [texture size]"""
from kit import *
import kit
SIZE = int(sys.argv[1]) if len(sys.argv) > 1 else 3072
reset(5); M = lambda n, c, **k: mat(n, c, **{**dict(worn=.4, rust=.45, dust=.45, scale=.6), **k}); tau = math.tau; X, Y = (0, math.pi / 2, 0), (math.pi / 2, 0, 0)
rusty = M('rusty', '#8a5a3c', rust=.85); iron = M('iron', '#6f6a62', rust=.6, metal=.5); tealp = M('tealp', '#3f6a64', rust=.6); whitep = M('whitep', '#cfc8b8', rust=.35); orangep = M('orangep', '#b8501f', rust=.55); creamp = M('creamp', '#b09a70', rust=.6)
frame = M('frame', '#4a4038', rust=.7, metal=.4); steel = M('steel', '#8a8880', metal=.85, rust=.35, rough=.4); bright = M('bright', '#c0c0bc', metal=.95, rust=.08, dust=.2, rough=.26); dark = M('dark', '#1e2022', rust=.1); red = M('red', '#9a2a1c', worn=.6); yellow = M('yellow', '#c8902a', worn=.6, rust=.35); wood = M('wood', '#8a6238', rust=0, worn=.2, rough=.9, bump=.6, under='#5a3a20', wear='#b08a58'); wood2 = M('wood2', '#5c4028', rust=0, worn=.2, rough=.92, bump=.6, under='#3a2616', wear='#8a6a44')
rub = M('rub', '#141312', rust=0, worn=0, dust=.7, rough=.92); cloth = M('cloth', '#6a5638', rust=0, worn=.05, rough=.96, bump=.8); copper = M('copper', '#a8603a', metal=.9, rust=.1, rough=.3); pcb = M('pcb', '#1f6b4c', rust=0, worn=.1, dust=.25, rough=.4); sand = M('sand', '#c08e5a', rust=0, worn=0, dust=.9, rough=1, bump=.6); paper = M('paper', '#d8cba8', rust=0, worn=.15, rough=.95); ink = M('ink', '#2a2622', rust=0, worn=.3); floorm = M('floorm', '#6e665c', rust=.25, worn=.5, dust=.6, rough=.85, bump=.6, scale=.35, wear='#8a8276', under='#5a5248')
gwarm = mat('gwarm', '#ffc27a', glow=6); gwhite = mat('gwhite', '#ffe9c8', glow=6); ggreen = mat('ggreen', '#58ffb0', glow=3); gred = mat('gred', '#ff3a1c', glow=5); gamber = mat('gamber', '#ffb030', glow=5)
rnd = lambda a, b: a + R.random() * (b - a); pick = lambda *a: R.choice(a)
def sheet(w, h, loc, m, rz=0., rx=0., tilt=0.): # corrugated iron standing in XZ, bent corners, screws along top and bottom
    bm = bmesh.new(); n = int(w / .21) * 4; rows = []
    for j in range(5): rows.append([bm.verts.new(((i / n - .5) * w, math.sin(i * math.pi / 2) * .038 + noise.noise(Vector((i * .09 + loc[0], j * .9 + loc[2], 3))) * .05, (j / 4 - .5) * h)) for i in range(n + 1)])
    for a, b in zip(rows, rows[1:]): [bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])) for i in range(n)]
    c = rows[R.choice((0, 4))][R.choice((0, n))]; c.co.y -= rnd(.05, .25)
    o = add(bm, m, loc, (rx, tilt, rz)); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .014; return o
def flat_text(s, loc, size, m, rot=Y, t=.01):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = t; c.resolution_u = 2; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); bm = bmesh.new(); bm.from_mesh(me); return add(bm, m, loc, rot, smooth=False)
def drift(x, y, rx, ry, h): o = sphere(1, (x, y, -.12), sand, scale=(rx, ry, h), n=36); dirt_rough(o, .18, 1.1)
def ibeam(a, b, s, m): # square-ish beam between points
    a, b = Vector(a), Vector(b); d = b - a; q = d.to_track_quat('Z', 'Y').to_euler(); c = (a + b) / 2
    for o in (-1, 1): box((s, s * .18, d.length), tuple(c + q.to_matrix() @ Vector((0, o * s * .41, 0))), m, rot=q, bevel=.008)
    box((s * .16, s * .7, d.length), tuple(c), m, rot=q, bevel=0)
W, B, T = 10.5, 6.5, 10.
group('room')
box((2 * W + 1, 23, .3), (0, -4.6, -.15), floorm, bevel=.02)
for x in range(-3, 4): box((.05, 22, .012), (x * 3.1, -4.6, .004), dark, bevel=0)
for y in range(-4, 2): box((21, .05, .012), (0, y * 3.4 + 2.5, .004), dark, bevel=0)
# walls: two courses of mismatched sheets, gaps left for the sun
wx, wz, ww, wh = 4.4, 5.6, 5., 3.4
for c, (z, h) in enumerate(((2.55, 5.3), (7.6, 5.3))):
    for i in range(10):
        x = -W + 1.05 + i * 2.1; m = pick(rusty, rusty, iron, tealp, creamp, rusty, orangep)
        if abs(x - wx) < ww / 2 + .9 and c == 1 and z - h / 2 < wz + wh / 2: sheet(2.25, 2.9, (x, B + .05, 8.75), m, tilt=rnd(-.02, .02))
        elif abs(x - wx) < ww / 2 + .9: sheet(2.25, 4.0, (x, B + .05, 1.95), m, tilt=rnd(-.02, .02))
        else: sheet(2.25, h, (x, B + .05 + .03 * (i % 2), z + rnd(-.08, .08)), m, tilt=rnd(-.018, .018))
    for s in (-1, 1):
        for i in range(10): sheet(2.25, h, (s * (W + .05), B - 1.05 - i * 2.1, z + rnd(-.08, .08)), pick(rusty, rusty, iron, tealp, creamp), rz=math.pi / 2, tilt=rnd(-.018, .018))
for x0, w_ in ((wx - ww / 2 - .25, .6), (wx + ww / 2 + .25, .6)): box((w_, .12, wh + .8), (x0, B + .02, wz), whitep, bevel=.02)
for i in range(9):
    for j in range(3): sheet(2.45, 7.6, (-W + 1.2 + i * 2.36, 3 - j * 7.3, T + .25 + .05 * (i % 2)), pick(rusty, iron, rusty, creamp), rx=math.pi / 2, tilt=0)
# frame: posts, roof trusses, wall rails
for x in (-W + .2, -5.3, .2, W - .2): ibeam((x, B - .25, 0), (x, B - .25, T), .36, frame)
for s in (-1, 1):
    for y in (1.2, -4.2, -9.6): ibeam((s * (W - .25), y, 0), (s * (W - .25), y, T), .36, frame)
    for z in (2.4, 5.2, 7.9): tube([(s * (W - .12), B, z), (s * (W - .12), -15, z)], .06, steel, n=8)
for y in (B - .4, 1.2, -4.2):
    tube([(-W, y, 9.7), (W, y, 9.7)], .1, frame, n=8); tube([(-W, y, 8.7), (W, y, 8.7)], .075, frame, n=8)
    for i in range(14): a = -W + i * 1.5; tube([(a, y, 8.7 if i % 2 else 9.7), (a + 1.5, y, 9.7 if i % 2 else 8.7)], .04, frame, n=6)
for z in (3.1, 8.2): box((2 * W, .1, .22), (0, B - .1, z), frame, bevel=.01)
# window out of a wrecked airliner: thick white frame, riveted, with a cross bar
for s in (-1, 1): box((.34, .5, wh + .7), (wx + s * (ww / 2 + .1), B - .1, wz), whitep, bevel=.09, seg=3); box((ww + .7, .5, .34), (wx, B - .1, wz + s * (wh / 2 + .1)), whitep, bevel=.09, seg=3)
box((.1, .2, wh), (wx - .8, B - .05, wz), steel, bevel=.02); box((ww, .2, .1), (wx, B - .05, wz + .5), steel, bevel=.02); box((ww + 1.1, .8, .12), (wx, B - .45, wz - wh / 2 - .3), wood, bevel=.02)
bolts([(wx + s * (ww / 2 + .1), B - .36, wz - 1.7 + i * .42) for s in (-1, 1) for i in range(9)] + [(wx - 2.4 + i * .48, B - .36, wz + s * (wh / 2 + .1)) for s in (-1, 1) for i in range(11)], steel, r=.045, h=.03, rot=Y)
# salvaged panels patched on
for x, z, w_, h_, m, r_ in ((-9.1, 7.2, 1.7, 2.3, whitep, .03), (1.15, 2.1, 1.5, 2.2, whitep, -.02), (8.6, 8.6, 2.2, 1.3, orangep, .05), (-1.2, 8.9, 2.4, 1.1, tealp, -.03)): plate([(-w_ / 2, -h_ / 2), (w_ / 2, -h_ / 2), (w_ / 2, h_ / 2), (-w_ / 2, h_ / 2)], .03, (x, B - .12, z), m, rot=(math.pi / 2, r_, 0), dent=.05); bolts([(x + a * w_ * .44, B - .17, z + b * h_ * .44) for a in (-1, 0, 1) for b in (-1, 1)], steel, r=.045, h=.04, rot=Y)
# exhaust fan high on the left
lathe([(.95, .1), (1.05, .1), (1.05, -.2), (.95, -.2), (.95, .1)], (-7.3, B - .15, 8.1), orangep, rot=Y, n=40); [box((.26, .03, .78), (-7.3 + math.sin(a) * .46, B - .12, 8.1 + math.cos(a) * .46), steel, rot=(.5, a, 0), bevel=.01) for a in (i / 5 * tau for i in range(5))]; cyl(.16, .2, (-7.3, B - .2, 8.1), dark, rot=Y); [tube([(-7.3 - math.sqrt(1 - q * q), B - .36, 8.1 + q), (-7.3 + math.sqrt(1 - q * q), B - .36, 8.1 + q)], .014, steel, n=5) for q in (-.8, -.6, -.4, -.2, 0, .2, .4, .6, .8)]
# pipes, conduit, breaker box
tube([(-W + .5, B - .45, 0), (-W + .5, B - .45, 6.4), (-9, B - .45, 6.6), (-5.9, B - .45, 6.6), (-5.9, B - .45, 9.2)], .09, copper, res=4, n=12); tube([(-W + .75, B - .4, 0), (-W + .75, B - .4, 8.9), (W, B - .4, 8.9)], .05, steel, n=8); [cyl(.13, .09, (-W + .5, B - .45, z), frame) for z in (1, 2.6, 4.2, 5.6)]
box((1, .3, 1.35), (1.25, B - .3, 4.2), tealp, bevel=.03); box((.85, .05, 1.2), (1.25, B - .47, 4.2), iron, bevel=.02); [box((.12, .06, .22), (1.0 + .17 * i, B - .5, 4.45 - .38 * j), dark if (i + j) % 3 else red, bevel=.01) for i in range(4) for j in range(2)]; sphere(.05, (1.6, B - .5, 4.75), gred, n=10); [tube([(1.0 + .13 * i, B - .35, 4.9), (1.0 + .13 * i, B - .35, 6.5 + .1 * i), (1.9 + .2 * i, B - .35, 7.7), (2.5, B - .35, 8.8)], .022, [dark, red, dark, yellow][i], res=5, n=6) for i in range(4)]
# tool wall above the bench
bx = -5.8; box((6.5, .1, 2.4), (bx, B - .32, 6.0), wood2, bevel=.01); [box((6.7, .14, .1), (bx, B - .33, 6.0 + s * 1.22), steel, bevel=.01) for s in (-1, 1)]; tw = B - .45
def spanner(x, z, l): box((.1, .035, l), (x, tw, z), bright, bevel=.012); [lathe([(q * .55, -.02), (q, -.02), (q, .02), (q * .55, .02), (q * .55, -.02)], (x, tw, z + s * (l / 2 + .08)), bright, rot=Y, n=20) for s, q in ((1, .15), (-1, .12))]
[spanner(bx - 2.95 + i * .3, 6.1, 1.35 - i * .17) for i in range(5)]
for x in (-1.25, -.75): cyl(.05, 1.2, (bx + x, tw, 5.95), wood, r2=.04, n=12); box((.55, .2, .2), (bx + x, tw, 6.6), steel, bevel=.03); cyl(.1, .1, (bx + x - .3, tw, 6.6), steel, rot=X, n=16)
for i in range(6): cyl(.028, .6, (bx - .25 + i * .2, tw, 6.35), bright, n=8); cyl(.07, .42, (bx - .25 + i * .2, tw, 5.85), (red, yellow, tealp)[i % 3], bevel=.02, n=14)
plate([(-.75, -.1), (.75, -.22), (.75, .05), (-.75, .22)], .02, (bx + 1.75, tw, 6.45), bright, rot=Y); box((.42, .1, .5), (bx + 2.65, tw, 6.4), wood, bevel=.04); lathe([(.3, -.03), (.34, -.03), (.34, .03), (.3, .03), (.3, -.03)], (bx + 1.6, tw, 5.6), yellow, rot=Y, n=32); lathe([(.2, -.05), (.36, -.05), (.36, .05), (.2, .05), (.2, -.05)], (bx + 2.5, tw, 5.55), red, rot=Y, n=32)
box((3, .1, .5), (bx + .2, B - .36, 7.62), orangep, bevel=.02); flat_text('UNIT PELL', (bx + .2, B - .43, 7.62), .42, paper)
# shelves on the right
sx = W - 1.3
for y in (4.4, -.6):
    for x in (sx - .9, sx + .9): box((.12, .12, 7.4), (x, y, 3.7), orangep, bevel=.01)
for z in (.5, 2.3, 4.2, 6.1): box((2.1, 5.3, .1), (sx, 1.9, z), wood if z > 1 else iron, bevel=.015); box((.06, 5.3, .16), (sx - 1.03, 1.9, z), steel, bevel=.01)
def junk(x, y, z):
    k = R.randrange(7); q = rnd(-.4, .4)
    if k == 0: h = rnd(.5, .9); box((rnd(.8, 1.3), rnd(.5, .75), h), (x, y, z + h / 2), pick(wood, tealp, iron, whitep, creamp), rot=(0, 0, q), bevel=.03); box((.3, .78, .05), (x - .3, y, z + h * .7), steel, rot=(0, 0, q), bevel=.005)
    elif k == 1: [cyl(.17, .5, (x + (i - 1) * .38, y + rnd(-.1, .1), z + .25), pick(red, whitep, yellow, tealp), n=18, bevel=.02) for i in range(3)]
    elif k == 2: lathe([(.16, -.13), (.42, -.13), (.42, .13), (.16, .13), (.16, -.13)], (x, y, z + .13), pick(copper, steel), n=36); [lathe([(.18, z_), (.4, z_), (.4, z_ + .03), (.18, z_ + .03)], (x, y, z + .3), copper, n=30) for z_ in (0, .05, .1)]
    elif k == 3: cyl(.42, .14, (x, y, z + .42), steel, rot=(0, math.pi / 2 - .15, 0), n=28); [box((.16, .12, .1), (x, y + math.cos(a) * .44, z + .42 + math.sin(a) * .44), steel, rot=(a, 0, 0), bevel=.01) for a in (i / 14 * tau for i in range(14))]
    elif k == 4: box((.8, .36, .95), (x, y, z + .48), pick(red, creamp), rot=(0, 0, q), bevel=.08, seg=3); tube([(x - .2, y, z + .95), (x - .2, y, z + 1.08), (x + .15, y, z + 1.08), (x + .15, y, z + .95)], .03, frame, n=8)
    elif k == 5: [tube([(x + math.cos(i * .42) * (.3 + .008 * i), y + math.sin(i * .42) * (.3 + .008 * i), z + .04 + i * .004) for i in range(60)], .035, pick(rub, red, yellow), n=6)]
    else: box((.95, .6, .5), (x, y, z + .27), dark, rot=(0, 0, q), bevel=.05); [cyl(.07, .03, (x - .48, y + .15 * (i - 1), z + .3), (ggreen, gamber, steel)[i], rot=X, n=14, bevel=0) for i in range(3)]; box((.05, .4, .1), (x - .48, y, z + .45), steel, bevel=.005)
for z in (.55, 2.35, 4.25, 6.15):
    for y in (4.0, 2.9, 1.8, .7, -.25): junk(sx + rnd(-.25, .15), y, z)
# heaps: tyres, drums, crates, gas bottles, an engine on a stand, ladder
def tyre(x, y, z, q, w_, rot=(0, 0, 0)): lathe([(q * .56, -w_ * .45), (q * .68, -w_ / 2), (q * .9, -w_ * .49), (q, -w_ * .3), (q, w_ * .3), (q * .9, w_ * .49), (q * .68, w_ / 2), (q * .56, w_ * .45), (q * .56, -w_ * .45)], (x, y, z), rub, rot=rot, n=40); E_ = Euler(rot).to_matrix(); [box((q * .1, q * .13, w_ * .42), tuple(Vector((x, y, z)) + E_ @ Vector((math.cos(a) * q * .99, math.sin(a) * q * .99, s * w_ * .24))), rub, rot=(E_ @ Matrix.Rotation(a, 3, 'Z')).to_euler(), bevel=.01, seg=1) for i in range(20) for s, a in ((1, i / 20 * tau), (-1, (i + .5) / 20 * tau))]
for i in range(4): tyre(-9.1 + .06 * (-1) ** i, -2.6, .3 + i * .58, .95, .56)
tyre(-9.85, -.6, .98, .98, .5, (0, 1.35, .1))
def drum(x, y, m, z=0): lathe([(0, 0), (.68, 0), (.7, .03), (.7, .62), (.74, .66), (.7, .7), (.7, 1.3), (.74, 1.34), (.7, 1.38), (.7, 2.0), (.68, 2.03), (.66, 1.98), (0, 1.98)], (x, y, z), m, n=36); cyl(.09, .05, (x + .35, y, z + 2), steel, n=12)
drum(8.9, -2.6, orangep); drum(9.3, -4.2, tealp); drum(7.5, -3.6, rusty); drum(-9.2, -4.9, creamp)
def crate(x, y, z, s, a): box((s, s, s), (x, y, z + s / 2), wood, rot=(0, 0, a), bevel=.02); E_ = Matrix.Rotation(a, 3, 'Z'); [box((s * 1.03, s * 1.03, s * .12), (x, y, z + s / 2 + q * s * .44), wood2, rot=(0, 0, a), bevel=.015) for q in (-1, 1)]; [box((s * .12, s * .05, s * .8), tuple(Vector((x, y, z + s / 2)) + E_ @ Vector((q * s * .44, -s * .51, 0))), wood2, rot=(0, 0, a), bevel=.01) for q in (-1, 1)]; box((s * .1, s * .04, s * 1.05), tuple(Vector((x, y, z + s / 2)) + E_ @ Vector((0, -s * .51, 0))), wood2, rot=(0, .8, a), bevel=.01)
crate(6.0, 4.2, 0, 2, -.2); crate(3.3, 5.0, 0, 1.35, .25); crate(3.25, 5.0, 1.35, .95, -.2)
for i, m in enumerate((red, tealp, yellow)): lathe([(0, 0), (.3, 0), (.32, .06), (.32, 2.5), (.25, 2.8), (.1, 2.95), (.1, 3.1), (0, 3.1)], (-.6 + i * .72 - .9, 5.75, 0), m, n=28); cyl(.05, .25, (-.6 + i * .72 - .9, 5.75, 3.2), steel, n=10); cyl(.13, .05, (-.6 + i * .72 - .9, 5.75, 3.3), red, n=16)
box((2.5, .07, .12), (-.8, 5.4, 1.9), steel, bevel=.01)
ex, ey = 5.9, .9 # engine on a stand
for s in (-1, 1): tube([(ex + s * .8, ey - .9, .1), (ex + s * .6, ey, 1.3), (ex + s * .8, ey + .9, .1)], .06, orangep, n=8); tube([(ex + s * .8, ey - .95, .1), (ex + s * .8, ey + .95, .1)], .07, orangep, n=8)
box((1.1, 1.5, .95), (ex, ey, 1.75), steel, bevel=.06); [box((.42, 1.4, .5), (ex + s * .6, ey, 2.25), steel, rot=(0, s * .7, 0), bevel=.05) for s in (-1, 1)]; [box((.34, 1.3, .18), (ex + s * .82, ey, 2.47), red, rot=(0, s * .7, 0), bevel=.05) for s in (-1, 1)]; [tube([(ex + s * .75, ey - .5 + i * .35, 2.0), (ex + s * 1.15, ey - .5 + i * .35, 1.85), (ex + s * 1.25, ey - .3 + i * .33, 1.3)], .07, copper, res=5, n=10) for s in (-1, 1) for i in range(4)]; cyl(.38, .5, (ex, ey, 2.75), bright, n=28, bevel=.05); [cyl(.3 - .08 * i, .14, (ex + (-.1, .25, -.25)[i], ey - .82, 1.7 + (0, .55, .5)[i]), dark, rot=Y, n=24) for i in range(3)]
for s in (-1, 1): tube([(-3.2 + s * .35, 5.55, 0), (-3.2 + s * .28, 6.1, 8.3)], .06, wood, n=8)
[tube([(-3.52, 5.6 + i * .05, .6 + i * .75), (-2.88, 5.6 + i * .05, .6 + i * .75)], .04, wood2, n=8) for i in range(11)] if False else None
# hoist on its rail, over the left rear
tube([(-W, 2.6, 8.45), (W, 2.6, 8.45)], .12, yellow, n=8); box((.9, .5, .55), (2.9, 2.6, 8.05), yellow, bevel=.06); [tube([(2.9 + q, 2.6, 7.8), (2.9 + q, 2.6, 5.9)], .025, steel, n=6) for q in (-.12, .12)]; cyl(.2, .2, (2.9, 2.6, 5.8), steel, rot=Y, n=20); tube([(2.9, 2.6, 5.65), (2.9, 2.6, 5.4), (3.1, 2.6, 5.2), (2.95, 2.6, 5.0), (2.72, 2.6, 5.12)], .05, steel, res=6, n=8)
for i in range(26): lathe([(.035, -.015), (.06, -.015), (.06, .015), (.035, .015), (.035, -.015)], (3.25 + .12 * math.sin(i * .3), 2.6, 7.75 - i * .11), steel, rot=(math.pi / 2, 0, (i % 2) * 1.57), n=10)
# strings of bulbs, cage lamps, cables
for k, y in enumerate((5.3, 1.0)):
    P = [(-W + i * 1.05, y + .1 * math.sin(i), 8.9 - .75 * math.sin((i % 5) / 5 * math.pi)) for i in range(21)]; tube(P, .016, dark, res=3, n=5); [(cyl(.045, .1, (x, y_, z - .07), dark, n=8, bevel=0), sphere(.085, (x, y_, z - .19), gwarm, scale=(1, 1, 1.25), n=12)) for x, y_, z in P[1:-1]]
for x, z in ((-9.3, 4.6), (2.9 - 1.6, 7.3)): cyl(.2, .12, (x, B - .4, z), steel, rot=Y); sphere(.15, (x, B - .55, z), gwhite, scale=(1, 1.3, 1), n=16); [tube([(x + math.cos(a) * .2, B - .45, z + math.sin(a) * .2), (x + math.cos(a) * .2, B - .75, z + math.sin(a) * .2), (x, B - .85, z)], .014, steel, res=3, n=5) for a in (i / 6 * tau for i in range(6))]
tube([(-3, 5, .05), (-3.5, 3, .05), (-2.8, 1.8, .05), (-4.2, .2, .05), (-3.3, -2, .05), (-4.5, -5, .05)], .045, rub, res=8, n=7); tube([(2.6, 1.2, .06), (3.6, 2.2, .06), (4.6, 2.6, .06), (4.9, 1.6, .06)], .04, red, res=8, n=7)
# notices
box((1.6, .05, 2.2), (-1.35, B - .22, 6.3), paper, rot=(0, .04, 0), bevel=0); flat_text('120', (-1.35, B - .26, 6.1), .95, red, t=.004); flat_text('asleep\ncount them nightly', (-1.35, B - .26, 5.5), .2, ink, t=.004); flat_text('ORDER', (-1.35, B - .26, 7.0), .36, ink, t=.004)
# sand that has blown in
for d in ((-9.6, 5.6, 2.2, 1.5, .7), (9.3, 5.9, 2.6, 1.2, .6), (1.9, 6.3, 2, .8, .42), (-10.3, -7, 1.3, 4, .8), (10.3, -8, 1.4, 4.5, .9), (7, -11.5, 4, 1.6, .5), (-6.5, -11.8, 4, 1.5, .45)): drift(*d)
group('bench', (bx, B - 1.5, 0)); by = B - 1.5
box((7.8, 2.1, .2), (bx, by, 2.52), wood, bevel=.03); box((7.9, .14, .28), (bx, by - 1.05, 2.5), steel, bevel=.02); [box((.2, .2, 2.4), (bx + x, by + y, 1.2), frame, bevel=.02) for x in (-3.6, 0, 3.6) for y in (-.85, .85)]; box((7.4, 1.8, .1), (bx, by, .7), iron, bevel=.01)
for j, m in enumerate((tealp, orangep, whitep)): box((1.9, 1.7, .5), (bx - 2.45, by - .05, 2.1 - j * .55), m, bevel=.03); box((.7, .08, .08), (bx - 2.45, by - .95, 2.15 - j * .55), bright, bevel=.02)
vx, vy = bx + 3.3, by - .75; box((.5, .6, .22), (vx, vy, 2.73), tealp, bevel=.03); [box((.62, .14, .36), (vx, vy + q, 2.98), steel, bevel=.03) for q in (-.14, .2)]; cyl(.05, .6, (vx, vy - .45, 2.93), bright, rot=Y); cyl(.025, .5, (vx, vy - .72, 2.93), bright, rot=X)
box((2.1, .95, 1.5), (bx - .2, by + .35, 3.5), creamp, bevel=.1, seg=3, taper=(.96, .9)); box((1.75, .1, 1.15), (bx - .2, by - .13, 3.58), dark, rot=(.04, 0, 0), bevel=.05, seg=3); [cyl(.05, .05, (bx - .8 + .2 * i, by - .15, 2.9), (gamber, steel, steel, red)[i], rot=Y, n=12) for i in range(4)]; box((1.7, .6, .1), (bx - .2, by - .6, 2.68), creamp, rot=(.08, 0, 0), bevel=.03); [box((.115, .11, .06), (bx - .9 + .14 * i, by - .8 + .14 * j, 2.745 + .012 * j), dark if (i * j) % 7 else orangep, rot=(.08, 0, 0), bevel=.012) for i in range(11) for j in range(4)]
def board(x, y, w, d, a): # circuit board with parts
    E_ = Matrix.Rotation(a, 3, 'Z'); q = lambda u, v, z: tuple(Vector((x, y, 2.64)) + E_ @ Vector((u * w, v * d, z))); box((w, d, .025), q(0, 0, .015), pcb, rot=(0, 0, a), bevel=.003); [box((rnd(.08, .2), rnd(.08, .2), .04), q(rnd(-.4, .4), rnd(-.4, .4), .045), dark, rot=(0, 0, a), bevel=.004) for _ in range(7)]; [cyl(.022, .1, q(rnd(-.45, .45), rnd(-.45, .45), .07), steel, n=10, bevel=.004) for _ in range(6)]; [box((.03, .03, .02), q(-.4 + .1 * i, .42, .04), (ggreen, gamber)[i % 2], bevel=0) for i in range(3)]; [tube([q(.5, -.3 + .2 * i, .03), q(.65, -.3 + .22 * i, .12), q(.85, -.1 + .1 * i, .02)], .012, (red, yellow, dark)[i], res=5, n=5) for i in range(3)]
board(bx + 1.5, by - .35, 1.1, .8, .25); board(bx - 1.7, by - .6, .7, .5, -.3); board(bx + 2.3, by + .35, .55, .5, .5)
box((.95, .6, .7), (bx - 1.9, by + .4, 2.98), tealp, bevel=.04); box((.45, .03, .4), (bx - 2.05, by + .09, 3.02), ggreen, bevel=0); [cyl(.05, .05, (bx - 1.65, by + .08, 3.18 - .16 * i), bright, rot=Y, n=12) for i in range(3)]
cyl(.22, .06, (bx + 2.6, by + .4, 2.66), dark); tube([(bx + 2.6, by + .4, 2.68), (bx + 2.9, by + .45, 3.7), (bx + 2.2, by + .1, 4.35)], .04, steel, n=8); lathe([(.08, .22), (.14, .18), (.34, -.14), (.32, -.14), (.06, .18)], (bx + 2.05, by + .02, 4.3), orangep, rot=(0, .5, 0), n=28); sphere(.11, (bx + 2.0, by + .02, 4.22), gwhite, n=14)
[lathe([(.05, -.1), (.17, -.1), (.17, -.08), (.11, -.08), (.11, .08), (.17, .08), (.17, .1), (.05, .1), (.05, -.1)], (bx + .95 + .27 * i, by + .6, 2.8), (red, yellow, tealp)[i], rot=X, n=22) for i in range(3)]; [junk(bx + x, by, .76) for x in (-.6, .9, 2.4)]
group('turntable')
lathe([(0, .05), (2.5, .05), (2.56, .03), (2.56, -.1), (0, -.1)], (0, 0, 0), iron, n=72); lathe([(2.6, .06), (2.95, .04), (3.05, -.08), (2.6, -.08), (2.6, .06)], (0, 0, 0), yellow, n=72); [box((.34, .2, .02), (math.cos(a) * 2.78, math.sin(a) * 2.78, .05), dark, rot=(0, -.05, a + .5), bevel=0) for a in (i / 24 * tau for i in range(24))]; [box((2.3, .05, .012), (math.cos(a) * 1.3, math.sin(a) * 1.3, .056), dark, rot=(0, 0, a), bevel=0) for a in (i / 8 * tau for i in range(8))]; [lathe([(q, .05), (q + .05, .05), (q + .05, .07), (q, .07), (q, .05)], (0, 0, 0), steel, n=60) for q in (.7, 1.6)]; bolts([(math.cos(a) * 2.38, math.sin(a) * 2.38, .06) for a in (i / 24 * tau for i in range(24))], steel, r=.05, h=.03); [box((.22, .06, .05), (math.cos(a) * 2.98, math.sin(a) * 2.98, .0), gwarm, rot=(0, 0, a + math.pi / 2), bevel=.01) for a in (i / 12 * tau for i in range(12))]
group('lamp', (0, -1.2, 9.6))
tube([(0, -1.2, 9.6), (0, -1.2, 8.75)], .03, dark, n=8); lathe([(.1, 8.78), (.16, 8.7), (.3, 8.6), (.95, 8.3), (1.0, 8.18), (.96, 8.18), (.9, 8.28), (.25, 8.55), (.08, 8.68)], (0, -1.2, 0), tealp, n=48); sphere(.24, (0, -1.2, 8.35), gwhite, n=18); [tube([(math.cos(a) * .95, -1.2 + math.sin(a) * .95, 8.2), (math.cos(a) * .5, -1.2 + math.sin(a) * .5, 8.02), (0, -1.2, 7.98)], .015, steel, res=3, n=5) for a in (i / 8 * tau for i in range(8))]
finish('shed', SIZE, samples=8)
