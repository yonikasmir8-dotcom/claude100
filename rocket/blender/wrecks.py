"""Dead vehicles, sunk in sand."""
from world_mats import *
import math
reset(21); tau = math.tau
rust = pm('rust', '#7a3a1e', 2, worn=.5, rust=.95, dust=.55, under='#5a2c18'); blue = pm('blue', '#4a6a70', 2, worn=.75, rust=.7, dust=.55); cream = pm('cream', '#c4b694', 2, worn=.65, rust=.7, dust=.5); yel = pm('yel', '#bf8a20', 2, worn=.65, rust=.65, dust=.5); grn = pm('grn', '#5b5f3c', 2, worn=.55, rust=.5, dust=.6); steel = pm('steel', '#6b665e', 2, metal=.7, worn=.2, rust=.8, dust=.4); dark = pm('dark', '#171615', 2, worn=.4, rust=.6, dust=.55); rub = pm('rub', '#141312', worn=0, rust=0, dust=.85, rough=.94, bump=.5); gl = glass()
def cut(o, tool): # applied at once so the cutter never reaches the export
    m = o.modifiers.new('x', 'BOOLEAN'); m.object = tool; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); mt = o.data.materials[0]; o.modifiers.clear(); o.data = me; me.materials.clear(); me.materials.append(mt); [setattr(p, 'material_index', 0) for p in me.polygons]; bpy.data.objects.remove(tool); assert len(me.polygons) > 20, 'boolean ate the body'
def tool(size, loc, rot=(0, 0, 0), r=None): # boolean cutter, never exported
    o = cyl(r, size, loc, dark, rot=rot, n=20, bevel=0) if r else box(size, loc, dark, rot=rot, bevel=0); kit.GROUPS[kit._group]['obs'].remove(o); return o
def wheel(loc, q=.33, w=.22, tilt=0, flat=True, bare=False, yaw=0):
    ro = (0, math.pi / 2 + tilt, yaw); 
    if not bare: lathe([(q * .62, -w * .42), (q * .8, -w * .5), (q * .97, -w * .4), (q, 0), (q * .97, w * .4), (q * .8, w * .5), (q * .62, w * .42)], loc, rub, rot=ro, n=20)
    lathe([(q * .64, -w * .42), (q * .55, -w * .3), (q * .5, w * .1), (q * .2, w * .16), (0, w * .16)], loc, steel, rot=ro, n=20); lathe([(q * .64, w * .42), (q * .55, w * .3), (q * .5, w * .1)], loc, steel, rot=ro, n=20)
def shell(rows, m, sub=0):
    """Car body: rows along y of half outlines [(x, z)...] from the centre line of the top, down the side, to the floor. Mirrored and closed."""
    bm = bmesh.new(); R_ = []
    for y, pts in rows: l = [bm.verts.new((x, y, z)) for x, z in pts]; r = [bm.verts.new((-x, y, z)) if x > 1e-4 else l[i] for i, (x, z) in enumerate(pts)]; R_.append(l + r[::-1])
    n = len(R_[0])
    for a, b in zip(R_, R_[1:]):
        for i in range(n): q = list(dict.fromkeys([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]])); len(q) > 2 and bm.faces.new(q)
    for e in (R_[0], R_[-1]): bm.faces.new(list(dict.fromkeys(e)))
    for v in bm.verts: v.co += V(*(noise.noise(v.co * 2.3 + V(k * 9, 3, 1)) for k in range(3))) * .025
    return kit.add(bm, m)
def car(m, m2, L=4.5, W=.86, belt=.86, sill=.28, nose=-.72, cab0=-.75, cab1=.95, tail=1.0, roof=1.38, van=False):
    h = L / 2; f = lambda y, t, w: (y, [(0, t + .02), (w * .55, t + .015), (w * .88, t - .02), (w * .98, t - .1), (w, (t + sill) / 2), (w * .97, sill + .06), (w * .9, sill), (0, sill)])
    hd = belt - .04 if not van else belt + .1; o = shell([f(-h, hd - .2, W * .9), f(-h + .1, hd - .1, W * .97), f(-h + .5, hd - .03, W), f(cab0 - .35, hd + .03, W), f(cab0, belt + .03, W), f(0, belt + .03, W * 1.01), f(cab1, belt + .03, W), f(cab1 + .5, belt + (.0 if not van else .03), W), f(h - .2, belt - .05 if not van else belt, W * .97), f(h, belt - .16, W * .92)], m)
    axf, axr = -h + .82, h - .88
    cut(o, tool((W * 1.72, cab1 - cab0 + (0 if not van else h - cab1 - .15), 1.2), (0, (cab0 + cab1) / 2 + (0 if not van else (h - cab1 - .15) / 2), sill + .68))); cut(o, tool((W * 1.4, h + cab0 - .62 if not van else .3, .8), (0, (-h + cab0) / 2 - .08, sill + .62)))
    for y in (axf, axr): cut(o, tool(3, (0, y, .33), (0, math.pi / 2, 0), .41))
    for s in (-1, 1): # door seams, lights, sills
        for y in (cab0 + .05, .12, cab1 - .02): box((.012, .018, belt - sill - .1), (s * W * 1.0, y, (belt + sill) / 2), dark, bevel=0)
        box((.03, .1, .025), (s * (W + .015), -.0, belt - .12), steel, bevel=.006, seg=1); cyl(.085, .05, (s * W * .66, -h - .0, hd - .28), steel, rot=(math.pi / 2, 0, 0), n=14); cyl(.07, .01, (s * W * .66, -h - .03, hd - .28), gl, rot=(math.pi / 2, 0, 0), n=14, bevel=0); box((.14, .03, .1), (s * W * .74, h + .0, belt - .3), pm('tailr', '#6a1810', 2, worn=.3, rust=.3, dust=.5), bevel=.01, seg=1)
        # pillars and roof rails
        y2 = h - .1 if van else cab1 + .42; P = [(s * W * .93, cab0 - .0, belt), (s * W * .74, cab0 + (.55 if not van else .3), roof - .03), (s * W * .74, cab1 - .2 if not van else h - .25, roof), (s * W * .9, y2, belt)]; tube(P, .033, m, n=6, res=3); tube([(s * W * .95, .12, belt), (s * W * .76, .14, roof - .02)], .035, m, n=6); van and tube([(s * W * .95, cab1, belt), (s * W * .76, cab1, roof - .02)], .035, m, n=6)
    y0, y1 = cab0 + (.55 if not van else .3), (cab1 - .2 if not van else h - .25); w = W * .76; plate([(-w, y0), (w, y0), (w, y1), (-w, y1)], .012, (0, 0, roof - .04), m2, dent=.07, cuts=9)
    for z, y in ((roof - .03, y0), (roof, y1)): pipe((-w, y, z), (w, y, z), .03, m, 6)
    pipe((-W * .93, cab0, belt), (W * .93, cab0, belt), .035, m, 6)
    # inside: seats burnt to springs, wheel, dash, engine block
    for s in (-1, 1): box((.5, .5, .14), (s * .38, .05, sill + .2), dark, bevel=.04); box((.5, .12, .55), (s * .38, .32, sill + .52), dark, rot=(-.25, 0, 0), bevel=.04)
    box((W * 1.7, .2, .2), (0, cab0 + .16, belt - .1), dark, bevel=.04); lathe([(.16, -.012), (.185, 0), (.16, .012), (.145, 0), (.16, -.012)], (-.38, cab0 + .4, belt - .02), dark, rot=(1.1, 0, 0), n=20)
    if not van: box((.5, .55, .35), (0, -h + .75, sill + .28), steel, bevel=.03, seg=1); cyl(.17, .1, (0, -h + .75, sill + .5), rust, n=16); plate([(-W * .8, -.5), (W * .8, -.5), (W * .86, .45), (-W * .86, .45)], .008, (.06, cab0 - .5, hd + .36), m2, rot=(-.75, .06, .05), dent=.06)
    box((W * 1.9, .1, .14), (0, -h - .06, sill + .13), steel, rot=(0, .04, 0), bevel=.03); box((W * 1.9, .1, .14), (0, h + .05, sill + .13), steel, bevel=.03)
    wheel((-W + .1, axf, .3), yaw=.4); wheel((W - .1, axr, .3)); wheel((-W + .1, axr, .3), bare=True); pipe((-W, axr, .3), (W, axr, .3), .04, steel); pipe((-W, axf, .3), (W, axf, .3), .03, steel); cyl(.14, .05, (W - .06, axf, .3), steel, rot=(0, math.pi / 2, 0), n=16)
    # one door hangs open
    plate([(-.45, -.28), (.42, -.28), (.42, .22), (-.45, .22)], .03, (W + .32, cab0 + .25, (belt + sill) / 2 + .02), m2, rot=(math.pi / 2, 0, -.55), dent=.03)
    drift(1.5, 1.3, .55, (-.55, h - .5, -.05)); drift(1.2, 1.7, .4, (W * .8, -h + 1, -.05))
spot('sedan', 5); car(blue, rust)
spot('van', 5); car(cream, cream, L=4.8, W=.93, belt=1.12, sill=.3, cab0=-1.35, cab1=-.1, roof=2.02, van=True)
for s in (-1, 1): plate([(-1.15, -.42), (1.1, -.42), (1.05, .4), (-1.12, .42)], .012, (s * .85, 1.05, 1.55), cream, rot=(math.pi / 2, 0, math.pi / 2), dent=.05)
spot('bus', 7)
W, L, H = 1.25, 5.4, 3.0
box((2 * W, 2 * L, .1), (0, 0, .75), dark, bevel=0); plate([(-W, -L), (W, -L), (W, L), (-W, L)], .02, (0, 0, H), yel, dent=.1, cuts=14)
for s in (-1, 1):
    ys = [-L + i * 1.08 for i in range(11)]; a = [(y, z) for y in (-L, L) for z in (0,)]; [beam((s * W, y, .7), (s * (W - .06), y, H + .02), .09, .09, yel, bevel=0) for y in ys]; [beam((s * (W + o), -L, z), (s * (W + o), L, z), .05, q, yel, bevel=0) for z, q, o in ((.95, .5, 0), (1.45, .5, .012), (2.72, .5, 0))]; [beam((s * (W + .03), -L, z), (s * (W + .03), L, z), .02, .06, dark, bevel=0) for z in (1.2, 1.62)]
    for i in range(10):
        if (i * 7 + (s > 0) * 3) % 5 < 2: p = jag((0, 0), (.98, 0), 3, .01) + [(.98, 0)] + jag((.98, R.uniform(.15, .7)), (0, R.uniform(.15, .7)), 6, .16) + [(0, .3)]; plate([(x - .49, z) for x, z in p[:-1]], .006, (s * (W - .03), ys[i] + .54, 1.73), gl, rot=(math.pi / 2, 0, math.pi / 2), bevel=0)
    for y in (-3.5, 2.9): lathe([(.62, -.05), (.66, 0), (.62, .05)], (s * (W + .02), y, .55), dark, rot=(0, math.pi / 2, 0), n=24); wheel((s * (W - .18), y, .4), .5, .3, bare=(y < 0 and s > 0))
for y, t in ((-L, 1), (L, 0)): box((2 * W, .08, .8), (0, y, 1.1), yel, bevel=.02, seg=1); box((2 * W, .08, .4), (0, y, 2.85), yel, bevel=.02, seg=1); pipe((0, y, 1.45), (0, y, 2.7), .04, yel); box((2.5, .14, .2), (0, y * 1.01, .72), steel, bevel=.03)
[cyl(.12, .06, (s * .95, -L - .05, 1.05), gl, rot=(math.pi / 2, 0, 0), n=16) for s in (-1, 1)]; box((1.5, .03, .28), (0, -L - .05, 2.85), dark, bevel=.01)
for i in range(8): [box((.85, .1, .6), (s * .72, -3.6 + i * 1.02, 1.35), dark, rot=(-.15, 0, 0), bevel=.03, seg=1) for s in (-1, 1) if R.random() < .8]; 
drift(2.6, 4.2, 1.1, (1.1, 2.2, -.1)); drift(2, 2.6, .8, (-1.1, -3.6, -.1))
def cab(y, m, z=.9): # blunt lorry cab, nose at y
    o = shell([(y - .05, [(0, z + 1.0), (1.0, z + .98), (1.12, z + .9), (1.16, z + .3), (1.1, z), (0, z)]), (y + .15, [(0, z + 1.12), (1.02, z + 1.1), (1.15, z + 1.0), (1.2, z + .4), (1.14, z - .05), (0, z - .05)]), (y + 1.75, [(0, z + 1.12), (1.02, z + 1.1), (1.15, z + 1.0), (1.2, z + .4), (1.14, z - .05), (0, z - .05)])], m); cut(o, tool((2.1, 1.45, 1.1), (0, y + .92, z + .7)))
    for s in (-1, 1): tube([(s * 1.1, y + .06, z + 1.05), (s * .98, y + .4, z + 1.85), (s * .98, y + 1.66, z + 1.9), (s * 1.1, y + 1.7, z + 1.05)], .05, m, n=6, res=3); tube([(s * 1.12, y + 1.15, z + 1.0), (s * .99, y + 1.15, z + 1.88)], .04, m, n=6); cyl(.13, .06, (s * .85, y - .06, z + .3), gl, rot=(math.pi / 2, 0, 0), n=16); tube([(s * 1.15, y + .25, z + 1.1), (s * 1.42, y + .1, z + 1.3)], .015, dark, n=5); box((.1, .03, .3), (s * 1.42, y + .1, z + 1.4), dark, bevel=.01, seg=1)
    plate([(-1, 0), (1, 0), (1, 1.3), (-1, 1.3)], .015, (0, y + .38, z + 1.86), m, dent=.08); box((1.9, .12, .7), (0, y + 1.66, z + 1.4), m, bevel=.02, seg=1); [box((1.5, .03, .04), (0, y - .07, z + .48 + i * .09), dark, bevel=0) for i in range(5)]; box((2.35, .18, .24), (0, y - .1, z - .05), steel, bevel=.03); [box((.55, .5, .14), (s * .6, y + .95, z + .3), dark, bevel=.04) for s in (-1, 1)]; [box((.55, .12, .6), (s * .6, y + 1.25, z + .65), dark, bevel=.04) for s in (-1, 1)]
def chassis(y0, y1, axles): [beam((s * .42, y0, .78), (s * .42, y1, .78), .1, .24, dark, bevel=0) for s in (-1, 1)]; [beam((-.42, y, .78), (.42, y, .78), .08, .12, dark, bevel=0) for y in [y0 + (y1 - y0) * i / 6 for i in range(7)]]; [(pipe((-.95, y, .5), (.95, y, .5), .07, steel), [wheel((s * .98, y, .48), .5, .3, bare=(i == 1 and s > 0)) for s in (-1, 1)]) for i, y in enumerate(axles)]
spot('truck', 6); cab(-3.7, rust); chassis(-3.4, 3.7, (-2.9, 1.9, 3.0)); box((2.4, 5.2, .1), (0, 1.05, 1.02), rust, bevel=0)
for s in (-1, 1): [beam((s * 1.18, -1.5 + i * .85, 1.05), (s * 1.18, -1.5 + i * .85, 1.95), .07, .07, rust, bevel=0) for i in range(7)]; [plate([(-2.55, -.14), (2.5, -.14), (2.5, .14), (-2.55, .14)], .03, (s * 1.22, 1.05, 1.25 + i * .33), cream if i == 1 else rust, rot=(math.pi / 2, 0, math.pi / 2), dent=.04, cuts=5) for i in range(2 if s > 0 else 3)]
drift(1.1, 2.2, .55, (.2, 2.2, 1.05)); drift(1.8, 2.8, .7, (1, 2.4, -.1)); drift(1.4, 1.5, .5, (-1, -3.2, -.1))
spot('tanker', 6); cab(-5.6, cream); chassis(-5.2, 5.4, (-4.8, -2.5, 3.4, 4.5)); q = 1.18; lathe([(0, -3.95), (.6, -3.9), (1.0, -3.72), (q, -3.4)] + [v for i in range(5) for v in ((q, -3.3 + i * 1.65), (q + .035, -3.27 + i * 1.65), (q + .035, -3.15 + i * 1.65), (q, -3.12 + i * 1.65))] + [(q, 3.5), (1.0, 3.75), (.6, 3.9), (0, 3.95)], (0, 1.35, 2.05), rust, rot=(-math.pi / 2, 0, 0), n=32)
box((.5, 6.5, .04), (0, 1.35, 3.27), steel, bevel=0); [cyl(.3, .18, (0, y, 3.36), steel, n=18) for y in (-.6, 1.35, 3.3)]; [pipe((s * .3, -1.8, 3.28), (s * .3, 4.5, 3.28), .02, steel, 5) for s in (-1, 1)]; [pipe((s * .22, 5.36, .9), (s * .22, 5.36, 3.3), .025, steel, 5) for s in (-1, 1)]; [pipe((-.22, 5.36, 1 + i * .32), (.22, 5.36, 1 + i * .32), .016, steel, 4) for i in range(7)]; [box((.12, .5, .5), (s * .8, y, 1.0), dark, bevel=.02, seg=1) for s in (-1, 1) for y in (-1.3, 3.9)]; drift(2, 3.6, .9, (-1.2, 2.5, -.1)); drift(1.5, 1.8, .5, (1.1, -4.6, -.1))
spot('tank', 5)
shell([(-3.3, [(0, 1.0), (1.0, 1.0), (1.05, .95), (1.05, .8), (.95, .7), (0, .7)]), (-2.2, [(0, 1.42), (1.6, 1.42), (1.66, 1.36), (1.66, 1.15), (1.0, .5), (0, .5)]), (2.9, [(0, 1.5), (1.6, 1.5), (1.66, 1.44), (1.66, 1.15), (1.0, .5), (0, .5)]), (3.3, [(0, 1.35), (1.5, 1.35), (1.55, 1.3), (1.55, 1.1), (1.0, .75), (0, .75)])], grn)
for s in (-1, 1):
    pts = [(-2.9, .42), (-3.25, .72), (-2.95, 1.05), (2.9, 1.1), (3.2, .78), (2.75, .42), (2.3, .1), (-2.3, .1)]; P = [V(0, a, b) for a, b in pts]; per = [(P[i], P[(i + 1) % 8]) for i in range(8)]
    for a, b in per:
        n_ = max(1, round((b - a).length / .17))
        for i in range(n_):
            if s > 0 and a.z > .9 and a.y > -3 and b.y > 0 and i > n_ * .6: continue
            c = a.lerp(b, (i + .5) / n_); d = (b - a).normalized(); box((.5, .155, .05), (s * 1.38, c.y, c.z), dark, rot=(math.atan2(d.z, d.y), 0, 0), bevel=0); box((.5, .03, .035), (s * 1.38, c.y - d.z * -.035, c.z - d.y * .035 if b.y < a.y else c.z + d.y * .035), steel, rot=(math.atan2(d.z, d.y), 0, 0), bevel=0)
    [cyl(.34, .36, (s * 1.36, -2.2 + i * .88, .46), grn, rot=(0, math.pi / 2, 0), n=18) for i in range(6)]; [cyl(.28, .38, (s * 1.36, y, .74), steel, rot=(0, math.pi / 2, 0), n=14) for y in (-2.9, 2.85)]; plate([(-3.1, -.28), (3.0, -.28), (3.0, .28), (-3.1, .28)], .02, (s * 1.42, 0, 1.18), grn, rot=(0, 0, math.pi / 2), dent=.06)
bm = bmesh.new(); ring = [(-1.0, -1.1), (-.45, -1.55), (.45, -1.55), (1.0, -1.1), (1.15, .3), (.85, 1.45), (-.85, 1.45), (-1.15, .3)]; a = [bm.verts.new((x, y, 0)) for x, y in ring]; b = [bm.verts.new((x * .74, y * .78, .68)) for x, y in ring]; bm.faces.new(a[::-1]); bm.faces.new(b); [bm.faces.new((a[i], a[(i + 1) % 8], b[(i + 1) % 8], b[i])) for i in range(8)]; kit.add(bm, grn, (0, -.1, 1.56), (.03, .05, .35), .04)
gq = Matrix.Rotation(.35, 3, 'Z'); G = lambda y, z: tuple(gq @ V(0, y, 0) + V(0, -.1, 1.56 + z)); tube([G(-1.2, .32), G(-4.6, .08)], .085, grn, n=14); tube([G(-3.1, .187), G(-3.6, .152)], .125, grn, n=14); tube([G(-4.5, .087), G(-4.85, .063)], .12, dark, n=14); tube([G(-1.1, .33), G(-1.9, .272)], .17, grn, n=14); cyl(.34, .12, (.2, .5, 2.28), grn, n=20); cyl(.3, .05, (.42, .72, 2.55), grn, rot=(0, 1.1, .6), n=20); [box((.5, .3, .25), (s * .6, 2.3, 1.62), grn, bevel=.02, seg=1) for s in (-1, 1)]; [cyl(.1, .5, (x, 1.8, 1.62), steel, rot=(0, math.pi / 2, 0), n=12) for x in (-1.2, 1.2)]
drift(2.2, 2.6, .9, (1.4, 1.6, -.1)); drift(1.6, 2, .6, (-1.3, -2.2, -.1))
done('wrecks')
