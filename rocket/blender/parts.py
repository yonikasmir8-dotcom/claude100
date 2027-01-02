"""Every rocket part the shop sells, one group per part id in sim.js, centred on the origin, l tall and r in radius.
Parts are modelled at a common size so small ones get as much texture as big ones; the true size is put back on the node.
Glass (bottle, jar, domes, crystal) is added by the game. Run: python parts.py [texture size] [only,these,ids]"""
import kit, re, math, sys, os
from kit import *
SIZE = int(sys.argv[1]) if len(sys.argv) > 1 else 3072; ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 else None
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sim.js')).read()
SPEC = {m[0]: (m[1], float(m[2]), float(m[3])) for m in re.findall(r"\{ id: '(\w+)'.*?kind: '(\w+)'.*?r: ([\d.]+), l: ([\d.]+)", src)}
reset(11); PM = Matrix.Identity(4); SCALES = {}; n_ = [0]; plain_add = kit.add
def add(bm, m, *a, **k): o = plain_add(bm, m, *a, **k); o.matrix_world = PM @ o.matrix_world; return o
kit.add = add
M = lambda n, c, **k: mat(n, c, **{**dict(worn=.45, rust=.25, dust=.35), **k})
white = M('white', '#b8b1a1', paint=1, worn=.55, rust=.38, dust=.5); cream = M('cream', '#c9b893', rust=.45); orange = M('orange', '#c9551c', worn=.55, paint=2); red = M('red', '#a3261a', worn=.5); teal = M('teal', '#2f7d76', worn=.5); navy = M('navy', '#274a66', paint=3); yellow = M('yellow', '#d39a22', worn=.5); olive = M('olive', '#5e6038', worn=.5)
steel = M('steel', '#8a8880', metal=.9, worn=.15, rust=.3, rough=.36); bright = M('bright', '#c4c6c4', metal=.95, worn=.1, rust=.06, dust=.18, rough=.24); dark = M('dark', '#1c1e20', worn=.3, rust=.1, rough=.55); gun = M('gun', '#3c4043', metal=.8, worn=.35, rust=.2, rough=.42); soot = M('soot', '#241d1a', metal=.4, worn=.1, rust=.4, rough=.85); copper = M('copper', '#a8603a', metal=.92, worn=.1, rust=.08, dust=.15, rough=.28); brass = M('brass', '#b58a3c', metal=.92, worn=.1, rust=.06, dust=.15, rough=.28); gold = M('gold', '#c98f2c', metal=.95, worn=.05, rust=0, dust=.15, rough=.22, bump=1.2, scale=2.5)
card = M('card', '#a97c4a', worn=.15, rust=0, rough=.95, under='#8a6238', wear='#c9a878', bump=.5); cork = M('cork', '#9a6a3c', worn=.1, rust=0, rough=.98, bump=1.1, scale=2, under='#7a5230', wear='#b98a5a'); foam = M('foam', '#dd6a2a', worn=.25, rust=0, rough=.98, bump=1.2, scale=2.5, under='#e8a06a', wear='#f0b488'); tape = M('tape', '#a8a9a4', worn=.2, rust=0, rough=.5, metal=.3); rubber = M('rubber', '#161514', worn=.05, rust=0, rough=.9); bag = M('bag', '#1b1e1f', worn=.05, rust=0, rough=.32, bump=.9, scale=1.6); nylon = M('nylon', '#c9551c', worn=.05, rust=0, rough=.85, bump=.7); canvas = M('canvas', '#77704a', worn=.1, rust=0, rough=.95, bump=.9); sail = M('sail', '#b5b0a0', worn=.05, rust=0, rough=.85, bump=.7); strap = M('strap', '#3a2c1e', worn=.1, rust=0, rough=.9); ablat = M('ablat', '#3a2a20', worn=.2, rust=.1, rough=.97, bump=1.4, scale=3, under='#1c1410', wear='#5a4232'); choc = M('choc', '#4a2413', worn=.15, rust=0, rough=.35); mintm = M('mintm', '#b9ccbf', worn=.1, rust=0, rough=.7); bone = M('bone', '#bdb8ab', rust=.2, worn=.45); panel = M('panel', '#1f3f86', metal=.3, worn=.1, rust=0, rough=.25); ink = M('ink', '#20262a', worn=.35, rust=0)
G = lambda n, c, s: mat('g_' + n, c, glow=s)
gcyan, gblue, gpink, gvio, gamber, ggreen, gwhite, gred, gwarm = G('cyan', '#7ff0ff', 5), G('blue', '#5f8dff', 6), G('pink', '#ff5fd0', 5), G('vio', '#8a5cff', 4), G('amber', '#ff9a3a', 5), G('green', '#4fffc0', 5), G('white', '#fff4e0', 5), G('red', '#ff3a1c', 6), G('warm', '#ffc878', 3.5)
tau = math.tau; X, Y = (0, math.pi / 2, 0), (math.pi / 2, 0, 0); pol = lambda r, a, z=0: (math.cos(a) * r, math.sin(a) * r, z)
def part(fn):
    id = fn.__name__.rstrip('_'); 
    if id not in SPEC or (ONLY and id not in ONLY): return
    global PM; kind, r, l = SPEC[id]; i = n_[0]; n_[0] += 1; k = 1.5 / max(r, l * .5) * (1.25 if kind in ('pod', 'engine') else 1); o = Vector((i % 8 * 9, i // 8 * 9, 0)); group(id, o); SCALES[id] = 1 / k; PM = Matrix.Translation(o) @ Matrix.Scale(k, 4); fn(r, l)
def V(r, h, z, m, x=0, y=0, **k): return cyl(r, h, (x, y, z), m, **{**dict(bevel=min(r, h) * .08, n=40), **k})
def L(pts, m, r=1, l=1, n=48, loc=(0, 0, 0), **k): return lathe([(a * r, b * l) for a, b in pts], loc, m, n=n, **k)
def torus(r, t, z, m, n=48, q=10, loc=(0, 0), **k): return lathe([(r + math.cos(a) * t, z + math.sin(a) * t) for a in [i / q * tau for i in range(q + 1)]], (loc[0], loc[1], 0), m, n=n, **k)
def ringof(n, f, off=0): [f(i / n * tau + off, i) for i in range(n)]
def studs(r, z, n, m, s=.014, off=0): ringof(n, lambda a, i: cyl(s, s * .9, pol(r, a, z), m, rot=(0, math.pi / 2, a), n=6, bevel=0), off)
def curve(pts, res=8): # smooth profile
    q = smoothpath([(a, b, 0) for a, b in pts], res); return [(max(0, p.x), p.y) for p in q]
def shell_plate(r, a, w, z, h, t, m, cuts=6, rough=0.): # curved patch on a hull
    bm = bmesh.new(); rows = []
    for j in range(5):
        rows.append([bm.verts.new(pol(r, a + (i / cuts - .5) * w / r, z + (j / 4 - .5) * h)) for i in range(cuts + 1)])
    for p, q in zip(rows, rows[1:]): [bm.faces.new((p[i], p[i + 1], q[i + 1], q[i])) for i in range(cuts)]
    g_ = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    for v in g_['geom']:
        if isinstance(v, bmesh.types.BMVert): d = Vector((v.co.x, v.co.y, 0)).normalized(); v.co += d * t
    return add(bm, m)
def text(s, r, z, size, m, a=-math.pi / 2, t=.006): # letters wrapped round a hull, reading at the front
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = t; c.resolution_u = 2; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > size * .3], cuts=2)
    for v in bm.verts: q = a + v.co.x / r; d = r + v.co.z + t * .6; v.co = Vector((math.cos(q) * d, math.sin(q) * d, z + v.co.y))
    return add(bm, m, smooth=False)
def seams(prof, r, l, n=6, m=None, off=.3): # raised joint strips running down a shaped hull, with rivets beside them
    def one(a, i):
        pts = [pol(q * r * 1.004, a, z * l) for q, z in prof]; tube(pts, r * .011, m or gun, n=5)
        for k in range(len(pts) - 1):
            for t in (.25, .75): p = Vector(pts[k]).lerp(Vector(pts[k + 1]), t); d = Vector((p.x, p.y, 0)); [cyl(r * .013, r * .012, pol(d.length, a + s * .05, p.z), steel, rot=(0, math.pi / 2, a), n=6, bevel=0) for s in (-1, 1)]
    ringof(n, one, off)
# ---- families
def bell(r, l, skin, trim, pipes=7, throat=soot, hoops=(.0, -.14, -.28, -.4)):
    prof = curve([(.27, .2), (.25, .12), (.42, -.02), (.66, -.18), (.84, -.34), (.95, -.5)]); L([(a + .02, b) for a, b in prof] + [(.95, -.5)] + [(a - .012, b) for a, b in prof[::-1]], skin, r, l, n=56); L([(a - .02, b) for a, b in prof[::-1]] + [(0, .2)], throat, r, l, n=40)
    for z in hoops: q = next(a for a, b in prof if b <= z); torus(r * (q + .035), r * .022, z * l, trim, n=48, q=8)
    torus(r * .965, r * .03, -.495 * l, trim, q=8); V(r * .72, l * .07, .465 * l, gun); studs(r * .72, .465 * l, 16, bright, r * .03); V(r * .36, l * .2, .33 * l, trim, r2=r * .3); torus(r * .34, r * .05, .24 * l, trim, q=8)
    def pipe(a, i): tube([pol(r * .6, a, .44 * l), pol(r * .68, a + .1, .3 * l), pol(r * .5, a + .35, .16 * l), pol(r * .42, a + .5, .06 * l)], r * .038, copper if i % 2 else steel, res=5, n=8)
    ringof(pipes, pipe)
    for s in (0, math.pi): x, y, _ = pol(r * .52, s + .3); V(r * .15, l * .2, .3 * l, steel, x, y, n=24); V(r * .17, l * .035, .22 * l, trim, x, y, n=24); tube([(x, y, .2 * l), (x * .8, y * .8, .14 * l), (x * .45, y * .45, .2 * l)], r * .05, bright, res=5, n=10)
    for s in (1.2, 1.2 + math.pi): tube([pol(r * .66, s, .42 * l), pol(r * .9, s, .1 * l), pol(r * .84, s, -.16 * l)], r * .022, bright, n=8); V(r * .05, l * .16, .18 * l, trim, *pol(r * .84, s)[:2], n=12)
def tank(r, l, skin, band, seams=3, label='', lab=ink, patches=(), pipe=steel, size=.3):
    L([(.3, .5), (.7, .5), (.92, .484), (1, .452), (1, -.452), (.92, -.484), (.7, -.5), (.3, -.5), (.3, -.47), (.3, .47)], skin, r, l, n=64)
    for z in (.44, -.44): torus(r * 1.0, r * .035, z * l, band); studs(r * 1.03, z * l, 20, steel, r * .022)
    for i in range(1, seams + 1): z = (-.44 + .88 * i / (seams + 1)) * l; torus(r, r * .012, z, band, q=6); studs(r * 1.005, z + r * .05, 28, steel, r * .011)
    for a in (.6, .6 + math.pi): tube([pol(r * .8, a, .49 * l), pol(r * 1.06, a, .46 * l), pol(r * 1.06, a, -.46 * l), pol(r * .8, a, -.49 * l)], r * .042, pipe, res=3, n=10); [box((r * .06, r * .2, r * .07), pol(r * 1.05, a, z * l), band, rot=(0, 0, a), bevel=r * .012) for z in (-.3, -.05, .2, .4)]
    for a, w, z, h, m in patches: shell_plate(r * 1.002, a, w * r, z * l, h * l, r * .014, m); [studs(r * 1.02, (z + s * h * .42) * l, 1, steel, r * .016, a + q * w * .42) for s in (-1, 1) for q in (-1, 1)]
    box((r * .05, r * .34, r * .42), pol(r * 1.0, -.5, .18 * l), band, rot=(0, 0, -.5), bevel=r * .03); cyl(r * .05, r * .05, pol(r * 1.04, -.5, .18 * l + r * .12), red, rot=(0, math.pi / 2, -.5), n=12)
    if label: text(label, r * 1.0, -.1 * l, r * size, lab)
def nosecone(r, l, skin, tip, fat=1.): L([(a, b) for a, b in curve([(1, -.5), (.99, -.3), (.9, -.06), (.68, .2), (.38, .39), (.14, .48), (0, .5)])] , skin, r, l, n=56); L([(0, -.5), (1, -.5)], dark, r, l); sphere(r * .1, (0, 0, .485 * l), tip, n=16); skin in (foam,) or seams(curve([(.99, -.3), (.9, -.06), (.68, .2), (.38, .39)], 3), r, l, 5)
def packed(r, l, cloth, tie, lumps=.05):
    o = L(curve([(0, .47), (.5, .5), (.88, .42), (1, .12), (1, -.14), (.9, -.42), (.5, -.5), (0, -.48)], 5), cloth, r, l, n=56); dirt_rough(o, r * lumps, 5 / r)
    for i in range(3): a = i / 3 * math.pi; tube([pol(r * 1.03, a, -.1 * l), pol(r * .97, a, .38 * l), pol(r * .4, a, .53 * l), pol(-r * .4, a, .53 * l), pol(-r * .97, a, .38 * l), pol(-r * 1.03, a, -.1 * l), pol(-r * .95, a, -.42 * l)], r * .035, tie, res=3, n=6)
    torus(r * 1.0, r * .04, 0, tie, q=6); torus(r * .2, r * .035, .56 * l, bright, n=20, q=8); [box((r * .05, r * .16, r * .14), pol(r * 1.03, i / 3 * math.pi + .05, 0), bright, rot=(0, 0, i / 3 * math.pi + .05), bevel=r * .012) for i in range(6)]
def dish(r, l, skin, rim): L(curve([(0, .5), (.75, .5), (.96, .34), (1, .08), (.9, -.2), (.55, -.42), (0, -.5)], 5), skin, r, l, n=64); torus(r * .985, r * .03, .2 * l, rim); ringof(12, lambda a, i: box((r * .07, r * .12, l * .3), pol(r * .99, a, .2 * l), steel, rot=(0, 0, a), bevel=r * .012))
def frame_bay(r, l, n, post): [V(r, l * .07, s * .46 * l, gun) for s in (-1, 1)]; [torus(r, r * .03, s * .46 * l, post) for s in (-1, 1)]; ringof(n, lambda a, i: tube([pol(r * .93, a, -.45 * l), pol(r * .93, a, .45 * l)], r * .04, post, n=8), .5); ringof(n, lambda a, i: tube([pol(r * .93, a, -.45 * l), pol(r * .93, a + tau / n, .45 * l)], r * .015, steel, n=6), .5)
# ---- the parts
@part
def cap(r, l): L([(0, .5), (.82, .5), (.93, .44), (.96, .3), (.98, -.34), (1, -.38), (1, -.5), (.88, -.5), (.88, .36), (0, .36)], red, r, l, n=60); ringof(44, lambda a, i: box((r * .05, r * .05, l * .62), pol(r * .965, a, .02 * l), red, rot=(0, 0, a), bevel=r * .012, seg=1)); torus(r * .55, r * .02, .5 * l, red, q=6)
@part
def nozzle(r, l): L([(.55, .5), (.9, .5), (.95, .44), (.97, .1), (.9, .04), (.7, .02), (.44, -.1), (.42, -.2), (.56, -.36), (.78, -.5), (.7, -.5), (.5, -.34), (.34, -.2), (.34, .44)], yellow, r, l, n=48); ringof(18, lambda a, i: box((r * .07, r * .09, l * .3), pol(r * .96, a, .27 * l), yellow, rot=(0, 0, a), bevel=r * .015, seg=1)); torus(r * .5, r * .07, -.08 * l, steel, q=8); cyl(r * .05, r * .3, pol(r * .55, .5, -.08 * l), steel, rot=(0, math.pi / 2, .5), n=12); torus(r * .78, r * .035, -.5 * l, copper, q=8)
def fin_at(r, h, m, edge, a, metal):
    w = r * .95 + .2; o = [(0, h * .45), (w * .35, h * .28), (w * .75, h * .02), (w, -h * .2), (w, -h * .52), (w * .5, -h * .42), (0, -h * .38)]; t = .045 if metal else .03; q = plate(o, t, pol(r * .96, a) , m, rot=(math.pi / 2, 0, a), dent=0, bevel=.008); q.matrix_world = PM @ Matrix.Translation(pol(r * .96, a)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, t / 2, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    P_ = lambda x, z, y=0: tuple(Matrix.Rotation(a, 3, 'Z') @ Vector((r * .96 + x, y, z))); tube([P_(0, h * .46), P_(w * .36, h * .29), P_(w * .76, h * .03), P_(w, -h * .2)], .022, edge, n=8)
    box((.05, .12, h * .8), P_(-.01, .03 * h), edge, rot=(0, 0, a), bevel=.012)
    for z in (-.25, .05, .3): [cyl(.018, .012, P_(.06 + .1 * j, z * h - .04 * j, s * (t / 2 + .004)), steel if metal else tape, rot=(math.pi / 2, 0, a), n=8) for j in range(3 if metal else 1) for s in (-1, 1)]
@part
def cardfins(r, l): [fin_at(r, 1.6, card, tape, i * tau / 4, False) for i in range(4)]
@part
def steelfins(r, l): [fin_at(.5, 1.6, red, gun, i * tau / 4, True) for i in range(4)]
@part
def binbag(r, l): packed(r, l, bag, tape, .09); V(r * .16, l * .25, .52 * l, bag, r2=r * .24, n=14)
@part
def nylon_(r, l): packed(r, l, nylon, sail)
@part
def canvas_(r, l): packed(r, l, canvas, strap)
@part
def ring(r, l): packed(r, l, sail, red, .03); ringof(3, lambda a, i: V(r * .16, l * .1, .5 * l, gun, *pol(r * .6, a)[:2], n=20), .5)
@part
def mint(r, l): L([(0, .5), (.9, .5), (1, .44), (.98, .1), (.88, -.04), (.6, -.06), (.3, -.06)], choc, r, l); torus(r * .99, r * .05, .42 * l, mintm); [cyl(r * .62, l * .1, (r * .03 * (-1) ** i, 0, (-.1 - i * .105) * l), mintm, rot=(0, .05 * (-1) ** i, 0), bevel=l * .03, seg=3, n=36) for i in range(4)]; torus(r * .7, r * .06, -.06 * l, teal)
@part
def kit_(r, l): V(r * .95, l * .12, -.44 * l, gun); V(r * .86, l * .14, .43 * l, brass); ringof(24, lambda a, i: box((r * .04, r * .06, l * .12), pol(r * .87, a, .43 * l), brass, rot=(0, 0, a), bevel=0)); box((r * .8, r * .05, l * .6), (0, 0, -.04 * l), teal, bevel=.004); [box((r * .16, r * .07, l * .1), (x * r, -r * .05, z * l), dark, bevel=.002) for x, z in ((-.2, .1), (.15, -.05), (-.15, -.18), (.22, .15))]; cyl(r * .035, l * .6, (r * .45, -r * .1, -.05 * l), bright, n=12); cyl(r * .05, l * .32, (r * .45, -r * .12, -.16 * l), gred, n=12); [sphere(r * .03, (r * (-.3 + .12 * i), -r * .06, .2 * l), ggreen, n=8) for i in range(3)]
@part
def foam_(r, l): nosecone(r, l, foam, orange); [torus(r * q, r * .025, z * l, tape, q=6) for q, z in ((1, -.43), (.97, -.25))]; text('UP', r * .98, -.12 * l, r * .5, ink)
@part
def tube_(r, l):
    L([(0, .5), (.97, .5), (1, .49), (1, -.49), (.97, -.5), (0, -.5)], card, r, l, n=56); [L([(1.012, z + .035), (1.018, z + .03), (1.018, z - .03), (1.012, z - .035)], tape, r, l, n=56) for z in (.38, .06, -.36)]; text('THIS WAY UP', r, .22 * l, r * .3, ink); text('not a toy', r, -.15 * l, r * .22, ink); shell_plate(r, 1.2, r * .9, -.15 * l, l * .2, r * .012, tape)
@part
def powder(r, l): L([(0, .5), (.95, .5), (1, .46), (1, -.06), (.95, -.1), (.6, -.1)], red, r, l); [torus(r, r * .03, z * l, yellow, q=6) for z in (.43, -.03)]; text('BANG', r, .2 * l, r * .42, cream); L([(.5, -.1), (.42, -.2), (.55, -.34), (.82, -.5), (.74, -.5), (.48, -.33), (.3, -.18)], gun, r, l); tube([pol(r * .5, .5, -.12 * l), pol(r * .9, .5, -.3 * l), pol(r * 1.05, .7, -.2 * l)], r * .03, strap, res=5, n=6)
def strapon(r, l, skin, tip, label, lab): # a pair, hung either side of a body of radius .4r
    for s in (-1, 1):
        x = s * (r * .4 + r * 1.08); loc = (x, 0, 0); L([(0, .38), (.96, .38), (1, .37), (1, -.38), (.9, -.4), (0, -.4)], skin, r, l, loc=loc, n=40); L(curve([(1, .38), (.9, .42), (.55, .47), (0, .5)], 4), tip, r, l, loc=loc, n=36); L([(.5, -.39), (.45, -.41), (.66, -.46), (.88, -.5), (.8, -.5), (.4, -.42)], gun, r, l, loc=loc, n=32)
        [torus(r, r * .05, z * l, steel, loc=(x, 0), n=40, q=6) for z in (.34, .1, -.14, -.36)]; [box((r * .9, r * .4, l * .03), (x - s * r * .9, 0, z * l), gun, bevel=.01) for z in (.24, -.24)]; o = text(label, r, 0, r * .6, lab); o.matrix_world = PM @ Matrix.Translation(loc)
        tube([(x + s * r * 1.06, 0, .34 * l), (x + s * r * 1.06, 0, -.36 * l)], r * .07, steel, n=8)
@part
def sticks(r, l): strapon(r, l, navy, red, 'WHEE', yellow)
@part
def srb(r, l): strapon(r, l, white, orange, '80 T', ink)
@part
def alu(r, l): tank(r, l, bright, navy, 4, 'DOME 120', ink, ((1.9, .7, .2, .16, white), (2.9, .5, -.2, .12, orange)))
@part
def sugar(r, l): bell(r, l, steel, cream, 5); text('SUGAR', r * .73, .465 * l, r * .17, red)
@part
def skate(r, l):
    frame_bay(r, l, 4, orange); box((r * .8, r * 1.1, l * .2), (0, 0, -.12 * l), white, bevel=.02); box((r * .76, r * .9, l * .03), (0, r * .05, .06 * l), panel, bevel=.004); V(r * .04, l * .3, .15 * l, steel, r * .25, -r * .35, n=10); box((r * .24, r * .14, l * .12), (r * .25, -r * .38, .3 * l), white, bevel=.01); [cyl(r * .05, r * .03, (r * (.19 + .12 * i), -r * .46, .3 * l), gcyan, rot=Y, n=16, bevel=0) for i in range(2)]
    for x in (-1, 1):
        for y in (-.42, 0, .42): cyl(r * .2, r * .16, (x * r * .52, y * r, -.28 * l), rubber, rot=X, bevel=.012, n=24); cyl(r * .11, r * .18, (x * r * .52, y * r, -.28 * l), orange, rot=X, n=18); ringof(12, lambda a, i: box((r * .17, r * .03, r * .05), (x * r * .52, y * r + math.cos(a) * r * .2, -.28 * l + math.sin(a) * r * .2), rubber, rot=(a, 0, 0), bevel=0))
@part
def cone(r, l): nosecone(r, l, white, bright); L([(1.004, -.44), (1.02, -.43), (1.02, -.33), (1.0, -.32)], orange, r, l, n=56); studs(r * 1.0, -.47 * l, 24, steel, r * .02); ringof(3, lambda a, i: (cyl(r * .13, r * .08, pol(r * .9, a, -.1 * l), gun, rot=(0, math.pi / 2 - .2, a), n=24), cyl(r * .1, r * .09, pol(r * .91, a, -.1 * l), gcyan, rot=(0, math.pi / 2 - .2, a), n=24, bevel=0)), .4); text('120', r * .99, -.2 * l, r * .4, ink, 1.0); tube([pol(r * .1, 0, .47 * l), (0, 0, .62 * l)], r * .018, bright, n=8)
@part
def spectro(r, l): L([(0, .5), (.9, .5), (.97, .42), (.97, -.42), (.9, -.5), (0, -.5)], gun, r, l); torus(r * .97, r * .03, .34 * l, orange); torus(r * .97, r * .025, -.34 * l, orange); ringof(3, lambda a, i: (cyl(r * .2, r * .14, pol(r * .98, a), bright, rot=(0, math.pi / 2, a), n=28), cyl(r * .15, r * .18, pol(r * .98, a), dark, rot=(0, math.pi / 2, a), n=28), sphere(r * .11, pol(r * 1.02, a), gcyan, n=16)), -math.pi / 2); ringof(3, lambda a, i: [box((r * .06, r * .4, l * .05), pol(r * .97, a, z * l), steel, rot=(0, 0, a), bevel=.003) for z in (-.15, -.03, .09)], .5)
@part
def steel_(r, l):
    tank(r, l, bone, gun, 3, '', ink); [shell_plate(r * 1.002, (i + .5 * (j % 2 == 0)) * tau / 4, tau / 8 * r, (.33 - j * .22) * l, .218 * l, r * .006, dark, cuts=8) for j in range(4) for i in range(4)]; text('V 3', r * 1.01, -.38 * l, r * .3, red)
@part
def alcohol(r, l): bell(r, l, gun, red, 8)
@part
def cork_(r, l): dish(r, l, cork, steel)
@part
def ablate(r, l): dish(r, l, ablat, bright); ringof(40, lambda a, i: cyl(r * .03, l * .04, pol(r * (.3 + .2 * (i % 4)), a * 2.4, -.43 * l + (.12 * l if i % 4 > 2 else .0)), soot, n=8, bevel=0))
@part
def kero(r, l): bell(r, l, soot, copper, 9)
@part
def orange_(r, l): tank(r, l, foam, white, 1, '45 TONNES', cream, ((2.0, .8, .1, .2, cream), (-.9 + math.pi, .5, -.25, .14, steel)), size=.24); [torus(r * 1.0, r * .02, z * l, foam, q=6) for z in (.3, .2, -.2, -.3)]
@part
def capsule(r, l):
    L(curve([(.98, -.4), (.96, -.3), (.64, .2), (.44, .35), (.3, .4)], 5), white, r, l, n=64); L(curve([(.3, .4), (.28, .46), (.2, .5), (0, .5)], 3), orange, r, l); L(curve([(.98, -.4), (1.02, -.43), (.85, -.48), (.4, -.5), (0, -.5)], 4), ablat, r, l, n=64); torus(r * .99, r * .025, -.4 * l, orange); torus(r * .8, r * .012, -.06 * l, gun, q=6); text('PELL 1', r * .95, -.31 * l, r * .17, ink); seams(curve([(.96, -.3), (.64, .2), (.44, .35)], 3), r, l, 6, off=.52)
    for a in (-.25, .25 + math.pi, math.pi / 2): c = pol(r * .735, a, .07 * l); cyl(r * .17, r * .1, c, gun, rot=(0, math.pi / 2 - .6, a), n=28); cyl(r * .12, r * .11, c, gwarm, rot=(0, math.pi / 2 - .6, a), n=28, bevel=0)
    f = -math.pi / 2; c = pol(r * .76, f, .02 * l); box((r * .09, r * .5, r * .62), c, steel, rot=(0, -.6, f), bevel=r * .05, seg=3); box((r * .12, r * .42, r * .54), c, white, rot=(0, -.6, f), bevel=r * .05, seg=3); c = pol(r * .79, f, .06 * l); cyl(r * .1, r * .06, c, dark, rot=(0, math.pi / 2 - .6, f), n=24); cyl(r * .07, r * .075, c, gwarm, rot=(0, math.pi / 2 - .6, f), n=24, bevel=0); box((r * .05, r * .16, r * .05), pol(r * .87, f, -.1 * l), orange, rot=(0, -.6, f), bevel=.01)
    ringof(4, lambda a, i: [cyl(r * .05, r * .07, pol(r * .95, a + q, -.3 * l), gun, r2=r * .035, rot=(0, math.pi / 2, a + q), n=12) for q in (-.06, .06)], .8); ringof(3, lambda a, i: V(r * .07, l * .07, .44 * l, steel, *pol(r * .16, a)[:2], n=14))
@part
def hydro(r, l): bell(r, l, bright, navy, 10)
@part
def lander(r, l):
    frame_bay(r, l, 3, white); V(r * .5, l * .26, -.04 * l, gold, n=8); V(r * .46, l * .16, .17 * l, white, r2=r * .28, n=8); L([(.1, -.16), (.14, -.22), (.26, -.34)], gun, r, l); ringof(4, lambda a, i: (tube([pol(r * .45, a, .02 * l), pol(r * .72, a, -.34 * l)], r * .035, bright, n=8), tube([pol(r * .5, a, -.14 * l), pol(r * .72, a, -.34 * l)], r * .02, steel, n=6), V(r * .12, l * .02, -.35 * l, steel, *pol(r * .72, a)[:2], n=16)), .78); sphere(r * .1, (0, -r * .36, .16 * l), gcyan, n=14); L([(0, .25), (.12, .27), (.2, .32), (.19, .325), (0, .262)], white, r, l)
@part
def mega(r, l): tank(r, l, bright, gun, 6, 'FIELD WELD', ink, ((.1, .8, .28, .1, steel), (2.2, 1.0, -.15, .14, steel), (1.5, .5, .1, .08, orange), (-2.6, .7, -.3, .1, white)), size=.24); ringof(2, lambda a, i: box((r * .5, r * .05, l * .12), pol(r * 1.24, a, .38 * l), gun, rot=(0, 0, a), bevel=.02), .1)
@part
def probe(r, l):
    V(r * .58, l * .42, -.27 * l, gold, r2=r * .54, n=8); torus(r * .6, r * .03, -.06 * l, steel, n=8, q=6); torus(r * .6, r * .03, -.47 * l, steel, n=8, q=6); L(curve([(0, .06), (.45, .11), (.92, .32)], 5) + [(.94, .31), (.46, .095), (0, .045)], white, r, l, n=56); ringof(3, lambda a, i: tube([pol(r * .55, a, .18 * l), (0, 0, .44 * l)], r * .018, steel, n=6)); V(r * .07, l * .07, .44 * l, gun, n=16); sphere(r * .045, (0, 0, .49 * l), gred, n=12)
    for s in (-1, 1): box((r * .9, r * .6, .025), (s * r * 1.15, 0, -.2 * l), gun, bevel=.004); [box((r * .2, r * .17, .03), (s * r * 1.15 + (i - 1.5) * r * .215, (j - 1) * r * .19, -.2 * l), panel, bevel=.002) for i in range(4) for j in range(3)]; tube([(s * r * .5, 0, -.2 * l), (s * r * .74, 0, -.2 * l)], r * .03, steel, n=8)
    box((r * .3, r * .06, l * .2), (0, -r * .56, -.25 * l), teal, bevel=.004); [box((r * .07, r * .07, l * .04), (r * q, -r * .58, z * l), dark, bevel=0) for q, z in ((-.06, -.2), (.06, -.28), (-.05, -.31))]; cyl(r * .1, r * .16, pol(r * .6, .8, -.3 * l), dark, rot=(0, math.pi / 2, .8), n=20)
@part
def array(r, l): L([(0, .5), (.86, .5), (.94, .42), (.94, -.42), (.86, -.5), (0, -.5)], gold, r, l, n=8); [torus(r * .95, r * .03, z * l, steel, n=8, q=6) for z in (.42, -.42)]; ringof(8, lambda a, i: (lathe([(0, 0), (.16 * r, .03 * r), (.27 * r, .13 * r), (.28 * r, .12 * r), (.16 * r, .015 * r), (0, -.015 * r)], pol(r * .86, a), white, rot=(0, math.pi / 2, a), n=28), sphere(r * .035, pol(r * 1.02, a), ggreen, n=10)), tau / 16)
@part
def nuclear(r, l): bell(r, l, gun, yellow, 6); [box((r * .1, r * .12, l * .3), pol(r * .5, a, .22 * l), yellow if i % 2 else dark, rot=(0, 0, a), bevel=.01) for i, a in enumerate(j / 10 * tau for j in range(10))]; torus(r * .41, r * .04, .22 * l, gred, q=8); text('HOT', r * .73, .465 * l, r * .15, red)
@part
def ion(r, l): L([(0, .5), (.92, .5), (1, .42), (.98, -.1), (.9, -.2)], white, r, l); torus(r * .93, r * .07, -.26 * l, copper); ringof(40, lambda a, i: tube([pol(r * .9, a, -.14 * l), pol(r * 1.01, a, -.26 * l), pol(r * .88, a, -.36 * l)], r * .012, copper, n=5)); V(r * .82, l * .04, -.26 * l, gblue, bevel=0); [torus(r * q, r * .02, -.31 * l, gun, q=6) for q in (.8, .6, .4, .2)]; ringof(6, lambda a, i: tube([pol(0, a, -.31 * l), pol(r * .84, a, -.31 * l)], r * .014, gun, n=6)); studs(r * .98, .38 * l, 24, steel, r * .018); seams([(1, .36), (.98, -.1)], r, l, 8); ringof(4, lambda a, i: shell_plate(r * 1.0, a, r * .4, .12 * l, l * .3, r * .015, (orange, gun)[i % 2]), .7); text('ION 9', r * .99, .1 * l, r * .2, ink)
@part
def pulse(r, l): V(r * .42, l * .46, .27 * l, gun, r2=r * .36); ringof(8, lambda a, i: (V(r * .05, l * .78, 0, bright, *pol(r * .74, a)[:2], n=14), V(r * .095, l * .36, .16 * l, orange if i % 2 else gun, *pol(r * .74, a)[:2], n=18), torus(r * .1, r * .02, -.02 * l, steel, loc=pol(r * .74, a)[:2], n=18, q=6))); torus(r * .74, r * .05, .42 * l, steel); L(curve([(0, -.34), (.8, -.35), (1.1, -.42), (1.16, -.48)], 4) + [(1.1, -.5), (0, -.47)], soot, r, l, n=64); studs(r * 1.1, -.44 * l, 32, steel, r * .02)
@part
def biodome(r, l):
    t = .5 * l - r * .98; L([(1.0, t), (1.06, t), (1.08, t - .1), (1.05, t - .5), (.98, t - .9), (.82, t - 1.7), (.62, -.5 * l), (0, -.5 * l)], white, r, 1, n=80) if False else lathe([(r, t), (r * 1.06, t), (r * 1.08, t - .1), (r * 1.06, t - .55), (r * .97, t - 1.1), (r * .8, t - 1.7), (r * .6, -.5 * l), (0, -.5 * l)], (0, 0, 0), white, n=80)
    torus(r * 1.07, r * .035, t - .02, orange, n=80); torus(r * 1.065, r * .02, t - .62, gun, n=80, q=6); V(r * 1.0, .1, t - .04, olive, n=64); ringof(36, lambda a, i: (box((.06, .2, .2), pol(r * 1.075, a, t - .32), gun, rot=(0, 0, a), bevel=.02), box((.08, .13, .13), pol(r * 1.075, a, t - .32), gwarm if i % 5 else ggreen, rot=(0, 0, a), bevel=.02))); ringof(8, lambda a, i: tube([pol(r * 1.07, a, t - .7), pol(r * 1.0, a, t - 1.15), pol(r * .84, a, t - 1.75), pol(r * .62, a, -.48 * l)], .07, gun, res=3, n=8), .2); text('120 ABOARD', r * .99, t - 1.02, .36, ink); ringof(4, lambda a, i: (cyl(.28, .2, pol(r * .9, a, t - 1.45), steel, rot=(0, math.pi / 2 + .25, a), n=28), cyl(.2, .22, pol(r * .9, a, t - 1.45), dark, rot=(0, math.pi / 2 + .25, a), n=28)), .8)
@part
def deut(r, l): V(r * .24, l, 0, steel); [V(r * .5, l * .05, z * l, gun) for z in (.47, -.47)]; [ringof(4, lambda a, i: (sphere(r * .45, pol(r * .54, a, z * l), white if (i + (z > 0)) % 2 else bone, n=32), torus(r * .455, r * .02, z * l, navy, loc=pol(r * .54, a)[:2], n=32, q=6)), .0) for z in (.25, -.25)]; torus(r * .98, r * .05, 0, orange); ringof(4, lambda a, i: tube([pol(r * .45, a, .47 * l), pol(r * .98, a, .2 * l), pol(r * .98, a, -.2 * l), pol(r * .45, a, -.47 * l)], r * .04, steel, n=8), tau / 8)
@part
def fusion(r, l): V(r * .55, l * .26, .37 * l, white, r2=r * .48); studs(r * .55, .28 * l, 16, steel, r * .03); [(torus(r * q, r * .11, z * l, copper, n=56, q=12), torus(r * q, r * .03, z * l - r * .12, gcyan, n=56, q=6), ringof(10, lambda a, i: box((r * .26, r * .08, r * .26), pol(r * q, a, z * l), gun, rot=(0, 0, a), bevel=.01))) for q, z in ((.55, .15), (.72, -.1), (.9, -.35))]; sphere(r * .32, (0, 0, 0), gcyan, n=28); ringof(6, lambda a, i: tube([pol(r * .45, a, .28 * l), pol(r * .68, a, .1 * l), pol(r * 1.0, a, -.45 * l)], r * .045, steel, n=8), .3)
@part
def cryo(r, l): L(curve([(1, .05), (.95, .24), (.74, .4), (.38, .48), (0, .5)], 5), white, r, l, n=64); L([(1, .05), (1, -.46), (.95, -.5), (0, -.5)], white, r, l, n=64); [torus(r, r * .025, z * l, orange if z > 0 else gun) for z in (.06, -.44)]; ringof(6, lambda a, i: (box((r * .12, r * .46, l * .44), pol(r * .96, a, -.18 * l), gun, rot=(0, 0, a), bevel=r * .1, seg=4), box((r * .14, r * .34, l * .35), pol(r * .97, a, -.18 * l), gcyan, rot=(0, 0, a), bevel=r * .09, seg=4), box((r * .17, r * .5, l * .025), pol(r * .95, a, -.18 * l), steel, rot=(0, 0, a), bevel=.01))); seams([(.99, .07), (.95, .24), (.74, .4)], r, l, 8, off=.2); text('SLEEP', r * .985, .13 * l, r * .2, ink)
@part
def anti(r, l): bell(r, l, M('violet', '#4a3a66', metal=.5), bright, 6); [torus(r * .8, r * .055, z * l, gpink, q=8) for z in (.3, .06)]; ringof(6, lambda a, i: box((r * .2, r * .12, l * .36), pol(r * .82, a, .18 * l), bone, rot=(0, 0, a), bevel=r * .04), .3)
@part
def exotic(r, l): [V(r * .96, l * .06, z * l, gun) for z in (.47, -.47)]; ringof(4, lambda a, i: box((r * .1, r * .16, l * .9), pol(r * 1.04, a), gun, rot=(0, 0, a), bevel=r * .03), tau / 8); [torus(r * 1.05, r * .05, z * l, brass) for z in (.2, .0, -.2)]; L([(1.0, .42), (1.02, .41), (1.02, .29), (1.0, .28)], yellow, r, l); text('DO NOT SHAKE', r * 1.02, .35 * l, r * .2, ink)
@part
def warp(r, l): V(r * .32, l, 0, gun); torus(r * 1.45, r * .1, 0, gblue, n=80); [torus(r * 1.45, r * .13, s * r * .13, white, n=80) for s in (-1, 1)]; ringof(8, lambda a, i: box((r * .36, r * .34, l * .5), pol(r * 1.45, a), gun if i % 2 else orange, rot=(0, 0, a), bevel=r * .05, seg=3)); ringof(4, lambda a, i: (box((r * 1.1, r * .1, l * .16), pol(r * .85, a), steel, rot=(0, 0, a), bevel=.02), tube([pol(r * .3, a, .4 * l), pol(r * .9, a + .1, .18 * l), pol(r * 1.35, a, .1 * l)], r * .03, copper, res=4, n=8)), tau / 16); torus(r * .33, r * .04, .25 * l, gblue, q=8); torus(r * .33, r * .04, -.25 * l, gblue, q=8)
@part
def ark(r, l):
    k = r * .8; t = .5 * l - k; lathe([(k, t), (k * 1.05, t), (r * .97, t - .16), (r, t - .3), (r, -.34 * l), (r * .86, -.5 * l), (0, -.5 * l)], (0, 0, 0), white, n=80); torus(k * 1.04, r * .04, t, orange, n=72); torus(r * 1.0, r * .05, -.34 * l, brass, n=72); V(k * .99, .08, t - .03, olive, n=64); [torus(r * 1.0, r * .015, z * l, gun, n=72, q=6) for z in (.02, -.24)]; text('THE ARK', r * 1.0, -.16 * l, .5, ink)
    for z in (.07, -.29): ringof(32, lambda a, i: (box((.05, .18, .17), pol(r, a, z * l), gun, rot=(0, 0, a), bevel=.02), box((.07, .12, .11), pol(r, a, z * l), gwarm if i % 4 else ggreen, rot=(0, 0, a), bevel=.02)))
    ringof(4, lambda a, i: (box((.3, .5, l * .42), pol(r * 1.06, a, -.16 * l), gun, rot=(0, 0, a), bevel=.07, seg=3), box((.32, .1, l * .3), pol(r * 1.07, a, -.16 * l), gblue, rot=(0, 0, a), bevel=.02)), tau / 8)
@part
def hyper(r, l): L(curve([(.42, .5), (.6, .36), (.88, -.08), (.95, -.36), (.78, -.5)], 5) + [(.6, -.48), (0, -.3)], gun, r, l, n=56); ringof(3, lambda a, i: (cyl(r * .24, l * .72, pol(r * .96, a), ggreen, bevel=r * .2, seg=4, n=28), [cyl(r * .3, l * .07, pol(r * .96, a, z * l), bone, n=28) for z in (.38, .2, 0, -.2, -.38)], box((r * .4, r * .2, l * .6), pol(r * .7, a), bone, rot=(0, 0, a), bevel=r * .04)), .5); torus(r * .5, r * .05, .44 * l, orange)
@part
def crystal(r, l): L([(0, -.5), (.98, -.5), (1, -.46), (.95, -.4), (.6, -.36), (0, -.34)], gun, r, l); torus(r * .88, r * .07, -.38 * l, brass); torus(r * .74, r * .035, .04 * l, brass); ringof(5, lambda a, i: tube([pol(r * .88, a, -.36 * l), pol(r * 1.0, a, -.1 * l), pol(r * .74, a, .04 * l)], r * .04, brass, res=4, n=8)); studs(r * .99, -.47 * l, 24, gpink, r * .025)
@part
def worm(r, l):
    sphere(r * .46, (0, 0, 0), M('void', '#050608', worn=0, rust=0, dust=0, rough=.05), n=32)
    for i, g_ in enumerate((gwhite, gamber, gcyan)):
        for t_, m in ((.07, g_), (.05, bone)): o = torus(r * (1.02 if m is g_ else 1.13), r * t_, 0, m, n=64, q=8); o.matrix_world = PM @ Euler(((i - 1) * .75, i * .6, 0)).to_matrix().to_4x4()
    V(r * .3, l * .12, .44 * l, gun, r2=r * .2); ringof(3, lambda a, i: tube([pol(r * .22, a, .4 * l), pol(r * .9, a, .3 * l), pol(r * 1.1, a, 0)], r * .05, steel, res=4, n=8))
@part
def kinetic(r, l): o = sphere(r * .46, (0, 0, .24 * l), bright, scale=(1, 1, 1.7), n=10, smooth=False); L([(0, -.1), (.75, -.12), (.95, -.17), (1, -.22), (1, -.46), (.9, -.5), (0, -.5)], red, r, l); torus(r * .98, r * .05, -.19 * l, gred, q=8); text('KNOCK KNOCK', r, -.34 * l, r * .22, cream); ringof(4, lambda a, i: (box((r * .1, r * .2, l * .5), pol(r * .76, a, .08 * l), gun, rot=(0, 0, a), bevel=.02), V(r * .07, l * .1, .37 * l, steel, *pol(r * .76, a)[:2], r2=r * .04, n=14)), .5); ringof(4, lambda a, i: cyl(r * .06, r * .14, pol(r * 1.02, a, -.4 * l), steel, r2=r * .1, rot=(0, math.pi / 2, a), n=14))
# put true sizes back just before export
ex = bpy.ops.export_scene.gltf
class Ex:
    def __call__(self, **k):
        for o in bpy.context.scene.objects:
            b = o.name[:-5] if o.name.endswith('_glow') else o.name
            if b in SCALES: o.location = (0, 0, 0); o.scale = (SCALES[b],) * 3
        bpy.context.view_layer.update(); return ex(**k)
missing = [i for i in SPEC if i not in SCALES and i != 'bottle']; print('not modelled:', missing if not ONLY else '-')
class Ops: gltf = Ex()
class Proxy:
    def __getattr__(self, n): return Ops if n == 'export_scene' else getattr(bpy.ops, n)
class Bpy:
    ops = Proxy()
    def __getattr__(self, n): return getattr(bpy, n)
kit.bpy = Bpy()
finish('parts' if not ONLY else 'parts_test', SIZE, samples=2)
