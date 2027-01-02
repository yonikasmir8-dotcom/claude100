"""The ring road scrapyard: crushed stacks, crane, gate, press."""
from world_mats import *
import math
reset(41); tau = math.tau
C = [pm(n, c, 2, worn=.7, rust=r, dust=.45) for n, c, r in (('r1', '#8a3420', .7), ('b1', '#49686e', .7), ('y1', '#b98522', .6), ('w1', '#c2b69c', .7), ('g1', '#5e6b44', .7), ('k1', '#6e3316', .95))]; steel = pm('steel', '#6b665e', 2, metal=.7, worn=.25, rust=.75, dust=.35); dark = pm('dark', '#1a1817', 2, worn=.4, rust=.5, dust=.5); yel = pm('yel', '#c0871a', 3, worn=.65, rust=.5, dust=.45); rub = pm('rub', '#131211', worn=0, rust=0, dust=.8, rough=.93)
def crushed(x, y, z, a, m, L=4.2, W=1.7, H=.5): # a car pressed flat
    M_ = Matrix.Rotation(a, 4, 'Z'); P = lambda *p: tuple(V(x, y, z) + (M_ @ V(*p)))
    for h, k in ((.0, 1.), (.5, .93)):
        o = plate([(-W / 2 * k, -L / 2), (W / 2 * k, -L / 2 * 1.02), (W / 2, L / 2 * .98), (-W / 2, L / 2)], .03, P(0, 0, h * H + .1), m, rot=(R.uniform(-.03, .03), R.uniform(-.04, .04), a), dent=.2, cuts=6)
    for s in (-1, 1): plate([(-L / 2, 0), (L / 2, 0), (L / 2 * .95, H * .8), (-L / 2 * .9, H * .9)], .03, P(s * W / 2, 0, .08), m, rot=(math.pi / 2, 0, a + math.pi / 2), dent=.16, cuts=4)
    for s in (-1, 1): box((W * .9, .12, .16), P(0, s * (L / 2 + .03), .3), steel, rot=(0, R.uniform(-.1, .1), a), bevel=.02, seg=1); cyl(.24, .18, P(W * .46, s * L * .3, .22), dark, rot=(R.uniform(-.4, .4), math.pi / 2, a), n=14)
def stack(n, seed):
    z = 0
    for i in range(n): crushed(R.uniform(-.22, .22), R.uniform(-.3, .3), z, R.uniform(-.13, .13), C[(i * 5 + seed) % 6], H=R.uniform(.42, .68)); z += .68
    return z
spot('stack_a', 6); stack(6, 0); drift(2.4, 2.9, .8, (.6, .5, -.1))
spot('stack_b', 9); stack(4, 2); [crushed(2.5 + R.uniform(-.2, .2), R.uniform(-.3, .3), i * .66, .2 + R.uniform(-.1, .1), C[(i + 3) % 6]) for i in range(3)]; girder((-2.2, -2.5, 0), (-.4, 1.6, 3.4), .25, steel); drift(3, 2.5, .8, (1.5, 1.2, -.1))
spot('crane', 9) # lattice crawler crane with magnet
for s in (-1, 1): box((.8, 4.6, .9), (s * 1.6, 0, .5), dark, bevel=.35, seg=2); [cyl(.3, .84, (s * 1.6, -1.6 + i * .8, .34), steel, rot=(0, math.pi / 2, 0), n=14) for i in range(5)]; [box((.84, .08, .06), (s * 1.6, -2 + i * .33, .97), steel, bevel=0) for i in range(13)]
box((2.6, 2.4, .5), (0, 0, .95), dark, bevel=.05, seg=1); cyl(1.1, .3, (0, 0, 1.3), steel, n=28); box((3, 4.2, .3), (0, .5, 1.6), yel, bevel=.03, seg=1); box((2.9, 2, 1.7), (0, 1.5, 2.6), yel, bevel=.08, seg=2); [box((.03, 1.5, .06), (s * 1.46, 1.5, 2.2 + i * .18), dark, bevel=0) for s in (-1, 1) for i in range(6)]; box((1.9, .6, .9), (0, 2.8, 2.2), steel, bevel=.06)
box((1.1, 1.5, 1.7), (-.95, -.8, 2.6), yel, bevel=.06); box((1.12, 1.2, .8), (-.95, -.85, 2.85), dark, bevel=.02, seg=1); box((.9, 1.52, .8), (-.95, -.82, 2.85), dark, bevel=.02, seg=1)
B, T = (.3, -1.5, 1.9), (.3, -9.5, 14.5); truss(B, T, 1.0, 11, yel, .55, .055, .5); truss((.3, .2, 3.4), (.3, 1.3, 6.5), .8, 2, yel, .4, .05); [tube([(.3 + s * .2, 1.3, 6.5), (.3 + s * .15, -9.5, 14.5)], .025, steel, n=5) for s in (-1, 1)]; [tube([(.3 + s * .2, 1.3, 6.5), (.3 + s * .2, 2.6, 2.6)], .025, steel, n=5) for s in (-1, 1)]
cyl(.35, .3, (.3, -9.55, 14.5), steel, rot=(0, math.pi / 2, 0), n=18); [tube([(.3 + s * .1, -9.85, 14.4), (.3 + s * .1, -9.85, 4.2)], .02, dark, n=5) for s in (-1, 1)]; [tube([(.3, -9.85, 4.2), (.3 + math.cos(a) * .7, -9.85 + math.sin(a) * .7, 3.4)], .025, steel, n=5) for a in (0, 2.1, 4.2)]; lathe([(0, .5), (.35, .5), (.4, .3), (.95, .25), (1, .15), (1, 0), (0, 0)], (.3, -9.85, 2.9), dark, n=28); plate([(-.7, -.6), (.6, -.7), (.8, .5), (-.5, .7)], .02, (.4, -9.8, 2.8), C[0], rot=(.3, .2, .4), dent=.15)
drift(2.6, 3, .7, (1.4, 1.2, -.1))
spot('gate', 12)
for s in (-1, 1): truss((s * 4.2, 0, -.3), (s * 4.2, 0, 6.4), .9, 5, steel, r=.07); crushed(s * 5.1, .3, 0, .1, C[2 + s]); crushed(s * 5.0, .2, .65, -.1, C[3 - s]); lathe([(.3, -.1), (.42, -.12), (.42, .12), (.3, .1)], (s * 4.2, -.62, 4.2), rub, rot=(math.pi / 2, 0, 0), n=20)
truss((-4.6, 0, 6.5), (4.6, 0, 6.5), .8, 8, steel, r=.06); plate([(-3, -.55), (2.9, -.5), (3, .6), (-2.9, .55)], .03, (0, -.5, 6.6), C[3], rot=(math.pi / 2, .03, 0), dent=.1, cuts=10)
for i, w in enumerate((.5, .5, .5, .5, .5)): box((.1, .05, .7), (-1.9 + i * .95, -.58, 6.6), dark, bevel=0); box((.5, .05, .1), (-1.7 + i * .95, -.58, 6.9 if i % 2 else 6.3), dark, bevel=0)
for s in (-1, 1): q = Matrix.Rotation(s * -.9, 3, 'Z'); h = V(s * 3.7, 0, 0); tube([h + q @ V(-s * x, 0, z) for x, z in ((.05, .15), (3.4, .15), (3.4, 3.2), (.05, 3.5), (.05, .15))], .05, steel, n=6); [plate([(-.5, 0), (.5, 0), (.48, 2.6), (-.5, 2.4 + .2 * i)], .02, tuple(h + q @ V(-s * (.65 + i * 1.05), 0, .25)), C[(i * 2 + (s > 0)) % 6], rot=(math.pi / 2, 0, s * -.9), dent=.1) for i in range(3)]
drift(1.8, 1.4, .5, (4.9, -.8, -.1)); drift(1.9, 1.3, .6, (-4.8, .9, -.1))
spot('press', 7)
box((3.4, 5.4, .5), (0, 0, .3), steel, bevel=.04, seg=1); [box((.4, 5.2, 1.7), (s * 1.5, 0, 1.3), yel, bevel=.05, seg=1) for s in (-1, 1)]; [box((.12, .2, 1.6), (s * 1.74, -2.2 + i * .88, 1.3), steel, bevel=0) for s in (-1, 1) for i in range(6)]
for y in (-1.8, 1.8): [box((.55, .6, 4.6), (s * 1.5, y, 2.5), yel, bevel=.05, seg=1) for s in (-1, 1)]; box((3.7, .7, .8), (0, y, 4.9), yel, bevel=.06, seg=1); cyl(.32, 1.3, (0, y, 4.4), steel, n=20); cyl(.18, 1.6, (0, y, 3.4), C[3], n=16)
box((2.5, 4.9, .5), (0, 0, 2.75), steel, bevel=.06, seg=1); crushed(0, 0, .55, 0, C[1], H=.8); box((1.1, 1.4, 1.5), (2.7, .4, .85), C[4], bevel=.06); [cyl(.05, .04, (3.27, .0 + i * .25, 1.2), dark, rot=(0, math.pi / 2, 0), n=10) for i in range(3)]; [tube([(2.7, .2 + i * .2, 1.6), (2.4, .5, 3 + i * .3), (1.6, 1.6, 4.9 + i * .1), (.2, 1.75, 5.2)], .05, rub, res=5, n=7) for i in range(3)]; drift(1.6, 2.6, .5, (-1.8, .8, -.1))
spot('fence', 6)
for i in range(3): girder((-2.5 + i * 2.5, .1, -.4), (-2.5 + i * 2.5, .1 + R.uniform(-.1, .1), 3), .14, steel)
for i in range(5):
    w = R.uniform(1.0, 1.35); h = R.uniform(2.1, 2.9); m = C[(i * 2 + 1) % 6]; bm = bmesh.new(); n = 14; A = [bm.verts.new((-w / 2 + w * j / n, .035 * (1 if j % 2 else -1), 0)) for j in range(n + 1)]; B_ = [bm.verts.new((v.co.x, v.co.y, h + R.uniform(-.1, .1))) for v in A]; [bm.faces.new((A[j], A[j + 1], B_[j + 1], B_[j])) for j in range(n)]; o = kit.add(bm, m, (-2.4 + i * 1.2, -.02 + .05 * (i % 2), -.1), (R.uniform(-.05, .05), R.uniform(-.04, .04), R.uniform(-.04, .04)), smooth=True); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .01
[tube([(-2.9 + x * .2, .02 + math.sin(x * 2.2) * .09, 3.0 + math.cos(x * 2.2) * .09) for x in range(30)], .008, steel, n=4)]; drift(2.6, .9, .6, (.5, -.5, -.1))
done('scrapyard')
