"""Raider pursuit car: a chopped hot rod with a plough, a harpoon on the roof and someone else's brain bolted to the back."""
from vkit import *
reset(11); M = scrap(); group('body')
# frame rails and narrow chopped body
for s in (-1, 1): tube([(s * .42, -2.3, .5), (s * .46, -1.3, .48), (s * .5, 0, .42), (s * .5, 1.2, .46), (s * .44, 2.05, .66)], .055, M.iron, res=4)
for y, z in ((-2.2, .5), (-1.45, .48), (-.5, .44), (.9, .44), (2.0, .66)): rod((-.46, y, z), (.46, y, z), .045, M.iron)
loft([ell(-2.15, .3, .2, .86, 5), ell(-1.6, .4, .26, .86, 5), ell(-.75, .52, .33, .84, 6), ell(-.55, .64, .36, .82, 7)], M.blood)        # engine cowl
loft([ell(-.55, .72, .38, .82, 7), ell(.3, .76, .4, .82, 7), ell(1.0, .72, .38, .84, 6), ell(1.75, .52, .28, .92, 5)], M.black)              # tub
loft([ell(-.5, .58, .06, 1.2, 6), ell(-.16, .56, .27, 1.3, 6), ell(.75, .54, .27, 1.31, 6), ell(1.5, .42, .1, 1.18, 5)], M.sand)               # chopped roof
box((.86, .03, .13), (0, -.4, 1.375), M.glass, rot=(-.95, 0, 0), bevel=.004); [box((.05, .05, .2), (x, -.43, 1.38), M.iron, rot=(-.95, 0, 0)) for x in (-.3, -.1, .1, .3)]
for s in (-1, 1):
    box((.02, .62, .11), (s * .555, .25, 1.4), M.glass, bevel=.003); [box((.035, .04, .2), (s * .57, -.02 + i * .18, 1.4), M.iron) for i in range(4)]
    plate([(-.62, -.27), (.58, -.25), (.52, .22), (.1, .27), (-.55, .24)], .01, (s * .77, .25, .86), M.sand if s < 0 else M.rust, rot=(PI / 2, 0, s * PI / 2), dent=.035); plate([(-.3, -.16), (.3, -.19), (.27, .15), (-.33, .17)], .01, (s * .795, .55, .98), M.blood if s < 0 else M.black, rot=(PI / 2, .12, s * PI / 2), dent=.03)
    bolts([(s * .8, -.25 + i * .2, .67) for i in range(6)] + [(s * .8, -.2 + i * .2, 1.08) for i in range(5)], M.steel, r=.018, rot=SIDE); [spike((s * .78, -.4 + i * .26, .62), (s, -.25, .1), .34, M.steel, r=.03) for i in range(6)]
    tube([(s * .55, 1.75, .95), (s * .62, 1.9, 1.3), (s * .6, 2.05, 1.75)], .05, M.iron, res=5); spike((s * .6, 2.04, 1.72), (0, .2, 1), .4, M.steel, r=.05)
# engine bursting out of the cowl
box((.44, .7, .2), (0, -1.35, 1.1), M.steel, bevel=.02)
for s in (-1, 1):
    box((.16, .66, .12), (s * .24, -1.35, 1.2), M.chrome, rot=(0, s * .6, 0), bevel=.03, seg=3)
    for i in range(4): y = -1.6 + i * .17; tube([(s * .3, y, 1.12), (s * .46, y, 1.08), (s * .6, y + .08, 1.2), (s * (.64 + .02 * i), y + .16, 1.46 + .05 * i)], .037, M.chrome, res=5, n=10); ring(.037, .009, (s * (.64 + .02 * i), y + .16, 1.46 + .05 * i), M.iron, n=12, k=5)
box((.3, .5, .2), (0, -1.33, 1.34), M.steel, bevel=.03, seg=3); [box((.32, .016, .016), (0, -1.54 + i * .045, 1.45), M.steel, bevel=.003) for i in range(10)]; box((.34, .4, .2), (0, -1.38, 1.56), M.black, bevel=.05, seg=3, taper=(1.1, .8)); [cyl(.06, .03, (x, -1.57, 1.58), M.dark, rot=FWD) for x in (-.09, .09)]
cyl(.14, .07, (0, -1.74, 1.14), M.steel, rot=FWD); cyl(.09, .07, (0, -1.74, 1.38), M.steel, rot=FWD); tube([(.13, -1.75, 1.14), (.085, -1.75, 1.38)], .016, M.rub); tube([(-.13, -1.75, 1.14), (-.085, -1.75, 1.38)], .016, M.rub)
box((.52, .07, .42), (0, -2.17, .9), M.iron, bevel=.02); [box((.03, .09, .4), (-.21 + i * .07, -2.18, .9), M.steel) for i in range(7)]
# plough, skull mascot, lamps
for s in (-1, 1):
    plate([(0, -.3), (1.05, -.26), (1.12, .1), (.9, .28), (0, .4)] if s > 0 else [(0, .4), (-.9, .28), (-1.12, .1), (-1.05, -.26), (0, -.3)], .03, (0, -2.78, .55), M.rust, rot=(PI / 2 - .25, 0, s * .5), dent=.04); rod((s * .35, -2.15, .5), (s * .42, -2.5, .52), .05, M.iron); rod((s * .5, -2.0, .62), (s * .8, -2.3, .55), .035, M.iron)
    for i in range(6): t = (i + .5) / 6; spike((s * t * 1.0, -2.8 + t * .55, .3), (s * .35, -1, -.05), .36, M.steel, r=.04)
    box((1.05, .05, .07), (s * .46, -2.58, .98), M.iron, rot=(0, .05 * s, s * .5)); light((s * .36, -2.2, 1.12), .1, M.iron, M.lamp); light((s * .58, -.35, 1.56), .065, M.iron, M.lamp)
skull((0, -2.38, 1.24), .42, M, horns=True); rod((0, -2.2, 1.0), (0, -2.3, 1.15), .04, M.iron)
chain((-.95, -2.35, .95), (.95, -2.35, .95), .2, M.steel, .06)
# front suspension arms, rear axle, roof rack, trophies
for s in (-1, 1):
    tube([(s * .4, -1.7, .55), (s * .78, -1.5, .5), (s * .4, -1.3, .55)], .035, M.iron); spring((s * .7, -1.5, .55), (s * .44, -1.5, .98), .06, .012, M.blood); rod((s * .3, 1.4, .62), (s * .85, 1.4, .62), .07, M.iron); spring((s * .66, 1.4, .68), (s * .5, 1.35, 1.1), .07, .014, M.blood)
    rod((s * .5, -.05, 1.6), (s * .46, 1.15, 1.56), .025, M.iron); [rod((s * .5, y, 1.5), (s * .5, y, 1.6), .02, M.iron) for y in (0, .5, 1.05)]
    cyl(.14, .75, (s * .6, 1.15, 1.12), M.rust, rot=FWD, bevel=.03, seg=3); [ring(.145, .012, (s * .6, y, 1.12), M.iron, rot=FWD, n=18, k=5) for y in (.92, 1.38)]; skull((s * .8, .98, .98), .17, M)
sphere(.12, (0, 1.78, 1.26), M.iron); chain((-.6, 1.95, 1.4), (.6, 1.95, 1.4), .25, M.steel, .05); [cyl(.045, .03, (s * .38, 2.1, .84), M.red, rot=FWD) for s in (-1, 1)]
plate([(-.5, 0), (.5, 0), (.44, .62), (.2, .5), (.02, .7), (-.2, .52), (-.46, .66)], .006, (0, 2.06, 1.5), M.cloth, rot=(PI / 2 + .18, 0, 0), dent=.05); rod((-.62, 2.04, 1.5), (.62, 2.04, 1.5), .022, M.iron)
mark((0, 1.62, 1.3), .2, M, rot=(-.15, 0, PI))
for nm, x, y, q, w in (('fl', -.95, -1.5, .43, .28), ('fr', .95, -1.5, .43, .28), ('rl', -1.02, 1.4, .58, .46), ('rr', 1.02, 1.4, .58, .46)): wheel('wheel_' + nm, (x, y, q), q, w, M, M.blood if x < 0 else M.sand, spikes=5)
# harpoon gun
group('turret', (0, .55, 1.6)); cyl(.3, .07, (0, .55, 1.62), M.iron, n=28); ring(.3, .03, (0, .55, 1.68), M.steel); rod((0, .55, 1.62), (0, .55, 1.9), .07, M.iron)
for s in (-1, 1): plate([(-.3, -.05), (.25, -.1), (.2, .42), (-.24, .5)], .012, (s * .26, .4, 1.84), M.rust, rot=(PI / 2, 0, s * PI / 2), dent=.03); rod((s * .1, .7, 1.95), (s * .16, .98, 1.9), .02, M.iron)
box((.16, .6, .17), (0, .5, 1.98), M.black, bevel=.02); rod((0, .25, 2.0), (0, -.55, 2.0), .05, M.steel); ring(.055, .016, (0, -.55, 2.0), M.iron, rot=FWD); rod((0, -.5, 2.0), (0, -1.0, 2.0), .018, M.chrome); spike((0, -.98, 2.0), (0, -1, 0), .26, M.steel, r=.05); [plate([(0, 0), (.1, .16), (0, .12)], .012, (0, -1.02, 2.0), M.steel, rot=(0, a, 0)) for a in (0, PI / 2, PI, -PI / 2)]
cyl(.13, .2, (.2, .62, 1.96), M.iron, rot=SIDE); [ring(.13, .014, (.13 + i * .035, .62, 1.96), M.steel, rot=SIDE, n=18, k=5) for i in range(5)]; tube([(.2, .5, 2.06), (.14, .1, 2.12), (.05, -.45, 2.08)], .012, M.steel, res=5, n=6); skull((0, .12, 2.16), .16, M)
done('raider')
