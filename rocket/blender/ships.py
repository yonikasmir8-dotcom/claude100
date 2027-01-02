"""Shared ship pieces. Every ship uses the Swift's mounts times its own factor, so ship_kit.glb fits all of them when scaled by it."""
from vkit import *
ENG, WING, GUN, HOLD = (1.05, 2.5, 1.25), (.6, .9, 1.14), (.5, -1.9, .95), (0, .9, .82)
def paints():
    M = hardware(); M.w = panels(mat('shellw', '#dedfd9', worn=.28, rust=.02, dust=.16, rough=.38, paint=1), .7, .42, .9); M.g = panels(mat('shellg', '#7d8785', worn=.3, rust=.04, dust=.16, rough=.45, paint=2), .5, .3, .7); return M
def nozzle(p, r, M, f=1.):
    lathe([(r * .72, 0), (r * .8, .25 * f), (r * .98, .62 * f), (r * .92, .62 * f), (r * .7, .25 * f), (r * .55, .05 * f)], p, M.burnt, rot=(-PI / 2, 0, 0), n=40); cyl(r * .6, .02 * f, Vector(p) + Vector((0, .2 * f, 0)), M.jet, rot=FWD, bevel=0, n=32)
    [box((.03 * f, .34 * f, .012 * f), Vector(p) + Vector((math.cos(a) * r * .9, .42 * f, math.sin(a) * r * .9)), M.steel, rot=(0, PI / 2 - a, 0), bevel=.003) for a in (i / 12 * math.tau for i in range(12))]
def nacelle(c, r, l, M, f=1.):
    x, y, z = c; loft([ell(y + t * l, r * k, r * k, z, 2, x=x, n=36) for t, k in ((-.5, .86), (-.46, 1.), (-.1, 1.08), (.3, 1.), (.5, .8))], M.w, res=3); ring(r * .84, r * .09, (x, y - l * .5, z), M.steel, rot=FWD, n=40, k=10); cyl(r * .76, .03 * f, (x, y - l * .505, z), M.dark, rot=FWD, n=36)
    [box((r * .68, .03 * f, r * .09), (x + math.cos(a) * r * .38, y - l * .52, z + math.sin(a) * r * .38), M.steel, rot=(0, -a, 0), bevel=0) for a in (i / 13 * math.tau for i in range(13))]; sphere(r * .2, (x, y - l * .52, z), M.orange, n=16); [ring(r * 1.07, .016 * f, (x, y + q * l, z), M.orange if q < 0 else M.dark, rot=FWD, n=40, k=8) for q in (-.28, .22)]; nozzle((x, y + l * .48, z), r * .9, M, f)
def wing(pts, t, m): # (x, y, z, chord, thickness) from root to tip
    return loft([[(x, y + c * .5 * math.cos(q), z + c * t * k * math.sin(q) * (.7 - .3 * math.cos(q))) for q in (j / 24 * math.tau for j in range(24))] for x, y, z, c, k in pts], m)
def gear(nm, x, y, z, M, f=1., wh=.16):
    group(nm, (x, y, z)); piston((x, y, z), (x, y + .05 * f, wh * f), .05 * f, M.white, M.chrome); rod((x, y - .3 * f, z), (x, y + .03 * f, z * .45), .022 * f, M.steel); box((.02 * f, .5 * f, .3 * f), (x + .2 * f, y, z - .14 * f), M.white, rot=(0, -.2, 0), bevel=.008 * f)
    for s in (-1, 1): c = (x + s * .09 * f, y + .05 * f, wh * f); cyl(wh * f, .1 * f, c, M.rub, rot=SIDE, bevel=.03 * f, seg=3, n=28); cyl(wh * .55 * f, .104 * f, c, M.steel, rot=SIDE, n=22)
def thruster(p, d, r, M): d = Vector(d); lathe([(r * .4, 0), (r * .6, r * .6), (r, r * 1.6), (r * .9, r * 1.6), (r * .4, r * .3)], p, M.burnt, rot=d.to_track_quat('Z', 'Y').to_euler(), n=18)
def stock(M, f, r=.33, l=1.7, span=2.5): # the parts the garage can swap
    e = [v * f for v in ENG]; g = [v * f for v in GUN]; h = [v * f for v in HOLD]
    group('engine_stock'); [(nacelle((s * e[0], e[1], e[2]), r * f, l * f, M, f), rod((s * .5 * f, 2.35 * f, 1.25 * f), (s * .85 * f, 2.4 * f, 1.25 * f), .1 * f, M.steel), tube([(s * .55 * f, 1.9 * f, 1.45 * f), (s * .8 * f, 2. * f, 1.62 * f), (s * 1.05 * f, 2.1 * f, 1.58 * f)], .03 * f, M.copper, res=5)) for s in (-1, 1)]
    group('wings_stock'); q = lambda x, y, z, c, k: (x * f, y * f, z * f, c * f, k)
    for s in (-1, 1): m = (span - .6); wing([q(s * .55, .9, 1.14, 1.9, 1.), q(s * (.6 + m * .45), 1.3, 1.08, 1.25, .9), q(s * span, 1.95, 1.02, .7, .7), q(s * (span + .12), 2.05, 1.02, .5, .3)], .075, M.w); box((.03 * f, .5 * f, .03 * f), q(s * (span + .13), 2.05, 1.03, 0, 0)[:3], M.red if s < 0 else M.lime, bevel=0); box((m * .6 * f, .16 * f, .02 * f), q(s * (.6 + m * .5), 1.72, 1.12, 0, 0)[:3], M.orange, rot=(-.05, 0, s * .3), bevel=.006 * f)
    group('gun_stock'); [(box((.12 * f, .6 * f, .13 * f), (s * g[0], g[1] + .3 * f, g[2]), M.g, bevel=.025 * f, seg=3), rod((s * g[0], g[1], g[2]), (s * g[0], g[1] - .55 * f, g[2]), .025 * f, M.steel), cyl(.018 * f, .01 * f, (s * g[0], g[1] - .555 * f, g[2]), M.cyan, rot=FWD, bevel=0)) for s in (-1, 1)]
    group('hold_stock'); box((.7 * f, 1.5 * f, .2 * f), (0, h[1], h[2] - .1 * f), M.g, bevel=.05 * f, seg=3); [box((.72 * f, .05 * f, .21 * f), (0, h[1] + y * f, h[2] - .1 * f), M.orange, bevel=.01 * f) for y in (-.5, .5)]
