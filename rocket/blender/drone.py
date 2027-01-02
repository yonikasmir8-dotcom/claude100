"""Your salvage quadcopter: carbon frame, water-bottle tank, real boards and wiring, a claw on a winch arm."""
from vkit import *
reset(31); M = hardware(); pet = mat('pet', '#6fb4cf', worn=0, rust=0, dust=.15, rough=.12, grime=.2, bump=.05); Z = .46
group('body')
# stacked deck plates with standoffs, board between them
oct_ = lambda a, b, c: [(a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c), (-a + c, -b)]
plate(oct_(.17, .25, .07), .008, (0, 0, Z), M.dark); plate(oct_(.16, .235, .065), .007, (0, 0, Z + .085), M.dark); [cyl(.008, .085, (x, y, Z + .045), M.orange, n=8) for x in (-.12, .12) for y in (-.17, 0, .17)]
box((.19, .25, .006), (0, .01, Z + .03), M.green, bevel=.002)
for i in range(16): box((R.uniform(.012, .045), R.uniform(.012, .04), R.uniform(.008, .022)), (R.uniform(-.08, .08), R.uniform(-.1, .12), Z + .042), (M.dark, M.steel, M.dark, M.copper)[i % 4], bevel=.0015, seg=1)
[cyl(.008, .024, (-.08 + i * .022, -.11, Z + .045), M.steel, n=10, bevel=.002) for i in range(5)]; [box((.006, .006, .006), (.06 + i * .012, -.1, Z + .037), (M.lime, M.amber, M.cyan)[i], bevel=0) for i in range(3)]
# shell: white nose cowl, orange spine, strapped battery
group('shell_stock')
loft([ell(-.29, .035, .025, Z + .12, 3), ell(-.25, .085, .05, Z + .13, 3), ell(-.14, .125, .07, Z + .145, 3.5), ell(.02, .13, .075, Z + .15, 3.5), ell(.1, .115, .06, Z + .14, 3.5)], M.white, res=3); box((.05, .3, .02), (0, -.07, Z + .222), M.orange, bevel=.008, seg=3)
[box((.05, .006, .02), (s * .132, -.1 + i * .03, Z + .15), M.dark, rot=(0, 0, PI / 2), bevel=.002) for s in (-1, 1) for i in range(5)]
group('pack_stock'); box((.17, .17, .085), (0, .19, Z + .145), M.grey, bevel=.014, seg=3); [box((.18, .022, .095), (0, y, Z + .145), M.orange, bevel=.004) for y in (.15, .235)]; box((.06, .004, .03), (0, .277, Z + .15), M.cyan, bevel=0)
group('body')
# camera gimbal and lamps under the nose
for s in (-1, 1): box((.012, .07, .1), (s * .07, -.27, Z + .03), M.orange, bevel=.004); light((s * .115, -.26, Z + .1), .024, M.steel, M.lamp)
sphere(.058, (0, -.285, Z + .01), M.white, n=24); lathe([(0, .02), (.034, .02), (.038, 0), (.038, -.03), (.03, -.032)], (0, -.345, Z + .01), M.dark, rot=(PI / 2 + PI, 0, 0), n=24); cyl(.029, .008, (0, -.345, Z + .01), M.glass, rot=FWD, n=24); cyl(.009, .004, (0, -.351, Z + .01), M.cyan, rot=FWD, bevel=0)
# arms, motors, guards
P4 = [(-.5, -.42), (.5, -.42), (-.5, .42), (.5, .42)]
for i, (x, y) in enumerate(P4):
    s = 1 if x > 0 else -1; t = 1 if y > 0 else -1; a, b = Vector((s * .13, t * .15, Z + .045)), Vector((x, y, Z + .09)); rod(a, b, .019, M.dark, n=14); rod(a.lerp(b, .35), a.lerp(b, .5), .0225, M.orange, n=14); rod(Vector((s * .15, t * .2, Z + .005)), a.lerp(b, .6), .008, M.steel)
    for k, c in enumerate((M.copper, M.dark, M.orange)): tube([a + Vector((0, 0, .02)), a.lerp(b, .3) + Vector((0, .008 * (k - 1), .026)), a.lerp(b, .7) + Vector((0, .008 * (k - 1), .02)), b + Vector((-s * .03, 0, .01))], .0035, c, res=5, n=6)
    cyl(.042, .018, (x, y, Z + .078), M.steel); cyl(.04, .03, (x, y, Z + .105), M.copper, n=18); [box((.008, .014, .028), (x + math.cos(q) * .037, y + math.sin(q) * .037, Z + .105), M.dark, rot=(0, 0, q), bevel=.001, seg=1) for q in (j / 9 * math.tau for j in range(9))]; cyl(.045, .012, (x, y, Z + .126), M.orange if t < 0 else M.white)
    group('rotor_stock'); ring(.285, .009, (x, y, Z + .14), M.white, n=40); ring(.285, .006, (x, y, Z + .105), M.dark, n=40, k=6); [rod((x + math.cos(q) * .28, y + math.sin(q) * .28, Z + .105), (x + math.cos(q) * .28, y + math.sin(q) * .28, Z + .14), .005, M.dark, n=6) for q in (j / 6 * math.tau for j in range(6))]; [rod((x, y, Z + .068), (x + math.cos(q) * .283, y + math.sin(q) * .283, Z + .1), .005, M.steel, n=6) for q in (.5, 2.6, 4.7)]
    group('body'); box((.03, .012, .01), (x + s * .2, y + t * .2, Z + .15), M.red if s < 0 else M.lime, rot=(0, 0, s * t * .78), bevel=0)
# skids with springs
for s in (-1, 1):
    tube([(s * .24, -.27, .035), (s * .25, -.2, .012), (s * .25, .2, .012), (s * .24, .27, .035)], .011, M.orange, res=4); [(rod((s * .13, y, Z), (s * .245, y, .02), .009, M.dark), spring((s * .155, y, Z - .1), (s * .2, y, .2), .017, .0035, M.steel, 6)) for y in (-.14, .14)]
rod((.1, .1, Z + .09), (.13, .16, Z + .42), .0035, M.dark, n=6); sphere(.009, (.13, .16, Z + .42), M.orange, n=10); cyl(.03, .05, (-.09, .06, Z + .24), M.dark); cyl(.034, .018, (-.09, .06, Z + .27), M.steel)
for i, (x, y) in enumerate(P4):
    group(f'rotor_{i + 1}', (x, y, Z + .14)); cyl(.016, .03, (x, y, Z + .145), M.steel, n=14); sphere(.014, (x, y, Z + .162), M.orange, n=10)
    for k in range(3):
        q = k / 3 * math.tau + i; secs = []
        for j in range(7): t = j / 6; rr = .018 + t * .245; w = .024 * (1.25 - .6 * t) * (1 if j else .5); pit = .45 - .3 * t; ca, sa = math.cos(q), math.sin(q); secs.append([(x + ca * rr - sa * u * w * math.cos(pit), y + sa * rr + ca * u * w * math.cos(pit), Z + .15 + u * w * math.sin(pit) + v * .002) for u, v in ((-1, 0), (0, 1), (1, 0), (0, -1))])
        loft(secs, M.dark)
# winch arm, two joints
group('arm', (0, -.08, Z - .01)); cyl(.045, .03, (0, -.08, Z - .02), M.steel); [box((.01, .05, .09), (s * .03, -.08, Z - .06), M.orange, bevel=.003) for s in (-1, 1)]; cyl(.022, .075, (0, -.08, Z - .085), M.dark, rot=SIDE); [box((.011, .035, .13), (s * .018, -.11, Z - .145), M.white, rot=(-.45, 0, 0), bevel=.004) for s in (-1, 1)]; piston((0, -.055, Z - .07), (0, -.13, Z - .19), .008, M.dark, M.chrome); cyl(.02, .055, (0, -.14, Z - .205), M.dark, rot=SIDE); rod((0, -.14, Z - .205), (0, -.12, Z - .28), .014, M.orange); tube([(.02, -.07, Z - .03), (.045, -.13, Z - .12), (.03, -.15, Z - .2), (.01, -.13, Z - .27)], .004, M.dark, res=5, n=6)
group('claw', (0, -.12, Z - .285)); cyl(.03, .025, (0, -.12, Z - .295), M.steel); ring(.022, .004, (0, -.12, Z - .308), M.amber, n=20, k=6)
for k in range(3): q = k / 3 * math.tau + .5; d = Vector((math.cos(q), math.sin(q), 0)); c = Vector((0, -.12, Z - .3)); tube([c + d * .025, c + d * .065 - Vector((0, 0, .03)), c + d * .06 - Vector((0, 0, .075)), c + d * .018 - Vector((0, 0, .105))], lambda t: .0095 * (1.15 - .6 * t), M.orange, n=8, res=4); sphere(.011, c + d * .065 - Vector((0, 0, .03)), M.steel, n=10)
group('gun', (0, -.2, Z - .02)); g = (.1, -.2, Z - .035); box((.035, .13, .045), g, M.dark, bevel=.006); [rod((.1 + dx, -.24, Z - .035), (.1 + dx, -.4, Z - .035), .007, M.steel, n=10) for dx in (-.009, .009)]; cyl(.016, .035, (.1, -.4, Z - .035), M.dark, rot=FWD, n=14); [ring(.014, .003, (.1, -.28 - i * .022, Z - .035), M.copper, rot=FWD, n=14, k=5) for i in range(5)]; cyl(.009, .004, (.1, -.419, Z - .035), M.cyan, rot=FWD, bevel=0); tube([(.1, -.14, Z - .035), (.09, -.08, Z - .03), (.06, -.05, Z + .01)], .006, M.copper, res=5, n=6)
# cargo net frame under the tail, with the bottle
group('cargo', (0, .17, Z)); [rod((s * .1, y, Z), (s * .1, y, Z - .16), .006, M.steel, n=8) for s in (-1, 1) for y in (.08, .27)]; [tube([(-.1, y, Z - .16), (.1, y, Z - .16)], .006, M.steel, n=8) for y in (.08, .175, .27)]; [rod((x, .08, Z - .16), (x, .27, Z - .16), .005, M.steel, n=8) for x in (-.1, 0, .1)]
lathe([(0, -.13), (.05, -.128), (.06, -.11), (.055, -.04), (.06, .0), (.055, .04), (.058, .07), (.028, .115), (.018, .125), (.018, .145), (0, .147)], (0, .18, Z - .07), pet, rot=SIDE, n=28); cyl(.022, .02, (.145, .18, Z - .07), M.orange, rot=SIDE); [ring(.061, .006, (x, .18, Z - .07), M.dark, rot=SIDE, n=24, k=6) for x in (-.07, .03)]
done('drone')
