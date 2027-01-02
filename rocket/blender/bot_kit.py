"""Modules for the bot. slot_variant__limb pieces ride that limb and turn about its joint."""
from vkit import *
reset(72); M = hardware(); SH, EL, WR = (.245, 0, 1.24), (.275, .02, .95), (.28, -.03, .7); V = lambda p, s: Vector((p[0] * s, p[1], p[2])); K = lambda n, o=(0, 0, 0): group(n, o); HD = (0, 0, 1.38); TO = (0, 0, .94)
def on(sv, limb, j):
    for nm, s in (('l', -1), ('r', 1)): group(f'{sv}__{limb}_{nm}', V(j, s)); yield s, V(j, s)
K('head_lamp', HD); rod((0, .03, 1.66), (0, .03, 1.71), .012, M.steel); light((0, -.02, 1.735), .052, M.orange, M.lamp); box((.02, .09, .02), (0, .05, 1.735), M.dark, bevel=.004)
K('head_dish', HD); rod((.165, .02, 1.56), (.2, .03, 1.7), .008, M.steel); lathe([(0, 0), (.04, .006), (.085, .03), (.11, .06), (.106, .063), (.08, .036), (.035, .012), (0, .008)], (.2, .03, 1.72), M.white, rot=(.8, .25, 0), n=36); rod((.2, .03, 1.72), (.213, -.018, 1.765), .003, M.steel, n=6); sphere(.01, (.213, -.02, 1.768), M.amber, n=10)
arc = [(math.cos(a) * .15, math.sin(a) * .135) for a in (PI + i / 23 * PI for i in range(24))]
K('head_visor', HD); loft([[(x * 1.14, y * 1.14, 1.59 + z) for x, y in arc] + [(x * 1.05, y * 1.05, 1.59 + z) for x, y in arc[::-1]] for z in (0, .045)], M.orange); box((.2, .012, .02), (0, -.16, 1.612), M.amber, bevel=0)
for s, e in on('arms_tool', 'fore', EL):
    w = V(WR, s); c = e.lerp(w, .5) + Vector((s * .055, 0, 0)); box((.035, .06, .15), c, M.orange, bevel=.01, seg=3); box((.005, .02, .01), c + Vector((s * .019, 0, .04)), M.lime, bevel=0); rod(c + Vector((0, -.02, -.07)), c + Vector((0, -.02, -.14)), .007, M.steel)
    cyl(.011, .03, c + Vector((0, -.02, -.15)), M.copper) if s < 0 else cyl(.03, .006, c + Vector((0, -.02, -.14)), M.steel, rot=SIDE, n=28)
for s, sh in on('arms_heavy', 'arm', SH): sphere(.105, sh + Vector((s * .035, 0, .015)), M.white, scale=(.8, 1, .85), n=26); box((.014, .15, .07), sh + Vector((s * .115, 0, 0)), M.orange, rot=(0, s * -.1, 0), bevel=.006)
for s, e in on('arms_heavy', 'fore', EL): w = V(WR, s); loft([[(c.x + r * math.cos(q), c.y + r * math.sin(q), c.z) for q in (j / 28 * math.tau for j in range(28))] for c, r in ((e.lerp(w, t), r) for t, r in ((.15, .045), (.2, .062), (.75, .078), (.9, .068)))], M.white); [piston(e + Vector((s * .05, y, 0)), w + Vector((s * .05, y, .03)), .011, M.dark, M.chrome) for y in (-.03, .05)]
K('torso_solar', TO); box((.16, .05, .2), (0, .15, 1.2), M.grey, bevel=.015, seg=3)
for s in (-1, 1):
    o = Vector((s * .22, .22, 1.24)); E3 = Euler((PI / 2 - .25, 0, -s * .25)); R3 = E3.to_matrix(); plate([(-.15, -.13), (.15, -.13), (.15, .13), (-.15, .13)], .008, o, M.glass, rot=E3[:], bevel=.002); rod((s * .06, .16, 1.24), (s * .12, .2, 1.24), .012, M.steel)
    for q in (-.001, .009): [box((.3, .003, .003), o + R3 @ Vector((0, y, q)), M.copper, rot=E3[:], bevel=0) for y in (-.09, -.045, 0, .045, .09)]
    [box((.31, .01, .016), o + R3 @ Vector((0, y, .004)), M.white, rot=E3[:], bevel=.003) for y in (-.13, .13)]
K('torso_armoured', TO); box((.26, .11, .28), (0, .18, 1.19), M.grey, bevel=.035, seg=3); [plate([(-.07, -.1), (.075, -.09), (.085, .06), (.02, .1), (-.07, .1)] if s > 0 else [(.07, .1), (-.02, .1), (-.085, .06), (-.075, -.09), (.07, -.1)], .014, (s * .13, -.155, 1.22), M.orange, rot=(PI / 2, 0, s * .45), bevel=.005) for s in (-1, 1)]; [box((.1, .16, .02), (s * .15, .02, 1.37), M.white, rot=(0, s * .45, 0), bevel=.008, seg=3) for s in (-1, 1)]; [cyl(.02, .1, (s * .08, .25, 1.3), M.burnt) for s in (-1, 1)]
done('bot_kit')
