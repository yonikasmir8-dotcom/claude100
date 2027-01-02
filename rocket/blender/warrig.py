"""The raiders' war truck: armoured cab, tanker fortress behind it, two gun nests and a ram."""
from vkit import *
reset(21); M = scrap(); group('cab', (0, -4.4, 0))
# cab: y -7 .. -2
for s in (-1, 1): box((.16, 5.4, .3), (s * .5, -4.3, .95), M.iron, bevel=.02)
[box((1.1, .2, .2), (0, y, .95), M.iron) for y in (-6.6, -5.2, -3.6, -2.0)]
loft([ell(-6.9, .62, .52, 1.75, 7), ell(-6.2, .72, .6, 1.78, 7), ell(-5.1, .86, .66, 1.82, 8)], M.rust)
loft([ell(-5.1, 1.12, .85, 2.0, 9), ell(-3.5, 1.16, .88, 2.02, 9)], M.black); loft([ell(-5.0, .98, .1, 2.86, 8), ell(-4.75, .98, .4, 3.0, 9), ell(-3.55, 1.0, .42, 3.02, 9)], M.sand)
box((1.6, .04, .3), (0, -4.98, 3.05), M.glass, rot=(-.5, 0, 0)); [box((.06, .07, .44), (-.7 + i * .28, -5.03, 3.04), M.iron, rot=(-.5, 0, 0)) for i in range(6)]
box((1.3, .12, 1.0), (0, -6.95, 1.75), M.iron, bevel=.03); [box((.045, .12, .94), (-.54 + i * .12, -7.0, 1.75), M.chrome, rot=(0, 0, 0)) for i in range(10)]; skull((0, -7.2, 2.35), .85, M, horns=True)
for s in (-1, 1):
    plate([(-.7, -.7), (.75, -.72), (.72, .55), (.2, .68), (-.7, .6)], .02, (s * 1.18, -4.3, 2.0), M.blood if s < 0 else M.sand, rot=(PI / 2, 0, s * PI / 2), dent=.05); plate([(-.5, -.2), (.5, -.25), (.46, .2), (-.52, .24)], .02, (s * 1.21, -4.1, 1.55), M.rust, rot=(PI / 2, .08, s * PI / 2), dent=.04)
    box((.03, .8, .22), (s * 1.0, -4.3, 3.08), M.glass); [box((.06, .06, .4), (s * 1.02, -4.65 + i * .22, 3.06), M.iron) for i in range(4)]; [spike((s * 1.16, -5.0 + i * .35, 2.55), (s, -.2, .35), .5, M.steel, r=.045) for i in range(5)]
    plate([(-.8, -.35), (.8, -.35), (.8, .35), (-.8, .35)], .02, (s * 1.0, -6.0, 1.52), M.black, rot=(.35, s * .1, PI / 2), dent=.05); box((.5, 1.2, .07), (s * 1.25, -3.9, 1.05), M.steel, bevel=.01); cyl(.3, 1.3, (s * .95, -2.9, 1.1), M.rust, rot=FWD, bevel=.05, seg=3, n=28); [ring(.305, .02, (s * .95, y, 1.1), M.iron, rot=FWD, n=24, k=5) for y in (-3.35, -2.45)]
    for k, y in enumerate((-3.2, -2.95)): tube([(s * .8, -3.4, 1.4), (s * (1.0 + .1 * k), y, 1.8), (s * (1.0 + .1 * k), y, 4.1 + .35 * k)], .11, M.chrome if k else M.iron, res=5, n=16); cyl(.15, .9, (s * (1.0 + .1 * k), y, 2.9), M.iron, n=18); [ring(.155, .012, (s * (1.0 + .1 * k), y, 2.55 + i * .14), M.steel, n=16, k=5) for i in range(6)]; ring(.11, .025, (s * (1.0 + .1 * k), y, 4.1 + .35 * k), M.iron, n=16, k=6)
    light((s * .78, -6.98, 2.28), .17, M.iron, M.lamp); [light((s * (.2 + .32 * i), -4.9, 3.56), .13, M.iron, M.lamp) for i in range(3)]; bolts([(s * 1.2, -4.95 + i * .2, 1.38) for i in range(7)] + [(s * 1.2, -4.9 + i * .22, 2.5) for i in range(6)], M.steel, r=.03, h=.02, rot=SIDE)
    tube([(s * .6, -6.6, 1.5), (s * .8, -6.3, 1.25), (s * .95, -5.4, 1.2), (s * .9, -3.5, 1.3)], .06, M.chrome, res=5); skull((s * 1.24, -5.05, 1.75), .3, M)
    rod((s * .55, -6.2, .62), (s * 1.0, -6.2, .62), .09, M.iron); rod((s * .5, -3.05, .68), (s * 1.0, -3.05, .68), .1, M.iron)
box((.7, 1.0, .5), (0, -5.95, 2.5), M.steel, bevel=.05, seg=3); [box((.72, .03, .03), (0, -6.35 + i * .09, 2.77), M.steel) for i in range(9)]; box((.5, .6, .28), (0, -5.95, 2.88), M.blood, bevel=.06, seg=3, taper=(1, .7)); [cyl(.085, .05, (x, -6.25, 2.9), M.dark, rot=FWD) for x in (-.13, .13)]
chain((-1.0, -7.0, 2.1), (1.0, -7.0, 2.1), .35, M.steel, .09); cyl(.55, .16, (0, -2.5, 1.2), M.iron, n=32); mark((.55, -3.48, 3.15), .3, M, rot=(PI / 2, 0, PI))
plate([(-.7, -.1), (.7, -.1), (.62, .9), (.25, .75), (0, 1.0), (-.3, .78), (-.6, .95)], .01, (0, -3.35, 3.5), M.cloth, rot=(PI / 2 + .15, 0, 0), dent=.1); rod((-.8, -3.38, 4.5), (.8, -3.38, 4.5), .03, M.iron); [rod((s * .7, -3.4, 3.4), (s * .7, -3.38, 4.5), .03, M.iron) for s in (-1, 1)]
# ram
group('ram', (0, -7.0, 1.0))
for s in (-1, 1):
    plate([(0, -.6), (1.7, -.5), (1.8, .2), (1.5, .55), (0, .8)] if s > 0 else [(0, .8), (-1.5, .55), (-1.8, .2), (-1.7, -.5), (0, -.6)], .05, (0, -7.95, .95), M.rust, rot=(PI / 2 - .2, 0, s * .55), dent=.06); [rod((s * .5, -6.9, z), (s * .9, -7.45, z), .07, M.iron) for z in (.7, 1.25)]; box((1.9, .09, .12), (s * .78, -7.42, 1.66), M.iron, rot=(0, .06 * s, s * .55)); box((1.9, .09, .12), (s * .78, -7.5, .55), M.iron, rot=(0, 0, s * .55))
    for i in range(7): t = (i + .5) / 7; spike((s * t * 1.5, -8.0 + t * .95, .45), (s * .4, -1, 0), .55, M.steel, r=.07); (i % 2) and spike((s * t * 1.5, -7.9 + t * .95, 1.45), (s * .4, -1, .3), .4, M.steel, r=.055)
    piston((s * .4, -6.6, 1.35), (s * .75, -7.5, 1.3), .07, M.blood, M.chrome)
spike((0, -7.9, 1.0), (0, -1, 0), 1.0, M.steel, r=.16)
# trailer: y -2 .. 6.6
group('trailer', (0, -2.5, 1.2))
for s in (-1, 1): box((.16, 8.3, .26), (s * .48, 2.2, 1.12), M.iron, bevel=.02)
[box((1.5, .14, .16), (0, -1.6 + i * 1.3, 1.16), M.iron) for i in range(7)]; n = 36
loft([ell(-1.9, .55, .5, 2.35, 2, n=n), ell(-1.75, .95, .88, 2.35, 2, n=n), ell(-1.4, 1.13, 1.05, 2.35, 2, n=n), ell(6.0, 1.13, 1.05, 2.35, 2, n=n), ell(6.35, .95, .88, 2.35, 2, n=n), ell(6.5, .55, .5, 2.35, 2, n=n)], M.rust)
for i in range(7): y = -1.2 + i * 1.16; tube([(1.15 * math.cos(a) , y, 2.35 + 1.07 * math.sin(a)) for a in (j / 32 * math.tau for j in range(33))], .035, M.iron, n=6, caps=False)
box((.9, 7.0, .05), (0, 2.3, 3.45), M.steel, bevel=.008); [cyl(.26, .14, (0, y, 3.52), M.iron, n=24) for y in (2.3, 3.4)]; [ring(.18, .02, (0, y, 3.63), M.blood, n=18, k=6) for y in (2.3, 3.4)]
for s in (-1, 1):
    for i, (y, c) in enumerate(((-.9, M.black), (.6, M.sand), (2.1, M.blood), (3.6, M.rust), (5.1, M.black))): plate([(-.72, -.55), (.7, -.5), (.68, .5), (.1, .62), (-.66, .5)], .02, (s * 1.3, y + .2, 2.05), c, rot=(PI / 2, .05 * (i % 2 - .5), s * PI / 2), dent=.06); rod((s * 1.0, y, 1.5), (s * 1.3, y, 1.75), .035, M.iron); rod((s * 1.05, y + .2, 2.6), (s * 1.3, y + .2, 2.5), .035, M.iron)
    [spike((s * 1.3, -1.3 + i * .46, 2.62), (s, -.15, .5), .55, M.steel, r=.05) for i in range(17)]; tube([(s * .62, -1.3, 3.35), (s * .62, -1.3, 4.1), (s * .62, 5.9, 4.1), (s * .62, 5.9, 3.35)], .03, M.iron); [rod((s * .62, .2 + i * 1.45, 3.35), (s * .62, .2 + i * 1.45, 4.1), .025, M.iron) for i in range(4)]; rod((s * .62, -1.3, 3.75), (s * .62, 5.9, 3.75), .02, M.iron)
    chain((s * 1.34, -1.4, 2.7), (s * 1.34, 2.2, 2.7), .45, M.steel, .09); chain((s * 1.34, 2.2, 2.7), (s * 1.34, 5.9, 2.7), .45, M.steel, .09); [skull((s * 1.45, y, 1.72), .32, M) for y in (1.5, 4.4)]; [rod((s * .9 - s * .06 * k, 1.2, 1.3 + k * .28), (s * .9 - s * .06 * k, 1.7, 1.3 + k * .28), .02, M.steel) for k in range(5)]
    [rod((s * .4, y, .68), (s * 1.0, y, .68), .1, M.iron) for y in (3.7, 5.0)]; [light((s * .9, 6.42, 1.5), .11, M.iron, M.red, face=1)]; box((.06, .5, .5), (s * 1.18, 6.5, 1.0), M.rub, rot=(0, 0, PI / 2), bevel=.005)
tube([(-.3, 6.5, 2.0), (-.3, 6.8, 1.8), (-.3, 6.8, 1.2)], .08, M.blood, res=5); ring(.16, .02, (.3, 6.62, 2.3), M.blood, rot=FWD); skull((0, 6.55, 2.95), .55, M, tilt=0); mark((0, 6.15, 3.55), .34, M, rot=(PI / 2, 0, PI)); [rod((s * .55, 6.1, 3.4), (s * .8, 6.3, 5.3), .035, M.iron) for s in (-1, 1)]
plate([(-.85, 0), (.85, 0), (.8, -1.2), (.45, -1.0), (.1, -1.35), (-.35, -1.05), (-.75, -1.3)], .01, (0, 6.3, 5.25), M.cloth, rot=(PI / 2, 0, 0), dent=.12); rod((-.95, 6.3, 5.27), (.95, 6.3, 5.27), .03, M.iron)
# gun nests
def nest(nm, y, z, twin):
    group(nm, (0, y, z)); cyl(.62, .1, (0, y, z + .05), M.iron, n=32); ring(.62, .04, (0, y, z + .12), M.steel, n=32); rod((0, y, z), (0, y, z + .75), .1, M.iron)
    for i in range(7): a = -PI / 2 + (i - 3) * .5; plate([(-.17, 0), (.17, 0), (.15, .62), (.02, .72), (-.16, .6)], .018, (math.cos(a) * .6, y + math.sin(a) * .6, z + .1), (M.rust, M.sand, M.black)[i % 3], rot=(PI / 2 - .1, 0, a + PI / 2), dent=.03)
    for x in ((-.15, .15) if twin else (0,)): box((.17 if twin else .28, .8, .2 if twin else .3), (x, y + .1, z + .88), M.black, bevel=.02); rod((x, y - .3, z + .9), (x, y - 1.5, z + .9), .05 if twin else .085, M.steel); [ring(.06 if twin else .1, .014, (x, y - .5 - i * .12, z + .9), M.iron, rot=FWD, n=14, k=5) for i in range(5)]; cyl(.075 if twin else .13, .22, (x, y - 1.5, z + .9), M.iron, rot=FWD)
    box((.26, .36, .3), (.38, y + .15, z + .78), M.sand, bevel=.02); [cyl(.02, .1, (.34 - i * .045, y + .1, z + .98 - abs(i - 2) * .01), M.chrome, rot=FWD, n=8) for i in range(6)]; box((.4, .34, .08), (0, y + .5, z + .5), M.cloth, bevel=.03); skull((0, y - .28, z + 1.16), .22, M)
nest('turret_front', -.4, 3.5, True); nest('turret_rear', 4.9, 3.5, False)
i = 0
for y, q, w, sp in ((-6.2, .62, .42, 5), (-3.05, .68, .62, 0), (3.7, .68, .62, 0), (5.0, .68, .62, 0)):
    for s in (-1, 1): i += 1; wheel(f'wheel_{i}', (s * (1.12 if q > .65 else 1.08), y, q), q, w, M, (M.blood, M.sand, M.black, M.rust)[i % 4], blocks=16, spikes=sp, detail=0)
done('warrig')
