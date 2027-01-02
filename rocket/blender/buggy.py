"""The player's desert buggy: roll cage, scrap panels, exposed engine. Wheels, steering wheel and axles are separate parts."""
from vkit import *
reset(3)
orange = mat('orange', '#c9551c', worn=.62, rust=.35, dust=.55, paint=1); white = mat('white', '#cfc8b8', worn=.5, rust=.45, dust=.5, paint=2); frame = mat('frame', '#2b2e2e', worn=.75, rust=.5, dust=.35, rough=.45); steel = mat('steel', '#77746c', metal=.85, worn=.2, rust=.4, dust=.3, rough=.38)
dark = mat('dark', '#16181a', worn=.25, rust=.1, dust=.4, rough=.6); rub = mat('rubber', '#121110', worn=0, rust=0, dust=.75, rough=.9, grime=.2, bump=.5); cloth = mat('cloth', '#6b5236', worn=.05, rust=0, dust=.6, rough=.95, bump=.6); chrome = mat('chrome', '#b0aca4', metal=.95, worn=.1, rust=.3, dust=.15, rough=.2); red = mat('red', '#8c1f14', worn=.6, rust=.3, dust=.4, paint=3); copper = mat('copper', '#a5592f', metal=.9, worn=.1, rust=.1, dust=.15, rough=.3)
lamp = mat('lamp', '#fff0c8', glow=6.); tail = mat('tail', '#ff2410', glow=4.); gauge = mat('gauge', '#7ff0d0', glow=2.5)
group('body'); r = .03
# main cage
for s in (-1, 1):
    tube([(s * .5, -1.75, .52), (s * .62, -.75, .5), (s * .7, .5, .5), (s * .55, 1.45, .62)], r, frame, res=4)                       # lower rail
    group('cage_stock'); tube([(s * .36, -1.72, .78), (s * .52, -.8, .98), (s * .6, -.55, 1.02), (s * .52, -.05, 1.66), (s * .5, .55, 1.68), (s * .56, .9, 1.15), (s * .42, 1.5, .95)], r, frame, res=5)
    tube([(s * .6, -.55, 1.02), (s * .66, .55, .98), (s * .5, .56, 1.68)], r * .8, frame); tube([(s * .62, -.55, 1.0), (s * .64, -.5, .5)], r * .8, frame); tube([(s * .66, .55, .98), (s * .69, .5, .5)], r * .8, frame)
    tube([(s * .52, -.05, 1.66), (s * .66, .55, .98)], r * .6, frame); group('body'); tube([(s * .36, -1.72, .78), (s * .5, -1.75, .52)], r * .8, frame); tube([(s * .63, -.5, .52), (s * .66, .55, .96)], r * .6, frame)
for y, z, w in ((-1.73, .78, .36), (-1.76, .52, .5), (-.55, 1.02, .6), (-.05, 1.66, .52), (.55, 1.68, .5), (.55, .98, .66), (1.48, .94, .42), (1.45, .62, .55)): group('cage_stock' if z > .9 else 'body'); tube([(-w, y, z), (w, y, z)], r * .9, frame)
group('cage_stock'); tube([(-.5, .55, 1.68), (.52, -.05, 1.66)], r * .6, frame); tube([(.5, .55, 1.68), (-.52, -.05, 1.66)], r * .6, frame)
# floor and belly
group('body')
box((1.22, 2.2, .035), (0, -.1, .5), steel, bevel=.006); box((.5, 1.0, .03), (0, -1.28, .56), steel, rot=(-.1, 0, 0))
for i in range(7): box((1.1, .03, .05), (0, -1.0 + i * .33, .47), frame)
# beaten panels, each a different donor car
plate([(-.34, -.48), (.34, -.48), (.46, .5), (-.46, .5)], .006, (0, -1.24, .96), orange, rot=(.19, 0, 0), dent=.02)
for s in (-1, 1):
    plate([(-.5, -.2), (.55, -.22), (.52, .22), (-.42, .2)], .006, (s * .665, 0, .76), orange if s < 0 else white, rot=(math.pi / 2, 0, s * math.pi / 2 + (.05 * s)), dent=.03)
    plate([(-.45, -.13), (.45, -.17), (.4, .16), (-.45, .14)], .005, (s * .5, -1.2, .7), white if s < 0 else orange, rot=(math.pi / 2, 0, s * (math.pi / 2 + .13)), dent=.022)
    bolts([(s * .69, -.42 + i * .22, .6) for i in range(5)] + [(s * .69, -.35 + i * .2, .93) for i in range(4)], steel, rot=(0, math.pi / 2, 0))
group('cage_stock'); plate([(-.42, -.3), (.45, -.28), (.43, .3), (-.4, .32)], .006, (0, .25, 1.7), white, dent=.025); bolts([(x, y, 1.716) for x in (-.36, .36) for y in (.02, .25, .48)], steel)
group('body')
# mudguards cut from a barrel
for s in (-1, 1):
    for y, w in ((-1.28, .3), (1.05, .38)):
        bm = bmesh.new(); n = 12; rows = []
        for i in range(n + 1):
            a = math.radians(35 + 115 * i / n); rr = .53 if y < 0 else .6; rows.append([bm.verts.new((x, -math.cos(a) * rr, math.sin(a) * rr)) for x in (-w / 2, -w / 2 + .03, w / 2 - .03, w / 2)])
            for v, dz in zip(rows[-1], (-.025, 0, 0, -.025)): v.co.z += dz
        for a, b in zip(rows, rows[1:]): [bm.faces.new((a[j], a[j + 1], b[j + 1], b[j])) for j in range(3)]
        o = add(bm, orange if (s > 0) == (y > 0) else frame, (s * (.86 if y < 0 else .92), y, .44 if y < 0 else .5)); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .007; tube([(s * .55, y, .86), (s * .86, y, .98 if y < 0 else 1.1)], .014, frame)
# seats, harness, dash
for s in (-1, 1):
    x = s * .29; box((.42, .44, .13), (x, .12, .62), cloth, bevel=.045, seg=3); box((.42, .13, .66), (x, .4, .95), cloth, rot=(-.2, 0, 0), bevel=.045, seg=3); box((.26, .1, .17), (x, .5, 1.34), cloth, rot=(-.15, 0, 0), bevel=.04, seg=3)
    for q in (-.1, .1): box((.045, .012, .5), (x + q, .325, 1.0), red, rot=(-.2, 0, 0), bevel=.003)
    for q in range(3): box((.38, .016, .016), (x, .325 + .01 * q, .78 + q * .16), dark, rot=(-.2, 0, 0), bevel=.005)
box((1.05, .16, .2), (0, -.52, .96), dark, bevel=.03, seg=3); [cyl(.045, .02, (-.42 + i * .12, -.435, .99), steel, rot=(math.pi / 2, 0, 0)) for i in range(3)]; [cyl(.037, .004, (-.42 + i * .12, -.423, .99), gauge, rot=(math.pi / 2, 0, 0), bevel=0) for i in range(3)]
box((.2, .03, .12), (.22, -.43, 1.0), steel, bevel=.008); box((.17, .006, .09), (.22, -.413, 1.0), gauge, bevel=0); tube([(.02, -.1, .52), (.03, -.13, .8)], .01, chrome); sphere(.026, (.03, -.13, .82), red)
# engine: V8, blower, headers
group('engine_stock')
box((.4, .56, .32), (0, 1.02, .8), steel, bevel=.025)
for s in (-1, 1):
    box((.15, .54, .2), (s * .21, 1.02, .98), steel, rot=(0, s * .72, 0), bevel=.018); box((.12, .5, .07), (s * .29, 1.02, 1.06), red, rot=(0, s * .72, 0), bevel=.02)
    for i in range(4):
        y = .82 + i * .135; tube([(s * .27, y, .9), (s * .4, y + .02, .86), (s * .46, y + .1, .98), (s * .5, 1.42, 1.05 + i * .02)], .021, copper, res=5, n=8); cyl(.017, .05, (s * .335, y, 1.03), dark, rot=(0, s * .8, 0), n=10)
    group('exhaust_stock'); tube([(s * .5, 1.38, 1.07), (s * .53, 1.6, 1.12), (s * .55, 1.72, 1.45), (s * .55, 1.78, 1.72)], .046, chrome, res=6, n=14); cyl(.05, .28, (s * .55, 1.735, 1.5), steel, rot=(-.13, 0, 0), n=14); group('engine_stock')
box((.23, .4, .17), (0, 1.0, 1.2), steel, bevel=.03, seg=3); [box((.25, .012, .012), (0, .84 + i * .035, 1.29), steel, bevel=.003) for i in range(10)]; box((.2, .26, .15), (0, 1.0, 1.36), orange, bevel=.035, seg=3, taper=(.86, .8)); [cyl(.04, .05, (x, .865, 1.37), dark, rot=(math.pi / 2, 0, 0)) for x in (-.05, .05)]
for (x, z), q in (((0, .78), .1), ((0, 1.17), .075), ((.15, .95), .05)): cyl(q, .05, (x, .72, z), steel, rot=(math.pi / 2, 0, 0), n=28); cyl(q * .8, .056, (x, .72, z), dark, rot=(math.pi / 2, 0, 0), n=28)
tube([(-.1, .7, .78), (-.078, .7, 1.17)], .014, rub); tube([(.1, .7, .78), (.2, .7, .94), (.078, .7, 1.17)], .014, rub)
box((.62, .07, .42), (0, .64, .84), dark, bevel=.012); [box((.56, .078, .006), (0, .64, .67 + i * .03), steel, bevel=0) for i in range(12)]
tube([(.2, .66, 1.02), (.3, .8, 1.14), (.12, .9, 1.1)], .022, rub, res=6); tube([(-.25, .66, .68), (-.34, .8, .66), (-.2, .95, .75)], .022, rub, res=6)
group('body')
# cables, jerrycans, toolbox, bedroll, spare wheel, antenna
for i in range(5): tube([(-.3 + i * .05, -.45, .9), (-.5, -.2 + i * .04, .56 + i * .006), (-.48, .45, .56), (-.2 + i * .06, .72, .72 + i * .05)], .007, [dark, red, copper, dark, white][i], res=8, n=6)
def can(x, y, z, m, a=0):
    box((.16, .34, .42), (x, y, z), m, rot=(0, 0, a), bevel=.035, seg=3); [box((.17, .24, .012), (x, y, z), frame, rot=(k, 0, a), bevel=.004) for k in (.9, -.9)]; tube([(x, y - .11, z + .2), (x, y - .1, z + .26), (x, y + .08, z + .26), (x, y + .09, z + .2)], .012, m); cyl(.03, .04, (x, y - .13, z + .22), frame)
group('rack_stock'); can(-.79, .08, 1.0, red); can(-.79, .46, 1.0, white); box((.03, .8, .03), (-.69, .27, .98), frame); box((.03, .8, .03), (-.69, .27, 1.12), frame)
cyl(.13, .95, (0, .28, 1.86), cloth, rot=(0, math.pi / 2, 0), bevel=.03, seg=3); [cyl(.136, .035, (x, .28, 1.86), dark, rot=(0, math.pi / 2, 0)) for x in (-.3, .3)]
box((.42, .26, .2), (.02, .0, 1.79), steel, bevel=.012); box((.44, .28, .03), (.02, 0, 1.9), red, bevel=.008); group('body'); tube([(.44, .53, 1.68), (.45, .56, 2.3), (.47, .6, 3.0)], .006, dark, n=6)
# lights and bull bar
group('bumper_stock')
for s in (-1, 1): tube([(s * .42, -1.76, .5), (s * .4, -1.95, .62), (s * .34, -1.93, .92), (s * .3, -1.74, .8)], .026, frame, res=5)
tube([(-.4, -1.95, .64), (.4, -1.95, .64)], .026, frame); tube([(-.345, -1.935, .9), (.345, -1.935, .9)], .022, frame); cyl(.06, .3, (0, -1.9, .56), steel, rot=(0, math.pi / 2, 0)); [cyl(.085, .02, (x, -1.9, .56), steel, rot=(0, math.pi / 2, 0)) for x in (-.16, .16)]
group('lights_stock')
def light(x, y, z, q, m=lamp): lathe([(0, .09), (q * .6, .085), (q * .95, .03), (q, 0), (q, -.015), (q * .9, -.015)], (x, y, z), steel, rot=(-math.pi / 2, 0, 0), n=24); cyl(q * .88, .008, (x, y - .008, z), m, rot=(math.pi / 2, 0, 0), bevel=0, n=24)
for s in (-1, 1): light(s * .2, -1.96, .76, .095)
for i in range(4): light(-.33 + i * .22, -.1, 1.76, .07)
group('body')
for s in (-1, 1): cyl(.035, .03, (s * .36, 1.53, .95), tail, rot=(math.pi / 2, 0, 0))
# steering wheel
group('steer', (-.29, -.3, 1.03)); S = (-.29, -.3, 1.03); tl = (1.05, 0, 0)
bm = bmesh.new(); n = 28; rg = [[bm.verts.new(((.16 + .014 * math.cos(b)) * math.cos(a), (.16 + .014 * math.cos(b)) * math.sin(a), .014 * math.sin(b))) for b in (j / 8 * math.tau for j in range(8))] for a in (i / n * math.tau for i in range(n))]
for i in range(n): [bm.faces.new((rg[i][j], rg[(i + 1) % n][j], rg[(i + 1) % n][(j + 1) % 8], rg[i][(j + 1) % 8])) for j in range(8)]
add(bm, dark, S, tl); cyl(.035, .03, S, red, rot=tl); [box((.15, .024, .006), (Vector(S) + Euler(tl).to_matrix() @ Vector((math.cos(a) * .08, math.sin(a) * .08, 0)))[:], steel, rot=(1.05, 0, 0) if k == 0 else Euler(tl).to_matrix().to_4x4().__matmul__(Matrix.Rotation(a, 4, 'Z')).to_euler()[:], bevel=.002) for k, a in enumerate((0, 2.1, 4.2))]
# suspension: hinged arms with coil springs
def axle(nm, x, y, z, q):
    s = 1 if x > 0 else -1; group(nm, (s * .5, y, z + .08)); tube([(s * .48, y - .2, z + .06), (x - s * .1, y, z - .02), (s * .48, y + .2, z + .06)], .02, orange); tube([(s * .48, y - .14, z + .2), (x - s * .1, y, z + .1), (s * .48, y + .14, z + .2)], .016, steel); cyl(.05, .2, (x - s * .12, y, z + .03), steel); cyl(.06, .08, (x - s * .07, y, z), steel, rot=(0, math.pi / 2, 0))
    a, b = Vector((x - s * .18, y + .05, z + .02)), Vector((s * .56, y + .05, z + .5)); tube([a, b], .02, chrome); d = (b - a); u = d.normalized(); p = u.orthogonal(); w = u.cross(p); tube([a + d * (.18 + .7 * i / 64) + (p * math.cos(i / 64 * 9 * math.tau) + w * math.sin(i / 64 * 9 * math.tau)) * .05 for i in range(65)], .0085, red, n=6)
def wheel(nm, x, y, z, q, w):
    s = 1 if x > 0 else -1; group(nm, (x, y, z)); ro = (0, math.pi / 2, 0); h = w / 2; lathe([(q * .58, -h * .8), (q * .7, -h), (q * .88, -h * .98), (q * .965, -h * .72), (q * .985, 0), (q * .965, h * .72), (q * .88, h * .98), (q * .7, h), (q * .58, h * .8), (q * .58, -h * .8)], (x, y, z), rub, rot=ro, n=40)
    for i in range(22): # chunky tread
        a = i / 22 * math.tau
        for k in (-1, 1): aa = a + (k > 0) * math.tau / 44; box((w * .5, q * .125, q * .07), (x + k * w * .23, y + math.cos(aa) * q * .985, z + math.sin(aa) * q * .985), rub, rot=(aa - math.pi / 2, 0, k * .28), bevel=.006, seg=1)
    lathe([(q * .6, -h * .82), (q * .56, -h * .7), (q * .5, -h * .2), (q * .5, h * .3), (q * .56, h * .7), (q * .6, h * .82)], (x, y, z), steel, rot=ro, n=32); lathe([(0, .02), (q * .16, .02), (q * .2, 0), (q * .44, -.03), (q * .51, .0), (q * .51, -.02), (0, -.06)], (x + s * h * .35, y, z), white if y < 0 else orange, rot=(0, s * math.pi / 2, 0), n=32)
    bolts([(x + s * (h * .35 + .012), y + math.cos(i / 5 * math.tau) * q * .27, z + math.sin(i / 5 * math.tau) * q * .27) for i in range(5)], steel, r=.016, h=.03, rot=ro); cyl(q * .1, .05, (x + s * (h * .35 + .03), y, z), steel, rot=ro); [cyl(q * .065, .012, (x + s * (h * .35 - .006), y + math.cos((i + .5) / 5 * math.tau) * q * .35, z + math.sin((i + .5) / 5 * math.tau) * q * .35), dark, rot=ro, n=14) for i in range(5)]
for nm, x, y, z, q, w in (('fl', -.86, -1.28, .42, .42, .26), ('fr', .86, -1.28, .42, .42, .26), ('rl', -.92, 1.05, .48, .48, .36), ('rr', .92, 1.05, .48, .48, .36)): axle('axle_' + nm, x, y, z, q); wheel('wheel_' + nm, x, y, z, q, w)
finish('buggy', int(sys.argv[1]) if len(sys.argv) > 1 else 2048, 8)
