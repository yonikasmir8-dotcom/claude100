"""The seed vault's way in, set into the cliff."""
from world_mats import *
import math
reset(81); tau = math.tau
con = concrete(2.5); steel = pm('steel', '#77756f', 2.5, metal=.8, worn=.25, rust=.4, dust=.35, rough=.4); yel = pm('yel', '#c0871a', 2, worn=.6, rust=.4, dust=.35); dark = pm('dark', '#191b1c', 2, worn=.35, rust=.3, dust=.4); grn = pm('grn', '#3f5f52', 2.5, worn=.55, rust=.45, dust=.4); lit = mat('lit', '#8dffb0', glow=4.)
spot('frame', 16)
bm = bmesh.new(); n = 40; Rn, Zc = 2.75, 3.0; o = [Vector((x, z - Zc)) for x, z in ((-5.4, -.3), (-4.4, 6.9), (4.4, 6.9), (5.4, -.3))]
def outer(a): # ray from the door centre to the sloped concrete face
    d = Vector((math.cos(a), math.sin(a))); best = 99
    for i in range(4):
        p, e = o[i], o[(i + 1) % 4] - o[i]; den = d.x * e.y - d.y * e.x
        if abs(den) > 1e-6:
            t = (p.x * e.y - p.y * e.x) / den; u = (p.x * d.y - p.y * d.x) / den
            if t > 0 and -1e-4 <= u <= 1.0001: best = min(best, t)
    return d * best
angs = sorted([(i + .01) / n * tau for i in range(n)] + [math.atan2(p.y, p.x) % tau for p in o]); m_ = len(angs); I, I2, O, O2 = [], [], [], []
for a in angs: p = outer(a); I.append(bm.verts.new((math.cos(a) * Rn, -.9, Zc + math.sin(a) * Rn))); I2.append(bm.verts.new((math.cos(a) * Rn, 2.6, Zc + math.sin(a) * Rn))); O.append(bm.verts.new((p.x, -.9 + (p.y + Zc) * .1, Zc + p.y))); O2.append(bm.verts.new((p.x * 1.06, 3, Zc + p.y)))
for i in range(m_): j = (i + 1) % m_; [bm.faces.new(f) for f in ((I[i], I[j], O[j], O[i]), (I[i], I2[i], I2[j], I[j]), (O[i], O[j], O2[j], O2[i]), (I2[i], O2[i], O2[j], I2[j]))]
kit.add(bm, con, (0, 0, 0), (0, 0, 0), .06, 2); lathe([(2.45, -.1), (2.95, -.1), (2.95, .1), (2.8, .2), (2.45, .2), (2.45, -.1)], (0, -.95, Zc), steel, rot=(math.pi / 2, 0, 0), n=48); [cyl(.07, .1, (math.cos(a) * 2.87, -1.14, Zc + math.sin(a) * 2.87), steel, rot=(math.pi / 2, 0, 0), n=6) for a in (i / 24 * tau for i in range(24))]
[box((1.3, 9, 5.2), (s * 6.4, -2.6, 1.9), con, rot=(0, s * -.12, s * .12), bevel=.1, seg=2) for s in (-1, 1)]; box((11, 9, .3), (0, -3.5, -.08), con, bevel=.05, seg=1); [box((.5, 1.4, .02), (-3.6 + i * 1.2, -7.3, .08), yel, rot=(0, 0, .6), bevel=0) for i in range(7)]
for s in (-1, 1): box((.5, .35, .18), (s * 3.55, -.75, 5.9), dark, bevel=.03); box((.4, .02, .1), (s * 3.55, -.94, 5.88), lit, bevel=0); pipe((s * 3.9, -.75, 5.6), (s * 4.5, -1.1, .2), .06, steel, 8)
box((1, .25, 1.4), (3.9, -1.15, 1.7), grn, bevel=.04); box((.6, .02, .35), (3.9, -1.29, 2.0), lit, bevel=0); [box((.1, .03, .1), (3.65 + (i % 3) * .2, -1.29, 1.55 - (i // 3) * .2), dark, bevel=.01, seg=1) for i in range(6)]; drift(4, 2.5, .8, (-3.4, -5, 0)); drift(2.2, 1.6, .5, (3.6, -6, 0))
spot('door', 7) # turns about its centre; the spokes show it moving
lathe([(0, .0), (1.0, .0), (1.1, .08), (1.5, .08), (1.6, -.0), (2.2, 0), (2.3, .1), (2.42, .1), (2.48, .0), (2.48, -.8), (0, -.8)], (0, 0, 0), grn, rot=(math.pi / 2, 0, 0), n=56); [beam((math.cos(a) * .8, -.12, math.sin(a) * .8), (math.cos(a) * 2.2, -.12, math.sin(a) * 2.2), .34, .22, steel, bevel=.04, seg=2) for a in (i / 6 * tau for i in range(6))]; [cyl(.13, .4, (math.cos(a) * 2.28, -.15, math.sin(a) * 2.28), steel, rot=(math.pi / 2, 0, 0), n=14) for a in (i / 12 * tau for i in range(12))]
lathe([(.62, -.06), (.7, 0), (.62, .06), (.54, 0), (.62, -.06)], (0, -.55, 0), yel, rot=(math.pi / 2, 0, 0), n=28); [beam((0, -.5, 0), (math.cos(a) * .62, -.55, math.sin(a) * .62), .08, .08, yel) for a in (i / 5 * tau for i in range(5))]; cyl(.2, .6, (0, -.3, 0), steel, rot=(math.pi / 2, 0, 0), n=20); plate([(-.5, -.16), (.5, -.16), (.5, .16), (-.5, .16)], .02, (0, -.11, 1.3), yel, rot=(math.pi / 2, 0, 0))
spot('vent', 4); box((2.6, 2.6, .7), (0, 0, .25), con, bevel=.06); cyl(.85, 1.5, (0, 0, 1.3), steel, n=28); lathe([(.9, 0), (1.25, .15), (1.25, .25), (.4, .75), (0, .8)], (0, 0, 2.2), grn, n=28); [box((.03, .3, .22), (math.cos(a) * .9, math.sin(a) * .9, 2.05), steel, rot=(0, 0, a), bevel=0) for a in (i / 10 * tau for i in range(10))]; drift(1.7, 1.3, .6, (-.9, .8, -.1))
spot('antenna', 4); truss((0, 0, 0), (0, 0, 9), .8, 8, steel, .35, .04, .55, 3); box((1.6, 1.6, .4), (0, 0, .1), con, bevel=.05, seg=1); [beam((-1.1 + i * .12, 0, 6.2 + i * .55), (1.1 - i * .12, 0, 6.2 + i * .55), .04, .04, steel, bevel=0) for i in range(5)]; lathe([(0, 0), (.4, .08), (.75, .3), (.78, .28), (.42, .04), (0, -.04)], (0, -.45, 5), grn, rot=(math.pi / 2, 0, 0), n=26); pipe((0, 0, 9), (0, 0, 11), .03, steel, 5); sphere(.09, (0, 0, 9.1), lit, n=10); drift(1.2, .9, .3, (.6, .4, -.05))
done('vault', at=dict(frame=(0, 0, 0), door=(0, -.5, 3.0)))
