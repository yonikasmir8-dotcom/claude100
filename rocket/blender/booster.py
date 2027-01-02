"""The crashed booster of Ark One, still wearing the Firsts' mark: a white ring broken at the top."""
from world_mats import *
import math
reset(121); tau = math.tau
hullm = pm('hull', '#2d3236', 4, worn=.45, rust=.45, dust=.5, rough=.4); pale = pm('pale', '#e6e4dc', 3, worn=.3, rust=.1, dust=.3); steel = pm('steel', '#83807a', 3, metal=.8, worn=.25, rust=.5, dust=.35); dark = pm('dark', '#121314', 3, worn=.3, rust=.3, dust=.4); burn = raw('burn', '#1b1614', '#3a2c24', 2, rough=.85, streak=.5, dust=.5, edge='#7d6a58', bump=.8); red = mat('red', '#ff2a18', glow=5.)
LY = (-math.pi / 2, 0, 0); BELL = [(.4, 0), (.34, -.4), (.55, -1.1), (.9, -1.9), (1.1, -2.6), (1.04, -2.6), (.85, -1.9), (.45, -1.0), (.28, -.4)]
def torn(r, y0, y1, cz, m, n=48, t=.12, ja=1.6): # open tube with a ragged far end
    bm = bmesh.new(); e1 = [R.uniform(0, ja) * (.9 + noise.noise(V(i * .35, 2, 0))) for i in range(n)]; K = 9
    rows = [[bm.verts.new((math.cos(i / n * tau) * r, y0 + (y1 - e1[i] - y0) * k / K, cz + math.sin(i / n * tau) * r)) for i in range(n)] for k in range(K + 1)]
    for a, b in zip(rows, rows[1:]): [bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])) for i in range(n)]
    kit.add(bm, m).modifiers.new('s', 'SOLIDIFY').thickness = -t
spot('body', 16); Rr, cz = 4.2, 3.1
torn(Rr, -9, 11, cz, hullm); [lathe([(Rr - .5, y), (Rr + .07, y), (Rr + .07, y + .35), (Rr - .5, y + .35)], (0, 0, cz), steel, rot=LY, n=48) for y in (-9, -3.5, 2)]; [lathe([(Rr - .35, y), (Rr - .1, y), (Rr - .1, y + .2), (Rr - .35, y + .2)], (0, 0, cz), burn, rot=LY, n=36) for y in (-6, -1, 4.6, 7)]
[beam((math.cos(a) * (Rr - .22), -8.8, cz + math.sin(a) * (Rr - .22)), (math.cos(a) * (Rr - .22), 9 + R.random(), cz + math.sin(a) * (Rr - .22)), .16, .2, burn, bevel=0) for a in (i / 12 * tau for i in range(12))]; rebars([(math.cos(a) * (Rr - .1), 8.8, cz + math.sin(a) * (Rr - .1)) for a in (i / 20 * tau for i in range(20))], (0, 1, 0), burn, 2.4, .06)
lathe([(0, -7.6), (3.4, -7.9), (4.1, -8.6)], (0, 0, cz), burn, rot=LY, n=40)
for a in [None] + [i / 6 * tau for i in range(6)]: x, z = (0, 0) if a is None else (math.cos(a) * 2.5, math.sin(a) * 2.5); lathe(BELL, (x, -8.6, cz + z), steel, rot=LY, n=26); tube([(x, -8.4, cz + z + .4), (x * 1.1 + .3, -9.2, cz + z * 1.1 + .55), (x * 1.1, -10, cz + z * 1.1 + .7)], .09, dark, res=4, n=6)
# the mark, painted on the -X flank
bm = bmesh.new(); rows = []
for a in (-math.pi + .5 + i * (tau - 1.0) / 26 for i in range(27)): # opening points up
    y, z = math.sin(a) * 2, math.cos(a) * 2; r = []
    for k in (.84, 1.16): zz = z * k; an = math.asin(max(-.95, min(.95, zz / Rr))); r.append(bm.verts.new((-math.cos(an) * (Rr + .025), -.6 + y * k, cz + zz)))
    rows.append(r)
[bm.faces.new((a[0], a[1], b[1], b[0])) for a, b in zip(rows, rows[1:])]; bmesh.ops.scale(bm, vec=(1, 1, -1), space=Matrix.Translation((0, 0, -cz)), verts=bm.verts); kit.add(bm, pale).modifiers.new('s', 'SOLIDIFY').thickness = .05
[box((.05, .9, .25), (-Rr - .0, -6.4 + i * 1.1, cz - .3), pale, bevel=0) for i in range(3)]; [tube([(1, 9, 1 + i * .5), (2 + i * .4, 11.5, .6), (1 + i, 13.5, .15)], .08, dark, res=5, n=6) for i in range(4)]; cyl(.2, .12, (-Rr * .72, 6.4, cz + Rr * .72), red, rot=(0, -.8, 0), n=12, bevel=0); drift(7, 9, 2.6, (4.2, 1, -.1)); drift(5, 4, 1.2, (-4.5, -7, -.1))
spot('nose', 11); NT = (-math.pi / 2 + .12, 0, 0); lathe([(0, -6.4), (.5, -6.2), (1.4, -5.2), (2.4, -3.5), (3.4, -1.2), (3.9, .8)], (0, 0, 2.5), hullm, rot=NT, n=44); torn(3.9, .6, 3.6, 2.6, hullm, 40, .12, 1.4); lathe([(2.42, -3.55), (2.55, -3.45), (2.62, -3.15), (2.52, -3.1)], (0, 0, 2.5), pale, rot=NT, n=44); [beam((math.cos(a) * 3.7, .6, 2.6 + math.sin(a) * 3.7), (math.cos(a) * 3.7, 3, 2.6 + math.sin(a) * 3.7), .15, .2, burn, bevel=0) for a in (i / 10 * tau for i in range(10))]; drift(5, 5, 1.8, (1.5, -1.5, -.1))
spot('debris_a', 9)
bm = bmesh.new(); n = 16; o_ = [R.uniform(-.5, .5) for _ in range(n + 1)]; rows = [[bm.verts.new((math.sin(-.85 + i * 1.7 / n) * 4.2, y + o_[i] * (1 if k in (0, 6) else .1), -2.6 + math.cos(-.85 + i * 1.7 / n) * 4.2 + noise.noise(V(i * .4, k * .5, 0)) * .4)) for i in range(n + 1)] for k, y in ((k, -2.5 + k * .85) for k in range(7))]; [bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])) for a, b in zip(rows, rows[1:]) for i in range(n)]; kit.add(bm, hullm, (0, 0, .3), (.15, .25, 0)).modifiers.new('s', 'SOLIDIFY').thickness = -.12
[tube([(math.sin(a) * 4.0, y, -2.5 + math.cos(a) * 4.0) for a in (-.8 + i * .2 for i in range(9))], .1, burn, n=5) for y in (-1.5, .5, 2)]; drift(3.2, 2.4, .7, (1, .8, -.1))
spot('debris_b', 7); lathe(BELL, (-1, 0, .9), steel, rot=(.9, .5, 0), n=26); sphere(.75, (1.2, .6, .5), burn, n=18); [girder((R.uniform(-2, 2), R.uniform(-1.5, 1.5), .1), (R.uniform(-2, 2), R.uniform(-1.5, 1.5), R.uniform(.4, 1.8)), .2, burn, .03) for _ in range(5)]; [plate([(-.7, -.5), (.8, -.6), (.6, .6), (-.6, .5)], .05, (R.uniform(-2, 2), R.uniform(-1.6, 1.6), R.uniform(.1, .5)), hullm if i % 2 else pale, rot=(R.uniform(-.8, .8), R.uniform(-.8, .8), i), dent=.15) for i in range(5)]; drift(2.4, 1.8, .5, (.3, .2, -.1))
done('booster')
