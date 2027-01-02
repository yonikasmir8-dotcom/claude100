"""Small desert props sharing one texture."""
from world_mats import *
import math
reset(11); tau = math.tau
rust = pm('rust', '#7a3a20', worn=.5, rust=.9, dust=.5); blue = pm('blue', '#2f5560', worn=.7, rust=.55, dust=.5); red = pm('red', '#8f2b18', worn=.65, rust=.4, dust=.45); yel = pm('yel', '#c08a1c', worn=.65, rust=.45, dust=.45); white = pm('white', '#cfc8b8', worn=.5, rust=.4, dust=.4); steel = pm('steel', '#77746c', metal=.8, worn=.2, rust=.5, dust=.35, rough=.42); dark = pm('dark', '#1b1c1c', worn=.4, rust=.2, dust=.45); rub = pm('rub', '#141312', worn=0, rust=0, dust=.8, rough=.92, bump=.5); orange = pm('orange', '#c9551c', worn=.55, rust=.3, dust=.45)
wood = raw('wood', '#7d5c3c', '#9a7a55', .4, rough=.88, streak=.7, dust=.5, edge='#b3946c', bump=.8); cloth = raw('cloth', '#b8532a', '#cf6c38', .5, rough=.95, streak=.2, dust=.45, bump=.7); con = raw('con', '#a59a87', '#8f8474', .6, crack=.5, edge='#c2b49d')
spot('barrel', 1)
lathe([(0, .02), (.27, .02), (.29, 0), (.3, .02), (.29, .04), (.29, .28), (.305, .3), (.29, .32), (.29, .56), (.305, .58), (.29, .6), (.29, .85), (.3, .87), (.29, .89), (.275, .87), (0, .865)], (0, 0, 0), blue, n=28); cyl(.035, .03, (.15, .08, .88), steel, n=10); cyl(.02, .03, (-.17, -.06, .88), steel, n=8)
spot('crate', 1.4)
for z in (.04, .96): [beam((-.5, y, z), (.5, y, z), .07, .07, wood) for y in (-.5, .5)]; [beam((x, -.5, z), (x, .5, z), .07, .07, wood) for x in (-.5, .5)]
[beam((x, y, 0), (x, y, 1), .08, .08, wood) for x in (-.5, .5) for y in (-.5, .5)]
for i in range(5):
    q = -.38 + i * .19; [box((.18, .025, .92), (q, s * .47, .5), wood, rot=(0, R.uniform(-.015, .015), 0), bevel=.004, seg=1) for s in (-1, 1)]; [box((.025, .18, .92), (s * .47, q, .5), wood, bevel=.004, seg=1) for s in (-1, 1)]; box((.95, .18, .025), (0, q, .96), wood, rot=(0, 0, R.uniform(-.02, .02)), bevel=.004, seg=1)
for s in (-1, 1): beam((-.44, s * .5, .08), (.44, s * .5, .92), .09, .03, wood)
spot('pallet', 1.4)
[box((1.2, .1, .02), (0, -.45 + i * .15, .135), wood, rot=(0, 0, R.uniform(-.015, .015)), bevel=.003, seg=1) for i in range(7) if i != 4]; [box((.1, 1, .09), (x, 0, .07), wood, bevel=.004, seg=1) for x in (-.54, 0, .54)]; [box((1.2, .1, .018), (0, y, .012), wood, bevel=.003, seg=1) for y in (-.45, 0, .45)]; box((.5, .1, .02), (-.3, .17, .15), wood, rot=(0, .12, .5), bevel=.003, seg=1)
spot('container', 3.5); # 6 m shipping box, one door torn open
cm = pm('cont', '#8f3c1e', 3, worn=.55, rust=.65, dust=.5); W, D, H = 1.22, 3.03, 2.59
def corr(x0, x1, z0, z1, n, loc, rot, m):
    bm = bmesh.new(); pts = []; w = (x1 - x0) / n
    for i in range(n): a = x0 + i * w; pts += [(a, 0), (a + w * .36, 0), (a + w * .5, .035), (a + w * .86, .035)]
    pts.append((x1, 0)); a = [bm.verts.new((x, y, z0)) for x, y in pts]; b = [bm.verts.new((x, y, z1)) for x, y in pts]; [bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])) for i in range(len(pts) - 1)]; o = kit.add(bm, m, loc, rot, smooth=False); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .012
for s in (-1, 1): corr(-D, D, .16, H - .1, 20, (s * W, 0, 0), (0, 0, math.pi / 2), cm)
corr(-W, W, .16, H - .1, 8, (0, D, 0), (0, 0, 0), cm); box((2 * W, 2 * D, .03), (0, 0, H - .05), cm, bevel=0); box((2 * W, 2 * D, .05), (0, 0, .15), wood, bevel=0)
for x in (-W, W):
    [beam((x, -D, z), (x, D, z), .1, .14, cm) for z in (.08, H - .05)]; [beam((x, y, 0), (x, y, H), .12, .12, cm) for y in (-D, D)]
for y in (-D, D): [beam((-W, y, z), (W, y, z), .1, .12, cm) for z in (.08, H - .05)]
for s, a in ((-1, -1.9), (1, .05)):
    q = Matrix.Rotation(a * 1, 3, 'Z'); hx = V(s * (W - .05), -D - .03, 0); T = lambda x, z: tuple(hx + q @ V(-s * x, 0, 0) + V(0, 0, z)); box((1.13, .045, 2.3), T(.58, 1.33), cm, rot=(0, 0, a), bevel=.01, seg=1)
    for x in (.3, .8): pipe(tuple(V(*T(x, .25)) + q @ V(0, -.05, 0)), tuple(V(*T(x, 2.42)) + q @ V(0, -.05, 0)), .018, steel, 6); box((.3, .03, .04), tuple(V(*T(x - .1, 1.1)) + q @ V(0, -.07, 0)), steel, rot=(0, 0, a), bevel=.005, seg=1)
def tyre(q, w, loc, rot):
    h = w / 2; lathe([(q * .58, -h * .8), (q * .72, -h), (q * .9, -h * .96), (q * .99, -h * .6), (q, h * .6), (q * .9, h * .96), (q * .72, h), (q * .58, h * .8), (q * .62, 0), (q * .58, -h * .8)], loc, rub, rot=rot, n=26); M_ = Euler(rot).to_matrix()
    for i in range(18): a = i / 18 * tau; box((q * .1, q * .16, w * .78), tuple(V(*loc) + M_ @ V(math.cos(a) * q * .985, math.sin(a) * q * .985, 0)), rub, rot=tuple((M_ @ Matrix.Rotation(a, 3, 'Z')).to_euler()), bevel=0)
spot('tyre', 1); tyre(.36, .24, (0, 0, .12), (0, 0, 0))
spot('tyrepile', 2.6)
for i, (x, y, z, rx, ry) in enumerate(((0, 0, .12, 0, 0), (.72, .15, .12, 0, 0), (-.5, .55, .12, 0, 0), (.25, -.62, .12, .05, 0), (.12, .1, .36, .06, .05), (.5, -.1, .37, 0, .1), (-.12, .28, .6, .1, .08), (-.62, -.3, .34, 1.0, .5))): tyre(.36, .23, (x, y, z), (rx, ry, 0))
drift(1.2, .9, .2, (-.3, .5, 0))
spot('cable_spool', 1.8)
for x in (-.4, .4): cyl(.72, .06, (x, 0, .72), wood, rot=(0, math.pi / 2, 0), n=32, bevel=.006); [cyl(.02, .09, (x, math.cos(a) * .3, .72 + math.sin(a) * .3), steel, rot=(0, math.pi / 2, 0), n=6) for a in (0, tau / 3, 2 * tau / 3)]
lathe([(.3, -.37)] + [(.42 + .022 * (i % 2), -.36 + i * .036) for i in range(21)] + [(.3, .37)], (0, 0, .72), dark, rot=(0, math.pi / 2, 0), n=28); tube([(.1, -.44, .7), (.1, -.5, .3), (.2, -.6, .03), (.5, -.9, .025), (.3, -1.1, .025)], .02, dark, res=5, n=6)
spot('generator', 1.8)
for s in (-1, 1): tube([(s * .36, -.55, .05), (s * .36, -.55, .78), (s * .36, .55, .78), (s * .36, .55, .05), (s * .36, -.55, .05)], .022, yel, n=8); beam((s * .36, -.55, .06), (s * .36, .55, .06), .06, .06, yel)
[pipe((-.36, y, .78), (.36, y, .78), .022, yel) for y in (-.55, .55)]; [beam((-.36, y, .08), (.36, y, .08), .06, .05, dark) for y in (-.35, .35)]; box((.52, .38, .4), (0, -.2, .33), dark, bevel=.03); [box((.54, .02, .3), (0, -.34 + i * .045, .35), steel, bevel=0) for i in range(7)]; cyl(.19, .42, (0, .24, .32), steel, rot=(math.pi / 2, 0, 0)); box((.56, .5, .15), (0, .1, .65), red, bevel=.05, seg=3); cyl(.04, .04, (.1, .1, .74), dark); box((.3, .05, .24), (0, .5, .42), white, bevel=.01); [cyl(.03, .02, (-.08 + i * .08, .53, .44), dark, rot=(math.pi / 2, 0, 0), n=10) for i in range(3)]; tube([(.2, -.4, .4), (.3, -.45, .5), (.3, -.45, .95)], .025, rust, res=4)
spot('jerrycan', .8); box((.16, .34, .42), (0, 0, .22), red, bevel=.035, seg=3); [box((.17, .24, .012), (0, 0, .22), dark, rot=(k, 0, 0), bevel=.004) for k in (.9, -.9)]; [tube([(x, -.1, .42), (x, -.09, .48), (x, .08, .48), (x, .09, .42)], .01, red, n=6) for x in (-.045, 0, .045)]; cyl(.03, .05, (0, -.14, .45), dark, rot=(.4, 0, 0), n=12)
spot('sign', 1.6); [pipe((x, 0, -.2), (x + .03, .06, 2.1), .03, steel) for x in (-.4, .4)]; plate([(-.7, -.38), (.68, -.4), (.72, .34), (.2, .4), (.05, .28), (-.7, .36)], .006, (0, -.02, 1.75), yel, rot=(math.pi / 2, 0, 0), dent=.05); [box((.55, .004, .05), (.02, -.05, 1.6 + i * .14), dark, rot=(0, R.uniform(-.05, .05), 0), bevel=0) for i in range(3)]; drift(.8, .5, .22)
spot('cone', .8); lathe([(0, .7), (.03, .7), (.035, .68), (.14, .04)], (0, 0, 0), orange, n=20); box((.38, .38, .035), (0, 0, .02), dark, bevel=.015); lathe([(.078, .4), (.101, .25)], (0, 0, 0), white, n=20).scale = (1.02, 1.02, 1)
spot('pipe', 2.4); lathe([(.4, -2), (.45, -2), (.45, 2), (.4, 2), (.4, -2)], (0, 0, .45), con, rot=(math.pi / 2, 0, 0), n=28); drift(.8, 2, .28, (-.35, 0, 0))
spot('supply_crate', 2.2); box((1.3, 1.0, .74), (0, 0, .47), white, bevel=.05, seg=3)
for x in (-.66, .66):
    for y in (-.51, .51): box((.14, .14, .8), (x, y, .47), orange, bevel=.03); 
for z in (.13, .82): [beam((-.6, s * .52, z), (.6, s * .52, z), .07, .07, orange) for s in (-1, 1)]; [beam((s * .67, -.45, z), (s * .67, .45, z), .07, .07, orange) for s in (-1, 1)]
[cyl(.1, .1, (x, y, .05), rub, n=14) for x in (-.5, .5) for y in (-.38, .38)]; box((.3, .03, .2), (0, -.51, .5), dark, bevel=.008); cyl(.03, .02, (-.08, -.53, .55), pm('lampg', '#59ffe0', glow=5.) if False else mat('lampg', '#59ffe0', glow=5.), rot=(math.pi / 2, 0, 0), n=10, bevel=0)
tube([(-.5, -.3, .86), (-.2, -.1, 1.02), (.1, .2, .95), (.55, .3, .86)], .012, rope(), res=5, n=5); o = plate([(-.7, -.5), (.6, -.62), (.9, .1), (.5, .62), (-.5, .5)], .012, (.15, .1, .92), cloth, dent=.16, cuts=9)
spot('filter_drum', 1); lathe([(0, 0), (.26, 0), (.28, .02), (.28, .1), (.25, .12), (.25, .62), (.28, .64), (.28, .74), (.24, .76), (.1, .77), (.1, .84), (0, .84)], (0, 0, 0), white, n=26); [box((.02, .02, .5), (math.cos(a) * .25, math.sin(a) * .25, .37), steel, rot=(0, 0, a), bevel=0) for a in (i / 24 * tau for i in range(24))]; lathe([(.262, .3), (.262, .42)], (0, 0, 0), blue, n=26); tube([(-.14, 0, .76), (-.14, 0, .88), (.14, 0, .88), (.14, 0, .76)], .014, dark, n=6)
spot('chest', 1.5); box((.95, .5, .36), (0, 0, .2), blue, bevel=.02); box((.97, .52, .14), (0, .02, .45), blue, rot=(-.04, 0, 0), bevel=.035, seg=3); [box((.05, .54, .5), (x, 0, .26), steel, bevel=.008, seg=1) for x in (-.36, .36)]; [box((.09, .03, .1), (x, -.265, .38), steel, bevel=.008, seg=1) for x in (-.2, .2)]; [tube([(s * .48, -.1, .28), (s * .53, -.1, .22), (s * .53, .1, .22), (s * .48, .1, .28)], .012, steel, n=6) for s in (-1, 1)]; drift(.9, .55, .14, (.15, .15, 0))
done('props')
