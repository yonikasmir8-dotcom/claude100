"""Broken concrete: towers, blocks, a fallen motorway, a dead petrol station."""
from world_mats import *
import math
reset(33); tau = math.tau
con = concrete(3); con2 = raw('con2', '#a88a68', '#c2a47e', 3, crack=.6, streak=.6, edge='#d2bd9a', bump=.5); rb = rebarm(2); gl = glass(2); steel = pm('steel', '#6b665e', 3, metal=.7, worn=.2, rust=.85, dust=.4); rust = pm('rust', '#7c3c20', 3, worn=.5, rust=.95, dust=.5); red = pm('red', '#9c3020', 3, worn=.6, rust=.5, dust=.5); white = pm('white', '#cdc3ae', 3, worn=.5, rust=.5, dust=.5); asph = raw('asph', '#2c2927', '#3c3733', 2, crack=.8, streak=.1, dust=.5, edge='#5a524a')
def frame(nx, ny, nk, bay, fl, keep, face=.7, m=con, skin=con2, lean=None):
    """Reinforced concrete frame. keep(i, j, k): does this cell still stand? Broken sides get torn slabs and bare rebar."""
    Q = Matrix.Identity(4) if not lean else Euler(lean).to_matrix().to_4x4(); n0 = len(kit.GROUPS[kit._group]['obs']); ox, oy = -nx * bay / 2, -ny * bay / 2; K = lambda i, j, k: 0 <= i < nx and 0 <= j < ny and 0 <= k < nk and keep(i, j, k)
    for i in range(nx + 1):
        for j in range(ny + 1):
            top = max([k + 1 for k in range(nk) for a in (i - 1, i) for b in (j - 1, j) if K(a, b, k)] + [0]); 
            if not top: continue
            x, y = ox + i * bay, oy + j * bay; e = R.uniform(.2, .9) if top < nk + 1 else 0; box((.5, .5, top * fl + e), (x, y, (top * fl + e) / 2), m, bevel=0); rebars([(x + a * .16, y + b * .16, top * fl + e) for a in (-1, 1) for b in (-1, 1)], (0, 0, 1), rb, .9, .022)
    for k in range(nk):
        for i in range(nx):
            for j in range(ny):
                if not K(i, j, k): continue
                x, y, z = ox + i * bay, oy + j * bay, (k + 1) * fl; c = [(0, 0), (bay, 0), (bay, bay), (0, bay)]; nb = [K(i, j - 1, k), K(i + 1, j, k), K(i, j + 1, k), K(i - 1, j, k)]; edgeB = [j == 0, i == nx - 1, j == ny - 1, i == 0]; o = []
                for s in range(4):
                    torn = not nb[s] and not edgeB[s]; o += [(px + (0 if px in (0,) else 0), py) for px, py in (jag(c[s], c[(s + 1) % 4], 6, .45) if torn else [c[s]])]
                    if torn: a, b = V(*c[s], 0), V(*c[(s + 1) % 4], 0); d = (b - a).cross(V(0, 0, 1)).normalized(); rebars([tuple(V(x, y, z - .12) + a.lerp(b, t) - d * .1) for t in (.2, .4, .62, .85)], tuple(d), rb, 1.1, .02)
                slab(o, .24, (x, y, z - .24), m)
                for s in range(4): # façade: sill, lintel and mullions, some of it gone
                    if nb[s] or not edgeB[s] or R.random() > face: continue
                    a, b = V(*c[s], 0), V(*c[(s + 1) % 4], 0); mid = (a + b) / 2; rz = math.atan2((b - a).y, (b - a).x); P = lambda t, h, off=.0: tuple(V(x, y, z - fl) + a.lerp(b, t) + V(0, 0, h) + (b - a).cross(V(0, 0, 1)).normalized() * off)
                    full = R.random() < .22; box((bay - .5, .2, fl - .3 if full else 1.0), P(.5, (fl - .2) / 2 if full else .5), skin, rot=(0, 0, rz), bevel=0)
                    if not full:
                        box((bay - .5, .22, .3), P(.5, fl - .4), skin, rot=(0, 0, rz), bevel=0); [box((.07, .1, fl - 1.5), P(t, 1 + (fl - 1.5) / 2), steel, rot=(0, 0, rz), bevel=0) for t in (.3, .5, .7) if R.random() < .75]
                        if R.random() < .45: w = bay * .2; h = fl - 1.55; q = [(-w / 2, 0), (w / 2, 0)] + jag((w / 2, h * R.uniform(.3, .9)), (-w / 2, h * R.uniform(.2, 1)), 4, .18) + [(-w / 2, .1)]; plate(q, .015, P(R.choice((.4, .6)), 1.0), gl, rot=(math.pi / 2, 0, rz), bevel=0, smooth=False)
    if lean:
        for ob in kit.GROUPS[kit._group]['obs'][n0:]: o0 = Matrix.Translation((kit.GROUPS[kit._group]['dx'], 0, 0)); ob.matrix_world = o0 @ Q @ o0.inverted() @ ob.matrix_world
spot('tower_a', 30); cutp = lambda i, j, k, n: k < n - 1.1 * i - .9 * j + 1.5 * noise.noise(V(i * .9, j * .9, 3))
frame(3, 3, 9, 4.6, 3.5, lambda i, j, k: cutp(i, j, k, 9.6) or (i == 0 and j == 0), .72); drift(12, 7, 2.6, (5, 7, 0)); drift(6, 9, 1.8, (-7, -2, 0)); frag(26, 11, (5, 4, .5), con, (.4, 1.5))
spot('tower_b', 30); frame(3, 2, 10, 4.4, 3.5, lambda i, j, k: k < 9.4 - 2.2 * i + j, .85, con, con, (0, .14, 0)); drift(10, 9, 3.2, (4, 0, 0)); drift(7, 5, 1.5, (-6, 4, 0)); frag(18, 10, (8, 0, .4), con, (.4, 1.4))
spot('block_a', 26); frame(4, 2, 3, 4.6, 3.3, lambda i, j, k: k < 3 - (i > 1) * (1 + (j == 0)) + (i == 0), .85); drift(9, 5, 2, (5, -4, 0)); frag(20, 9, (4, 1, .4), con2, (.3, 1.1))
spot('block_b', 22); frame(3, 2, 2, 4.8, 3.6, lambda i, j, k: not (i == 2 and k == 1) and not (i == 1 and j == 0 and k == 1), .7, con2, con); girder((1, -6, .3), (4, -2, 3.8), .35, steel); drift(8, 6, 1.9, (5, 3, 0)); frag(16, 8, (5, -2, .3), con, (.3, 1.1))
spot('overpass', 16) # 26 m of motorway on two piers, one end down
def deck(y0, y1, z0, z1, e0, e1):
    a = math.atan2(z1 - z0, y1 - y0); L = math.hypot(y1 - y0, z1 - z0); T = lambda x, y, z: tuple(V(0, (y0 + y1) / 2, (z0 + z1) / 2) + Euler((a, 0, 0)).to_matrix() @ V(x, y, z)); o = [(-5, -L / 2)] if not e0 else jag((-5, -L / 2), (5, -L / 2), 9, .6); o += ([(5, -L / 2)] if not e0 else []) + ([(5, L / 2), (-5, L / 2)] if not e1 else jag((5, L / 2), (-5, L / 2), 9, .6))
    slab(o, .35, T(0, 0, 0), con, (a, 0, 0)); slab([(x * .93, y * .985) for x, y in o], .05, T(0, 0, .35), asph, (a, 0, 0)); [box((.9, L - 1, 1.1), T(x, 0, -.55), con, rot=(a, 0, 0), bevel=0) for x in (-3.2, 0, 3.2)]; [box((.3, L - 1.2, .85), T(s * 4.8, 0, .75), con2, rot=(a, 0, 0), bevel=.05, seg=1) for s in (-1, 1)]; [box((.16, 1.8, .01), T(0, -L / 2 + 2 + i * 3.4, .405), white, rot=(a, 0, 0), bevel=0) for i in range(int(L / 3.4))]
    if e0: rebars([T(-4.5 + i * .75, -L / 2 + .2, .15) for i in range(13)], (0, -1, -.1), rb, 1.5, .025)
    if e1: rebars([T(-4.5 + i * .75, L / 2 - .2, .15) for i in range(13)], (0, 1, -.1), rb, 1.5, .025)
deck(-16, -2, 7.2, 7.2, 1, 0); deck(-2, 12, 7.1, -.2, 0, 1)
for y in (-10, -2.3): [cyl(.65, 6.2, (x, y, 3), con, n=20, bevel=0) for x in (-2.8, 2.8)]; box((9, 1.5, 1.0), (0, y, 5.85), con, bevel=.12, seg=1, taper=(1.0, 1))
drift(7, 7, 2.2, (0, 9, 0)); drift(4, 3, .9, (-3, -10, 0)); frag(16, 5, (1, 11, .4), con, (.3, 1.3)); frag(8, 4, (0, -16, 0), con, (.3, 1))
spot('wall_a', 9); slab([(-4, 0), (4, 0), (4, 1.2)] + jag((3.9, 1.3), (-.5, 3.4), 7, .25) + jag((-.5, 3.4), (-4, 2.7), 5, .2), .3, (0, .15, -.2), con2, (math.pi / 2, 0, 0)); rebars([(3.4 - i * .6, 0, 1.3 + i * .3) for i in range(7)], (.4, 0, 1), rb, .7, .014); drift(4, 1.6, .9, (1, .9, 0)); frag(10, 2.5, (1.5, -1.3, 0), con2, (.15, .5))
spot('wall_b', 9); slab([(-3, 0), (3, 0), (3, 2.2)] + jag((3, 2.2), (1.3, 2.4), 3, .2) + [(1.3, 1), (.1, 1), (.1, 2.6)] + jag((.1, 2.6), (-3, 1.5), 6, .25), .28, (0, .14, -.2), con, (math.pi / 2, 0, 0)); slab([(0, 0), (3, 0)] + jag((3, .3), (0, 2.3), 6, .25), .28, (-3, .1, -.2), con, (math.pi / 2, 0, math.pi / 2)); rebars([(-2.6 + i * .5, 0, 1.6 + i * .15) for i in range(6)], (0, 0, 1), rb, .6, .014); drift(3, 1.8, .8, (-1.4, 1.5, 0)); frag(8, 2, (1, -1.2, 0), con, (.15, .5))
spot('billboard', 12)
for x in (-3.6, 0, 3.6): girder((x, .3, -.5), (x, .3, 9), .3, steel); girder((x, 2.4, -.5), (x, .4, 6), .2, steel)
[girder((-5, .12, z), (5, .12, z), .16, steel) for z in (4.4, 6.5, 8.6)]; [pipe((-5, -.75, 4.1), (5, -.75, 4.1), .04, steel, 5)]; box((10, .8, .04), (0, -.35, 4.0), steel, bevel=0)
for i in range(6):
    if i == 4: continue
    w = 1.62; pts = [(-w / 2, 0), (w / 2, 0), (w / 2, 4.4), (-w / 2, 4.4)] if i not in (3, 5) else [(-w / 2, 0), (w / 2, .2 + i * .1)] + jag((w / 2, 3.2), (-w / 2, 4.3), 5, .4); plate(pts, .02, (-4.1 + i * 1.65, -.02, 4.3), white if i % 2 else red, rot=(math.pi / 2 + (.07 if i == 3 else 0), 0, 0), dent=.09)
plate([(-.8, 0), (.8, 0), (.8, 4.2), (-.8, 4.2)], .02, (2.6, -1.6, .1), red, rot=(.35, .1, .5), dent=.1); drift(3, 1.8, .6, (2, .5, 0))
spot('gas_station', 18)
for x in (-4.5, 4.5): box((.5, .5, 4.8), (x, -3, 2.2), white, bevel=.05, seg=1); box((1.1, 2.6, .18), (x, -3, .06), con, bevel=.05, seg=1)
CR = (.0, .1, 0); box((13, 7.5, .55), (0, -3, 4.75), white, rot=CR, bevel=.04, seg=1); box((13.1, 7.6, .28), (0, -3, 4.75), red, rot=CR, bevel=.03, seg=1); [box((.5, .12, .08), (x, -3 + y, 4.42 - x * .1), steel, rot=CR, bevel=0) for x in (-4, 0, 4) for y in (-2, 2)]
for x in (-4.5, 4.5): box((.75, .55, 1.6), (x, -4.0, .95), red, bevel=.06); box((.76, .4, .35), (x, -4.0, 1.4), steel, bevel=.02, seg=1); box((.5, .57, .25), (x, -4.0, 1.42), gl, bevel=0); tube([(x + .38, -4, 1.2), (x + .6, -4.1, .8), (x + .62, -4.1, .3), (x + .45, -4, .7), (x + .4, -4, 1.0)], .025, asph, res=5, n=6)
slab([(-5, 0), (5, 0), (5, 3.2), (1, 3.3)] + jag((1, 3.3), (-5, 2.4), 7, .25), .25, (0, 7.6, 0), con2, (math.pi / 2, 0, 0)); [slab([(0, 0), (4.5, 0), (4.5, 3.1)] + jag((4.5, 3.1), (0, 2.6), 4, .2), .22, (x, 3.1, 0), con2, (math.pi / 2, 0, math.pi / 2)) for x in (-5, 4.9)]; slab([(-5.2, 0), (2, .2)] + jag((2, .2), (1, 4.8), 7, .3) + [(-5.2, 4.8)], .2, (0, 2.9, 3.0), con, (.03, .0, 0)); [box((.1, .12, 2.7), (-4.9 + i * 1.64, 3.1, 1.35), steel, bevel=0) for i in range(7)]; box((10, .2, .5), (0, 3.1, 2.9), red, bevel=.02, seg=1)
for i in (0, 2, 3): plate([(-.75, 0), (.75, 0)] + jag((.75, R.uniform(.5, 2)), (-.75, R.uniform(.5, 2)), 5, .25), .015, (-4.1 + i * 1.64, 3.12, .05), gl, rot=(math.pi / 2, 0, 0), bevel=0, smooth=False)
drift(4, 2.4, 1.1, (3, 4.8, 0)); drift(3.5, 2, .8, (-4.5, -4.8, 0)); frag(10, 3, (2, 5, .2), con2, (.15, .6))
done('ruins', size=None if len(sys.argv) > 1 else 2048)
