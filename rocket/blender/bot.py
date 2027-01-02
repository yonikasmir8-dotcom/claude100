"""The Failsafe: the player's bare skeleton, after reference/failsafe.webp. 1.9 m, faces -Y. Measurements are read off that picture.
python bot.py 2048 bakes it; python bot.py prev out.png renders a quick comparison view."""
from vkit import *
# Small round parts get only as many sides as their size needs; the baked normals round their edges.
def cyl(r, h, loc, m, rot=(0, 0, 0), r2=None, n=24, bevel=0, **k): k.pop('seg', 0); return kit.cyl(r, h, loc, m, rot=rot, r2=r2, n=min(n, int(8 + r * 420)), bevel=.0025 if r > .03 and h > .01 else 0, seg=1, **k)
def rod(a, b, r, m, n=12, **k): a, b = Vector(a), Vector(b); return cyl(r, (b - a).length, (a + b) / 2, m, rot=(b - a).to_track_quat('Z', 'Y').to_euler(), n=min(n, 10))
_ring = ring
def ring(rad, r, loc, m, rot=(0, 0, 0), n=32, k=8, **q): return _ring(rad, r, loc, m, rot=rot, n=min(n, int(12 + rad * 400)), k=5, **q)
BACK = (-PI / 2, 0, 0) # lathe profiles whose +z runs into the body
X = lambda s: (lambda p: Vector((p[0] * s, p[1], p[2])))
J = dict(hips=(0, 0, 1.15), torso=(0, 0, 1.24), head=(0, 0, 1.775), arm=(.25, 0, 1.585), fore=(.28, .012, 1.312), hand=(.294, -.022, 1.035), leg=(.138, 0, 1.125), shin=(.138, -.004, .738), foot=(.142, .012, .168))

def metals():
    def m(name, color, **k):
        q = mat(name, color, **{**dict(worn=.3, rust=.32, dust=.3, grime=.85, bump=.16, scale=3.2), **k}); nt = q.node_tree # fine parts need fine wear
        for n in nt.nodes:
            if n.type == 'BEVEL': n.inputs['Radius'].default_value = .0032
            if n.type == 'AMBIENT_OCCLUSION': n.inputs['Distance'].default_value = .035
        return q
    return type('M', (), dict(cast=m('cast', '#85725d', wear='#c2b196', metal=.6, rough=.48, worn=.42, rust=.34), mach=m('mach', '#564a3e', wear='#a89a86', metal=.8, rough=.38, rust=.22), disc=m('disc', '#62564a', wear='#ab9b85', metal=.7, rough=.42, rust=.2), dark=m('darkm', '#2c2621', wear='#6e6255', metal=.5, rough=.5, rust=.3),
        pale=m('pale', '#c3b39b', worn=.95, rust=.42, rough=.6, under='#4a2c1c', paint=1), clamp=m('clamp', '#b5a58d', worn=.8, rust=.4, rough=.6, under='#4a2c1c', paint=2), cable=m('cable', '#15110f', worn=0, rust=.05, rough=.7), red=m('redw', '#5e1a13', worn=0, rust=.05, rough=.6),
        eye=mat('eye', '#ffa01c', glow=3.2), core=mat('core', '#ffa01c', glow=2.8), hot=mat('hot', '#ffd98a', glow=7.), lens=m('lens', '#241505', worn=0, rust=0, dust=0, rough=.1)))

class Cast:
    """Struts, pads and bosses fused into one casting: overlap them, voxel-weld, soften, thin out."""
    def __init__(s, k=1.3): s.bm, s.k = bmesh.new(), k
    def strut(s, pts, w, t, n=(0, -1, 0), res=1):
        P = smoothpath(pts, res) if res > 1 else [Vector(p) for p in pts]; n = Vector(n).normalized(); L = []
        for i, p in enumerate(P):
            a, b = P[max(0, i - 1)], P[min(len(P) - 1, i + 1)]; d = (b - a).normalized(); sd = d.cross(n).normalized(); nn = sd.cross(d).normalized(); f = i / (len(P) - 1); W = (w(f) if callable(w) else w) * s.k / 2; T = t * s.k ** .5 / 2
            if 0 < i < len(P) - 1: W /= max(.55, math.cos((P[i + 1] - p).angle(p - P[i - 1]) / 2))
            e = d * (-W * .5 if i == 0 else W * .5 if i == len(P) - 1 else 0); c = .32 * min(W, T); L.append([s.bm.verts.new(p + e + sd * u + nn * v) for u, v in ((W - c, T), (-W + c, T), (-W, T - c), (-W, -T + c), (-W + c, -T), (W - c, -T), (W, -T + c), (W, T - c))])
        for a, b in zip(L, L[1:]): [s.bm.faces.new((a[i], a[(i + 1) % 8], b[(i + 1) % 8], b[i])) for i in range(8)]
        s.bm.faces.new(L[0][::-1]); s.bm.faces.new(L[-1]); return s
    def disc(s, c, r, w, axis=SIDE, n=28): bmesh.ops.create_cone(s.bm, cap_ends=True, segments=n, radius1=r, radius2=r, depth=w, matrix=Matrix.LocRotScale(Vector(c), Euler(axis), None)); return s
    def pad(s, c, size, rot=(0, 0, 0)): bmesh.ops.create_cube(s.bm, size=1, matrix=Matrix.LocRotScale(Vector(c), Euler(rot), Vector(size))); return s
    def cut(s, c, r, w, axis=SIDE): s.holes = getattr(s, 'holes', []) + [(c, r, w, axis)]; return s
    def make(s, m, vox=.0022, tris=3000, soft=2):
        o = add(s.bm, m); v = o.modifiers.new('v', 'REMESH'); v.mode = 'VOXEL'; v.voxel_size = vox; v.use_smooth_shade = True
        for c, r, w, axis in getattr(s, 'holes', []):
            bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=r, radius2=r, depth=w, matrix=Matrix.LocRotScale(Vector(c), Euler(axis), None)); me = bpy.data.meshes.new('h'); bm.to_mesh(me); bm.free(); h = bpy.data.objects.new('h', me); bpy.context.scene.collection.objects.link(h); h.hide_render = True; b = o.modifiers.new('h', 'BOOLEAN'); b.operation = 'DIFFERENCE'; b.object = h; b.solver = 'EXACT'
        z = o.modifiers.new('s', 'SMOOTH'); z.factor = .5; z.iterations = soft; q = bpy.context.evaluated_depsgraph_get(); q.update(); have = sum(len(p.vertices) - 2 for p in o.evaluated_get(q).to_mesh().polygons); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, .55 * tris / max(1, have)); return o

def motor(p, r, w, M, s=1, outer=True, core=.62): # stacked-disc joint, axle along X; s points at the face you see
    p = Vector(p); k = lambda d: p + Vector((s * d, 0, 0)); cyl(r * .86, w * .5, k(-w * .25), M.dark, rot=SIDE, n=36, bevel=.0015); cyl(r, w * .34, k(w * .0), M.disc, rot=SIDE, n=40, bevel=.003, seg=3); ring(r * .93, r * .05, k(w * .18), M.disc, rot=SIDE, n=40, k=6)
    cyl(r * .8, w * .16, k(w * .2), M.cast, rot=SIDE, n=36, bevel=.002); cyl(r * .5, w * .16, k(w * .27), M.disc, rot=SIDE, n=32, bevel=.002); cyl(r * .27, w * .12, k(w * .36), M.mach, rot=SIDE, n=24, bevel=.0015); cyl(r * .1, w * .1, k(w * .4), M.dark, rot=SIDE, n=10, bevel=0)
def bolt(ps, M, d=(0, -1, 0), r=.0036):
    for p in ps: d_ = Vector(d); kit.cyl(r, .004, p, M.dark, rot=d_.to_track_quat('Z', 'Y').to_euler(), n=7, r2=r * .8, bevel=0)
def ram(a, b, r, M, split=.55): # hydraulic ram with collars
    a, b = Vector(a), Vector(b); rod(a, a.lerp(b, split), r, M.mach, n=16, bevel=.001); rod(a.lerp(b, split - .04), b, r * .58, M.disc, n=14, bevel=.0008); [rod(a.lerp(b, t - .012), a.lerp(b, t + .012), r * 1.18, M.cast, n=16, bevel=.001) for t in (.04, split * .5, split)]
def wire(pts, r, m, res=6, n=7): tube(pts, r, m, res=3, n=5)
def block(c, size, M, rot=(0, 0, 0), m=None, d=(0, -1, 0)):
    box(size, c, m or M.clamp, rot=rot, bevel=.004, seg=1); E = Euler(rot).to_matrix(); c = Vector(c); [bolt([c + E @ Vector((u * size[0] * .32, -size[1] / 2 - .0005, v * size[2] * .3))], M, d=E @ Vector((0, -1, 0)), r=.0034) for u in (-1, 1) for v in (-1, 1)]; [bolt([c + E @ Vector((u * (size[0] / 2 + .0005), 0, 0))], M, d=E @ Vector((u, 0, 0)), r=.0045) for u in (-1, 1)]

def build(M):
    # ---------------- head: a wedge camera on a drum pivot
    group('head', J['head'])
    def sec(y, w, zb, zt, ct, cb, k=1.): h = zt - zb; zc = (zt + zb) / 2; P = [(w - ct * .9, zt), (-w + ct * .9, zt), (-w, zt - ct), (-w * .97, zb + cb), (-w * .97 + cb, zb), (w * .97 - cb, zb), (w * .97, zb + cb), (w, zt - ct)]; return [(x * k, y, zc + (z - zc) * k) for x, z in P]
    loft([sec(.1, .032, 1.853, 1.87, .006, .004), sec(.092, .04, 1.848, 1.877, .01, .004), sec(.02, .05, 1.845, 1.9, .018, .004), sec(-.05, .054, 1.84, 1.897, .018, .005), sec(-.075, .0545, 1.826, 1.891, .017, .008), sec(-.108, .0545, 1.797, 1.882, .016, .016), sec(-.17, .05, 1.79, 1.861, .013, .018), sec(-.186, .049, 1.79, 1.856, .012, .018), sec(-.1885, .049, 1.79, 1.856, .012, .018, .95), sec(-.186, .049, 1.79, 1.856, .012, .018, .86), sec(-.13, .049, 1.79, 1.856, .012, .018, .8)], M.pale, bevel=.0025, seg=2, smooth=True)
    box((.06, .05, .003), (.0, -.1, 1.8835), M.cast, rot=(.21, 0, 0), bevel=.001); bolt([(x, y, z) for x in (-.03, .03) for y, z in ((.07, 1.884), (-.005, 1.9), (-.06, 1.896))], M, d=(0, 0, 1), r=.0028)
    lathe([(.0315, .03), (.033, .0), (.0305, -.004), (.027, -.002), (.0255, .012), (.021, .02), (0, .021)], (0, -.168, 1.823), M.dark, rot=BACK, n=40, bevel=0); ring(.0285, .0022, (0, -.172, 1.823), M.disc, rot=FWD, n=40, k=8); ring(.0145, .0013, (0, -.1685, 1.823), M.dark, rot=FWD, n=32, k=6)
    # the works under the roof
    cyl(.02, .07, (0, -.07, 1.82), M.dark, rot=FWD, n=24); cyl(.014, .085, (0, -.03, 1.838), M.mach, rot=SIDE, n=20); box((.05, .07, .026), (0, .005, 1.832), M.dark, bevel=.004); box((.07, .05, .012), (0, .05, 1.845), M.cast, bevel=.003)
    for s in (-1, 1):
        Cast().strut([(s * .047, -.0, 1.862), (s * .047, -.004, 1.83), (s * .04, .006, 1.795), (s * .032, -.004, 1.775)], .016, .009, (1, 0, 0), res=3).strut([(s * .047, .07, 1.853), (s * .047, .03, 1.858), (s * .047, -.0, 1.862)], .012, .008, (1, 0, 0)).strut([(s * .046, .05, 1.825), (s * .043, .012, 1.806)], .014, .009, (1, 0, 0)).make(M.cast, .0021, 1035)
        rod((s * .044, -.0, 1.813), (s * .03, -.1, 1.806), .0045, M.disc, n=8); rod((s * .038, .03, 1.834), (s * .038, -.08, 1.83), .003, M.mach, n=8); motor((s * .062, .048, 1.826), .039, .036, M, s); bolt([(s * .0515, -.002, 1.853)], M, d=(s, 0, 0))
        tube([(s * .05, -.005, 1.868), (s * .061, .03, 1.87), (s * .066, .1, 1.868), (s * .066, .122, 1.852), (s * .066, .122, 1.822), (s * .066, .106, 1.806), (s * .066, .074, 1.806)], .0034, M.disc, res=4, n=10)
        wire([(s * .02, .05, 1.84), (s * .034, .065, 1.81), (s * .03, .05, 1.78), (s * .024, .035, 1.75)], .0035, M.cable); wire([(s * .01, .02, 1.83), (s * .02, -.05, 1.808), (s * .012, -.09, 1.812)], .0028, M.red)
    rod((-.046, .104, 1.8), (-.046, .104, 1.85), .0042, M.mach, n=12); rod((-.046, .104, 1.85), (-.046, .104, 1.965), .0021, M.disc, n=8); cyl(.0032, .012, (-.046, .104, 1.852), M.dark, n=10); box((.03, .012, .012), (-.046, .098, 1.806), M.cast, bevel=.002)
    Cast().pad((0, -.004, 1.776), (.084, .034, .02)).strut([(-.038, -.02, 1.768), (.038, -.02, 1.768)], .022, .012).disc((0, 0, 1.785), .022, .03, (0, 0, 0)).make(M.cast, .0021, 1035); bolt([(x, -.0265, 1.77) for x in (-.032, .032)], M)
    group('eye', J['head']); lathe([(0, -.006), (.012, -.0045), (.019, 0), (.0205, .004), (0, .004)], (0, -.163, 1.823), M.eye, rot=BACK, n=36); lathe([(0, -.002), (.006, -.001), (.0085, .002), (0, .002)], (0, -.168, 1.823), M.hot, rot=BACK, n=24)
    # ---------------- neck, chest, spine
    group('torso', J['torso'])
    cyl(.0185, .05, (0, 0, 1.742), M.mach, n=28); cyl(.0155, .07, (0, 0, 1.69), M.disc, n=26); cyl(.0175, .012, (0, 0, 1.716), M.cast, n=26); cyl(.0125, .07, (0, 0, 1.635), M.mach, n=22); [cyl(.016, .008, (0, 0, z), M.cast, n=24) for z in (1.655, 1.625, 1.606)]; cyl(.02, .03, (0, 0, 1.592), M.dark, n=24)
    for s in (-1, 1): ram((s * .024, -.008, 1.762), (s * .037, -.034, 1.6), .0078, M, .6); ram((s * .03, .024, 1.765), (s * .05, .03, 1.605), .0068, M, .45); wire([(s * .014, .028, 1.77), (s * .026, .045, 1.71), (s * .05, .05, 1.64), (s * .07, .03, 1.59)], .0055, M.cable); wire([(s * .018, -.018, 1.765), (s * .022, -.026, 1.7), (s * .016, -.03, 1.64), (s * .03, -.03, 1.58)], .0032, M.red); wire([(s * .036, .012, 1.76), (s * .045, .03, 1.69), (s * .065, .045, 1.63), (s * .085, .02, 1.6)], .0032, M.red)
    F = -.078; c = Cast(); b = Cast()
    for s in (-1, 1):
        q = X(s); A, B, C, D = q((.152, -.046, 1.645)), q((.036, F - .004, 1.578)), q((.08, F + .004, 1.468)), q((.13, -.056, 1.47)); nf = (s * .28, -1, .05)
        c.strut([A, B], .026, .017, nf).strut([B, C], .025, .017, nf).strut([C, D], .027, .018, nf).strut([D, A], .022, .016, (s * .5, -1, 0)).strut([q((.142, -.052, 1.644)), q((.163, -.028, 1.662)), q((.166, .03, 1.656)), q((.15, .06, 1.63))], .03, .014, (s * .35, 0, 1), res=3)
        c.strut([D, q((.152, -.02, 1.468)), q((.15, .045, 1.47))], .026, .014, (s, -.3, 0), res=3).strut([q((.033, F, 1.575)), q((.036, F + .002, 1.5)), q((.033, F + .003, 1.415))], .0155, .015)
        b.strut([q((.145, .06, 1.63)), q((.05, .078, 1.575)), q((.03, .078, 1.45)), q((.028, .066, 1.25))], .02, .014).strut([q((.15, .045, 1.472)), q((.06, .078, 1.48))], .02, .012).strut([q((.145, .06, 1.63)), q((.15, .05, 1.472))], .018, .012, (s, .6, 0))
        # lower ribs and the slim rails that run to the pelvis
        Cast().strut([q((.12, -.034, 1.47)), q((.108, -.032, 1.415)), q((.078, -.03, 1.385)), q((.062, -.026, 1.34)), q((.05, -.02, 1.3))], lambda f: .018 - .006 * f, .011, (s * .4, -1, 0), res=3).strut([q((.084, -.042, 1.47)), q((.08, -.034, 1.39))], .014, .01, (s * .4, -1, 0)).make(M.cast, .0021, 804)
        Cast().strut([q((.033, F + .003, 1.43)), q((.036, F + .008, 1.38)), q((.027, F + .016, 1.32)), q((.03, F + .014, 1.215))], .017, .013, res=3).make(M.cast, .0021, 690); bolt([B + Vector((0, -.0095, 0)), C + Vector((0, -.0095, .0)), D + Vector((-s * .012, -.011, 0)), A + Vector((-s * .012, -.008, -.012)), q((.036, F - .006, 1.425))], M, r=.0042)
        # shoulder drive reaching out of the chest
        cyl(.026, .12, q((.11, 0, 1.585)), M.dark, rot=SIDE, n=28); cyl(.034, .018, q((.146, 0, 1.585)), M.mach, rot=SIDE, n=32, bevel=.002); cyl(.029, .02, q((.172, 0, 1.585)), M.dark, rot=SIDE, n=30); cyl(.036, .012, q((.186, 0, 1.585)), M.disc, rot=SIDE, n=32, bevel=.002); cyl(.03, .02, q((.2, 0, 1.585)), M.dark, rot=SIDE, n=30); rod(q((.03, .02, 1.6)), q((.1, .03, 1.58)), .012, M.mach); rod(q((.04, -.03, 1.52)), q((.12, -.01, 1.56)), .008, M.disc)
        # cables hanging from the ribs, drawn in at the waist, running down into the pelvis
        for i, (x0, x1, x2, y0, r, m) in enumerate(((.095, .028, .07, -.01, .0072, M.cable), (.082, .034, .085, .012, .0068, M.cable), (.07, .03, .05, .03, .006, M.mach), (.088, .038, .1, .03, .0062, M.cable), (.062, .034, .055, -.03, .0045, M.red), (.055, .026, .04, .045, .0055, M.cable), (.072, .04, .075, -.02, .0036, M.red))): wire([q((x0, y0, 1.56)), q((x0 * .96, y0 * 1.1, 1.46)), q(((x0 + x1) / 2 + .006, y0, 1.37)), q((x1 + .004, y0 * .8, 1.29)), q((x2, y0 * .9, 1.2)), q((x2 * .8, y0, 1.15))], r, m, res=5, n=8)
        ram(q((.05, -.045, 1.46)), q((.04, -.05, 1.24)), .0066, M, .5); [cyl(.0095, .012, q((.0 + .1 - .02 * i, -.008, 1.455 - .03 * i)), M.cast, n=14) for i in range(2)]
    c.strut([(-.034, F - .004, 1.58), (.034, F - .004, 1.58)], .026, .017).strut([(-.033, F, 1.412), (.033, F, 1.412)], .014, .015).strut([(-.034, F, 1.462), (.034, F, 1.462)], .008, .01).make(M.cast, .0021, 8049)
    b.strut([(-.05, .078, 1.575), (.05, .078, 1.575)], .022, .014).strut([(-.03, .074, 1.36), (.03, .074, 1.36)], .014, .012).make(M.cast, .0021, 2989)
    for x, y, r, m in ((0, .01, .0125, M.mach), (-.014, -.02, .005, M.disc), (.014, -.02, .005, M.disc), (0, .045, .009, M.dark), (-.018, .02, .006, M.disc), (.018, .02, .006, M.disc)): rod((x, y, 1.6), (x, y, 1.19), r, m, n=14)
    [cyl(.0165, .008, (0, .01, 1.57 - i * .034), M.cast, n=22, bevel=.0015) for i in range(0, 11, 2)]; [box((.05, .004, .004), (0, F + .018, z), M.disc, bevel=.001) for z in (1.37, 1.34)]; [rod((x, F + .012, 1.56), (x, F + .016, 1.47), .0032, M.disc, n=8) for x in (-.012, .012)]; cyl(.011, .012, (0, F + .012, 1.472), M.copperish if hasattr(M, 'copperish') else M.cast, n=16); cyl(.026, .03, (0, 0, 1.235), M.mach, n=28); cyl(.021, .05, (0, 0, 1.21), M.dark, n=26)
    Cast().strut([(-.05, .02, 1.333), (-.062, -.03, 1.333), (-.05, F + .002, 1.331), (.054, F + .002, 1.248)], .017, .0095, (0, -1, .12)).make(M.cast, .0021, 1035, 2); bolt([(-.046, F - .005, 1.329), (.048, F - .005, 1.253)], M, r=.004)
    lathe([(.0245, .012), (.0265, .0), (.0245, -.005), (.021, -.003), (.0195, .006), (0, .007)], (0, F + .002, 1.437), M.disc, rot=BACK, n=36)
    ring(.0125, .0012, (0, F - .0055, 1.437), M.disc, rot=FWD, n=30, k=6); group('core', J['torso']); lathe([(0, -.005), (.01, -.004), (.0165, 0), (.0175, .004), (0, .004)], (0, F + .0, 1.437), M.core, rot=BACK, n=32); lathe([(0, -.002), (.005, -.001), (.007, .002), (0, .002)], (0, F - .0045, 1.437), M.hot, rot=BACK, n=24)
    # ---------------- pelvis: an open hexagon
    group('hips', J['hips']); c = Cast(); G = -.07
    for s in (-1, 1):
        q = X(s); N, L = q((.044, G - .004, 1.2)), q((.042, G + .004, 1.083)); c.strut([q((.152, .05, 1.232)), q((.158, -.0, 1.246)), q((.146, -.038, 1.248)), q((.098, G + .006, 1.232)), N], .027, .017, (s * .3, -1, .1)).strut([N, L], .017, .017).strut([q((.098, G + .006, 1.228)), q((.075, G + .006, 1.15)), L], .03, .015, (s * .3, -1, 0)).strut([L, q((.045, -.01, 1.078)), q((.045, .05, 1.088))], .03, .013, (0, 0, 1)).strut([q((.152, .05, 1.232)), q((.06, .068, 1.2)), q((.045, .05, 1.088))], .02, .014, (0, 1, .1))
        cyl(.027, .06, q((.065, 0, 1.125)), M.dark, rot=SIDE, n=30); cyl(.036, .016, q((.07, 0, 1.125)), M.mach, rot=SIDE, n=32, bevel=.002); cyl(.031, .03, q((.092, 0, 1.125)), M.dark, rot=SIDE, n=30); [cyl(.033, .004, q((.082 + i * .009, 0, 1.125)), M.mach, rot=SIDE, n=30, bevel=.001) for i in range(3)]; bolt([N + Vector((s * .012, -.0095, 0)), L + Vector((s * .004, -.0095, .002)), q((.088, G - .006, 1.222)), q((.072, G - .004, 1.14))], M, r=.0042); bolt([q((.16, -.02, 1.246))], M, d=(s, -.3, 0), r=.005); wire([q((.07, .03, 1.2)), q((.1, .045, 1.17)), q((.105, .03, 1.12))], .005, M.cable)
    c.strut([(-.04, G - .004, 1.2), (.04, G - .004, 1.2)], .024, .017).strut([(-.04, G + .004, 1.085), (.04, G + .004, 1.085)], .024, .017).strut([(-.06, .068, 1.2), (.06, .068, 1.2)], .02, .014).make(M.cast, .0021, 6899); cyl(.03, .07, (0, 0, 1.14), M.mach, n=30); [cyl(.033, .007, (0, 0, 1.115 + i * .018), M.dark, n=30) for i in range(4)]; box((.06, .05, .05), (0, .01, 1.12), M.dark, bevel=.008)
    for nm, s in (('l', -1), ('r', 1)):
        q = X(s); SH, EL, WR, HP, KN, AN = (q(J[k]) for k in ('arm', 'fore', 'hand', 'leg', 'shin', 'foot')); out = (s, 0, 0)
        # ------------ upper arm
        group('arm_' + nm, SH); motor(SH - Vector((s * .02, 0, 0)), .05, .05, M, s); Cast(1.02).disc(SH + Vector((s * .012, 0, 0)), .035, .02).strut([SH + Vector((s * .012, .0, -.01)), q((0.268, .002, 1.53)), q((0.280, .004, 1.46)), q((0.292, .008, 1.345))], .014, .03, (0, -1, 0)).strut([q((0.240, 0, 1.55)), q((0.251, .002, 1.5)), q((0.261, .004, 1.44)), q((0.272, .008, 1.345))], .0125, .028, (0, -1, 0)).strut([q((0.268, 0, 1.54)), q((0.240, 0, 1.54))], .016, .024).strut([q((0.270, .008, 1.35)), q((0.294, .008, 1.35))], .018, .03).cut(SH + Vector((s * .02, 0, 0)), .02, .03).make(M.cast, .0021, 2989); ring(.0215, .003, SH + Vector((s * .0225, 0, 0)), M.disc, rot=SIDE, n=28, k=6)
        Cast().strut([q((0.188, -.03, 1.625)), q((0.208, -.004, 1.645)), q((0.230, .03, 1.63)), q((0.230, .048, 1.6))], .024, .01, (0, 0, 1), res=3).make(M.cast, .0021, 575); ram(q((0.262, -.002, 1.53)), q((0.282, .006, 1.35)), .0062, M, .5); wire([q((0.253, .018, 1.55)), q((0.260, .022, 1.45)), q((0.280, .024, 1.34))], .0042, M.red); wire([q((0.256, -.014, 1.54)), q((0.268, -.016, 1.44)), q((0.280, -.012, 1.34))], .0034, M.cable); block(q((0.270, .004, 1.432)), (.052, .044, .046), M, rot=(0, s * -.1, 0))
        # ------------ forearm
        group('fore_' + nm, EL); motor(EL + Vector((s * .016, 0, 0)), .031, .034, M, s); motor(EL - Vector((s * .018, 0, 0)), .027, .03, M, -s); cyl(.02, .05, EL, M.mach, rot=SIDE, n=26); Cast().strut([EL + Vector((0, -.004, -.01)), q((0.284, 0, 1.27))], .03, .02).strut([q((0.284, .0, 1.272)), q((0.304, -.002, 1.245)), q((0.306, -.008, 1.2))], .012, .018).strut([q((0.284, 0, 1.272)), q((0.270, -.002, 1.245)), q((0.270, -.006, 1.215))], .012, .018).make(M.cast, .0021, 1035)
        tube([EL + Vector((s * .02, .018, .014)), q((0.314, .03, 1.318)), q((0.326, .024, 1.288)), q((0.320, .008, 1.25)), q((0.308, -.004, 1.235))], .0062, M.cast, res=5, n=10); block(q((0.308, -.008, 1.222)), (.024, .028, .036), M, m=M.cast)
        box((.02, .022, .05), q((0.272, -.006, 1.215)), M.cast, bevel=.004, seg=3); rod(q((0.272, -.008, 1.2)), q((0.282, -.02, 1.1)), .0072, M.disc, n=16); Cast().strut([q((0.308, -.008, 1.21)), q((0.306, -.02, 1.11))], .0125, .018).make(M.cast, .0021, 299); rod(q((0.290, .004, 1.25)), q((0.294, -.014, 1.1)), .0055, M.mach, n=12); wire([q((0.286, .012, 1.28)), q((0.296, .012, 1.2)), q((0.288, -.006, 1.1))], .0046, M.red); wire([q((0.280, .012, 1.28)), q((0.282, .014, 1.19)), q((0.298, -.002, 1.1))], .0036, M.cable)
        block(q((0.294, -.018, 1.098)), (.054, .046, .05), M); [rod(q((0.294 + d, -.02, 1.08)), q((0.294 + d, -.022, 1.045)), .0068, M.dark, n=14) for d in (-.01, .01)]; Cast().pad(q((0.294, -.021, 1.055)), (.044, .036, .015)).make(M.cast, .0021, 345)
        # ------------ hand: slotted palm, four fingers, thumb. Back of the hand faces outwards
        group('hand_' + nm, WR); W = lambda x, y, z: q((.294 + x, -.024 + y, z)); cyl(.0125, .022, W(0, 0, 1.035), M.mach, n=18)
        Cast().strut([W(.006, -.018, 1.025), W(.006, -.03, .945)], .0115, .0095, out).strut([W(.006, .016, 1.025), W(.006, .026, .945)], .0115, .0095, out).strut([W(.006, -.02, 1.024), W(.006, .018, 1.024)], .016, .011, out).strut([W(.006, -.031, .948), W(.006, .028, .948)], .016, .011, out).strut([W(.006, -.001, 1.02), W(.006, -.002, .95)], .007, .009, out).make(M.cast, .0021, 1265, 2); box((.01, .034, .05), W(-.004, -.001, .985), M.dark, bevel=.003); bolt([W(.0125, y, 1.018) for y in (-.014, .013)], M, d=out, r=.0032)
        for i in range(4):
            y = -.03 + i * .0193; L = (.93, 1.04, 1., .84)[i]; p = [W(.004, y, .94), W(.0015, y * 1.06, .94 - .042 * L), W(-.01, y * 1.08, .94 - .072 * L), W(-.028, y * 1.08, .94 - .094 * L)]; cyl(.0068, .0135, p[0], M.disc, rot=FWD, n=16, bevel=.001)
            for k in range(3): a, b_ = p[k], p[k + 1]; d = b_ - a; rod(a + d * .12, a + d * .88, .0056 - k * .0006, M.cast, n=12, bevel=.0012); box((.0104 - k * .001, .0112 - k * .001, d.length * .55), a.lerp(b_, .5), M.cast, rot=d.to_track_quat('Z', 'Y').to_euler(), bevel=.0018, seg=1); k < 2 and sphere(.0064 - k * .0006, b_, M.disc, n=8)
            sphere(.0052, p[3], M.cast, scale=(1, 1, 1.25), n=8)
        p = [W(.0, -.026, 1.012), W(-.008, -.05, .986), W(-.018, -.062, .95), W(-.03, -.064, .918)]; sphere(.0085, p[0], M.disc, n=14)
        for k in range(3): a, b_ = p[k], p[k + 1]; d = b_ - a; rod(a + d * .1, a + d * .9, .0066 - k * .0006, M.cast, n=12, bevel=.0012); box((.012 - k * .001, .0122 - k * .001, d.length * .55), a.lerp(b_, .5), M.cast, rot=d.to_track_quat('Z', 'Y').to_euler(), bevel=.0018, seg=1); sphere(.0072 - k * .0007, b_, M.disc if k < 2 else M.cast, n=8)
        # ------------ thigh: one long slotted loop
        group('leg_' + nm, HP); motor(HP + Vector((s * .004, 0, 0)), .047, .044, M, s); Cast(1.02).disc(HP - Vector((s * .006, 0, 0)), .046, .024).strut([HP + Vector((-s * .004, 0, -.01)), q((0.136, 0, 1.035))], .062, .026, (0, -1, 0)).strut([q((0.099, -.002, 1.035)), q((0.173, -.002, 1.035))], .03, .034).strut([q((0.171, -.002, 1.03)), q((0.183, -.008, .965)), q((0.180, -.01, .9)), q((0.167, -.006, .835)), q((0.160, -.004, .79))], .0155, .03, res=4).strut([q((0.102, -.002, 1.03)), q((0.100, -.006, .95)), q((0.106, -.008, .88)), q((0.118, -.004, .82)), q((0.122, -.004, .79))], .0145, .03, res=4).strut([q((0.118, -.005, .822)), q((0.167, -.005, .822))], .017, .03).strut([q((0.122, -.004, .782)), q((0.162, -.004, .782))], .02, .03).make(M.cast, .0021, 4830)
        ram(q((0.132, -.004, 1.03)), q((0.142, -.006, .825)), .0098, M, .55); ram(q((0.153, .008, 1.02)), q((0.153, .004, .825)), .0068, M, .35); wire([q((0.118, .016, 1.05)), q((0.120, .018, .95)), q((0.132, .016, .85)), q((0.134, .012, .77))], .0052, M.red); wire([q((0.157, -.014, 1.02)), q((0.163, -.016, .93)), q((0.149, -.014, .82))], .004, M.cable); bolt([q((x, -.02, 1.037)) for x in (.108, .156)] + [q((x, -.021, .784)) for x in (.124, .15)] + [q((0.180, -.0255, .93))], M, r=.0042); cyl(.011, .05, q((0.142, .004, .775)), M.dark, n=18); Cast().strut([q((0.099, -.014, .925)), q((0.180, -.018, .925))], .015, .014).make(M.cast, .0021, 229) if s > 0 else None
        # ------------ shin: front rail, bowed rear rail, clamps
        group('shin_' + nm, KN); motor(KN + Vector((s * .02, 0, 0)), .037, .04, M, s); motor(KN - Vector((s * .02, 0, 0)), .034, .034, M, -s); cyl(.025, .06, KN, M.mach, rot=SIDE, n=28); Cast().strut([KN + Vector((0, -.026, .018)), KN + Vector((0, -.032, -.014)), KN + Vector((0, -.018, -.03))], .034, .016, (0, -1, 0)).make(M.clamp, .0021, 575); bolt([KN + Vector((x, -.0435, .004)) for x in (-.017, .017)], M, r=.0042)
        Cast(1.05).strut([KN + Vector((0, 0, -.02)), q((.139, -.004, .68))], .036, .03).strut([q((.118, -.006, .668)), q((.162, -.006, .668))], .02, .034).strut([q((.158, -.01, .665)), q((.161, -.018, .56)), q((.156, -.01, .42)), q((.154, .0, .236))], .0145, .026, res=4).strut([q((.121, -.006, .665)), q((.111, .012, .6)), q((.11, .018, .54)), q((.121, .006, .44)), q((.127, .004, .236))], .013, .024, res=4).strut([q((.139, .012, .67)), q((.139, .045, .625)), q((.139, .058, .56)), q((.139, .044, .48)), q((.14, .022, .42))], .0125, .018, (1, 0, 0), res=4).strut([q((.126, .003, .275)), q((.155, .0, .275))], .02, .032).make(M.cast, .0021, 4830)
        block(q((.112, .006, .566)), (.022, .046, .066), M, rot=(.05, 0, 0)); Cast().strut([q((.108, -.012, .548)), q((.16, -.028, .548))], .0135, .014).make(M.clamp, .0021, 299); block(q((.141, .0, .35)), (.056, .046, .042), M); block(q((.141, .004, .232)), (.052, .05, .03), M, m=M.cast); ram(q((.142, .0, .665)), q((.142, .004, .26)), .0085, M, .6); rod(q((.132, .014, .66)), q((.136, .016, .26)), .0052, M.disc, n=10); wire([KN + Vector((-s * .006, .024, .03)), q((.13, .03, .68)), q((.136, -.008, .6)), q((.13, .012, .5)), q((.134, .016, .38))], .0055, M.red); wire([q((.15, .024, .7)), q((.15, .02, .6)), q((.147, .014, .45)), q((.147, .016, .27))], .0045, M.cable); cyl(.014, .045, q((.142, .008, .205)), M.mach, n=20); bolt([q((x, -.0165, .276)) for x in (.13, .151)], M, r=.0038)
        # ------------ foot: open toe block, ankle fork, heel
        group('foot_' + nm, AN); motor(AN + Vector((s * .02, 0, 0)), .034, .036, M, s); motor(AN - Vector((s * .02, 0, 0)), .031, .032, M, -s); cyl(.02, .06, AN, M.mach, rot=SIDE, n=26); f = lambda x, y, z: q((.142 + x, y, z))
        c = Cast(1.05).strut([f(0, .008, .165), f(0, -.03, .115)], .032, .028, (0, -1, .6)).pad(f(0, -.145, .012), (.09, .105, .018)).strut([f(-.041, -.195, .014), f(.041, -.195, .014)], .03, .022, (0, 0, 1)).strut([f(0, -.055, .082), f(0, -.1, .05), f(0, -.175, .034)], .011, .022, (0, -.5, 1)).strut([f(-.042, -.1, .028), f(.042, -.1, .028)], .018, .018, (0, 0, 1)) # toe block
        for k in (-1, 1): c.strut([f(k * .012, -.018, .128), f(k * .022, -.06, .078), f(k * .034, -.095, .05), f(k * .04, -.175, .03)], .0125, .024, (0, -.5, 1)); c.strut([f(k * .016, .01, .13), f(k * .02, .04, .07), f(k * .022, .062, .03)], .015, .013, (k, 0, 0)).strut([f(k * .022, .055, .03), f(k * .03, -.02, .035), f(k * .034, -.1, .028)], .014, .013, (k, 0, 0))
        c.pad(f(0, .068, .02), (.062, .038, .034)).cut(f(0, .035, .062), .011, .1).make(M.cast, .0021, 4830); ram(f(0, .03, .14), f(0, -.07, .045), .0065, M, .5); [ram(f(k * .012, .038, .125), f(k * .014, .06, .04), .005, M, .5) for k in (-1, 1)]; box((.083, .1, .008), f(0, -.148, .004), M.dark, bevel=.002); box((.058, .034, .006), f(0, .068, .003), M.dark, bevel=.0015); bolt([f(k * .03, -.19, .0265) for k in (-1, 1)], M, d=(0, -.1, 1), r=.0042); bolt([f(k * .0315, .068, .022) for k in (-1, 1)], M, d=(s, 0, 0), r=.0045); wire([f(.01, .03, .21), f(.02, .045, .15), f(.018, .03, .08)], .004, M.cable)

def pose(d):
    """d: {group: (rx, ry)} in degrees, turning each limb and everything beyond it about its joint."""
    kids = dict(arm=('arm', 'fore', 'hand'), fore=('fore', 'hand'), hand=('hand',), leg=('leg', 'shin', 'foot'), shin=('shin', 'foot'), foot=('foot',)); T = {}
    for limb in ('arm', 'fore', 'hand', 'leg', 'shin', 'foot'):
        for nm, s in (('l', -1), ('r', 1)):
            r = d.get(f'{limb}_{nm}')
            if not r: continue
            up = T.get(f'{limb}_{nm}', Matrix()); p = up @ X(s)(J[limb]); m = Matrix.Translation(p) @ Euler(tuple(math.radians(v) for v in r)).to_matrix().to_4x4() @ Matrix.Translation(-p)
            for k in kids[limb]: T[f'{k}_{nm}'] = m @ T.get(f'{k}_{nm}', Matrix())
    bpy.context.view_layer.update()
    for g, m in T.items():
        for o in GROUPS[g]['obs']: o.matrix_world = m @ o.matrix_world

def preview(path, yaw=40, w=640, h=960, samples=24):
    pose({'arm_l': (4, 7, 0), 'fore_l': (-10, -4, 0), 'arm_r': (10, -9, 0), 'fore_r': (-26, -3, 0), 'leg_l': (-3, 3.5, 0), 'shin_l': (4, 0, 0), 'leg_r': (-4, -3, 0), 'shin_r': (8, 0, 0), 'foot_r': (-4, 3, 0), 'foot_l': (-1, -3.5, 0)})
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = False; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.filepath = path; wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.02, .021, .022, 1); bg.inputs[1].default_value = .55
    a = math.radians(-yaw); C = Vector((math.sin(a) * 6.2, -math.cos(a) * 6.2, 1.02)); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = 2 * math.atan(1536 / 742 / 2 / 6.2); cam.location = C; cam.rotation_euler = (Vector((0, 0, .97)) - C).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(cam); sc.camera = cam; rt = Vector((math.cos(a), math.sin(a), 0)); cam.location += rt * .0
    def area(p, e, s, c): l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = s; l.color = c; o = bpy.data.objects.new('l', l); o.location = p; o.rotation_euler = (Vector((0, 0, 1.1)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    f = (C - Vector((0, 0, 1))).normalized(); area(f * 3.2 - rt * 2.2 + Vector((0, 0, 2.6)), 190, 1.6, (1, .8, .6)); area(f * 2 + rt * 3 + Vector((0, 0, 1.4)), 45, 2, (.85, .9, 1)); area(-f * 2.5 - rt * 1.5 + Vector((0, 0, 2.)), 130, 1, (1, .55, .28))
    bm = bmesh.new(); bmesh.ops.create_grid(bm, size=8); m = bpy.data.materials.new('fl'); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (.028, .025, .022, 1); me = bpy.data.meshes.new('f'); bm.to_mesh(me); bm.free(); me.materials.append(m); sc.collection.objects.link(bpy.data.objects.new('f', me)); bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
    reset(71); M = metals(); build(M)
    if len(sys.argv) > 2 and sys.argv[1] == 'prev': preview(sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 40, *(int(v) for v in sys.argv[4:7]))
    else: done('bot')
