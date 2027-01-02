"""The Firsts' drone in scrap clothing: a smooth white machine with raider junk wired over it."""
from vkit import *
reset(51); M = scrap(); panels(mat('shellw', '#dfe3e2', worn=.25, rust=.03, dust=.35, rough=.3), .3, .18, .3, .004); W = MATS['shellw']; Z = 1.0
group('body'); loft([ell(-.5, .03, .03, Z, 3), ell(-.44, .14, .11, Z, 3), ell(-.2, .27, .18, Z + .01, 2.8), ell(.1, .3, .19, Z + .02, 2.8), ell(.38, .2, .14, Z + .04, 2.6), ell(.62, .07, .06, Z + .08, 2.4), ell(.7, .02, .02, Z + .1, 2)], W, res=5)
ring(.15, .025, (0, -.43, Z), M.dark, rot=FWD, n=32); ring(.3, .018, (0, .05, Z + .02), M.iron, rot=FWD, n=40, k=8); plate([(-.25, -.3), (.2, -.26), (.24, .2), (-.05, .3), (-.27, .22)], .01, (.02, .08, Z + .2), M.rust, rot=(.06, .05, 0), dent=.05); bolts([(x, y, Z + .225) for x in (-.18, .17) for y in (-.14, .1, .26)], M.steel, r=.014)
for s in (-1, 1):
    plate([(-.3, -.12), (.26, -.15), (.22, .12), (-.26, .14)], .01, (s * .3, .05, Z + .0), M.sand if s < 0 else M.blood, rot=(PI / 2, .1 * s, s * PI / 2), dent=.035); [spike((s * .3, -.15 + i * .13, Z + .1), (s, -.1, .5), .22, M.steel, r=.02) for i in range(4)]; chain((s * .3, -.2, Z - .06), (s * .28, .32, Z - .05), .14, M.steel, .04); light((s * .2, -.36, Z + .13), .035, M.iron, M.lamp)
    tube([(s * .12, .3, Z - .1), (s * .2, .45, Z - .18), (s * .18, .62, Z - .12)], .03, M.iron, res=5); skull((s * .2, .42, Z - .22), .11, M)
skull((0, -.34, Z + .27), .24, M, tilt=-.2); mark((0, .42, Z + .24), .13, M, rot=(0, 0, PI)); tube([(0, .6, Z + .1), (0, .8, Z + .3), (0, .78, Z + .52)], .014, M.iron, res=5); plate([(0, 0), (.2, .03), (.16, .09), (.24, .16), (0, .18)], .004, (0, .78, Z + .32), M.cloth, rot=(PI / 2, 0, PI / 2), dent=.05)
box((.08, .34, .08), (0, -.2, Z - .24), M.black, bevel=.012); rod((0, -.3, Z - .24), (0, -.62, Z - .24), .018, M.steel); [ring(.024, .006, (0, -.42 - i * .04, Z - .24), M.iron, rot=FWD, n=14, k=5) for i in range(4)]; [rod((s * .05, -.12, Z - .1), (0, -.14, Z - .22), .012, M.iron) for s in (-1, 1)]
P4 = [(-.72, -.45), (.72, -.45), (-.72, .5), (.72, .5)]
for i, (x, y) in enumerate(P4):
    s = 1 if x > 0 else -1; t = 1 if y > 0 else -1; secs = []
    for j in range(6): u = j / 5; c = Vector((s * .2, t * .14, Z + .02)).lerp(Vector((x - s * .24, y, Z + .1)), u); w = .075 - .03 * u; secs.append([(c.x, c.y + w * math.cos(a), c.z + w * .55 * math.sin(a)) for a in (q / 16 * math.tau for q in range(16))])
    loft(secs, W); rod((s * .25, t * .2, Z - .08), (x - s * .25, y, Z + .04), .012, M.iron); ring(.27, .034, (x, y, Z + .1), W, n=40, k=10); ring(.275, .012, (x, y, Z + .065), M.iron, n=40, k=6); [rod((x, y, Z + .07), (x + math.cos(q) * .26, y + math.sin(q) * .26, Z + .08), .009, M.dark, n=6) for q in (.4, 2.5, 4.6)]; cyl(.05, .05, (x, y, Z + .08), M.dark)
    [spike((x + math.cos(q) * .29, y + math.sin(q) * .29, Z + .09), (math.cos(q), math.sin(q), .2), .14, M.steel, r=.014) for q in (a + math.atan2(y, x) for a in (-.7, 0, .7))]
for i, (x, y) in enumerate(P4):
    group(f'rotor_{i + 1}', (x, y, Z + .12)); sphere(.045, (x, y, Z + .125), M.iron, scale=(1, 1, .8), n=16)
    for k in range(5): q = k / 5 * math.tau; plate([(.03, -.02), (.14, -.045), (.225, -.03), (.225, .02), (.03, .02)], .005, (x, y, Z + .115), M.dark, rot=(0, .0, q), bevel=.001, seg=1)
group('eye', (0, -.44, Z)); sphere(.11, (0, -.44, Z), M.dark, n=28); lathe([(.07, 0), (.08, .02), (.06, .035), (.045, .03)], (0, -.52, Z), M.steel, rot=FWD, n=28); cyl(.045, .01, (0, -.545, Z), M.red, rot=FWD, n=24, bevel=0); [cyl(.014, .012, (math.cos(a) * .07, -.53, Z + math.sin(a) * .07), M.glass, rot=FWD, n=12) for a in (.8, 2.4, 3.9, 5.5)]
done('scout')
