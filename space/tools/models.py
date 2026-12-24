# Builds every model in the game with Blender's Python module and packs them into models.js.
#   pip install bpy     (Python 3.13)     then     python tools/models.py
# Game axes: y up, one unit is about a street block. Ships fly towards -z; troops, boats and aircraft face +z.
import bpy, bmesh, math, random, json, sys, os, base64, struct
from mathutils import Vector as V, Matrix, Euler
from mathutils.bvhtree import BVHTree
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__))
NONE, TINT, GLOW, WALL = 0, 1, 2, 3
def rgb(h): h = h.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) == 3 else h; return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
HULL, DK, STEEL, STONE, WOOD, WHITE, ROOF, THATCH, CYAN, GLASS, DARK = '#aeb6c2', '#4b525e', '#8d98a6', '#b9ad9c', '#7a5638', '#e9e6e2', '#a4503a', '#b8954f', '#8feaff', '#ffd9a0', '#3c424d'

class M:
    def __init__(s, seed=1, ground=True): s.bm = bmesh.new(); s.pal = []; s.key = {}; s.r = random.Random(seed); s.ground = ground
    def mat(s, c, f=NONE, g=1.0, k=1.0):
        q = (c, f, g, round(k, 2))
        if q not in s.key: s.key[q] = len(s.pal); s.pal.append((tuple(min(1, x * k) for x in rgb(c)), f, g))
        return s.key[q]
    def done(s, b, m, c, f, g, bev=0, seg=1, edge=1.22):
        i = s.mat(c, f, g)
        for x in b.faces: x.material_index = i
        if bev:
            e = [x for x in b.edges if len(x.link_faces) == 2 and x.calc_face_angle(0) > .6]
            r = bmesh.ops.bevel(b, geom=e, offset=bev, segments=seg, affect='EDGES', clamp_overlap=True, profile=.6)
            if f == NONE or f == WALL:
                j = s.mat(c, NONE, g, edge)
                for x in r['faces']: x.material_index = j
        b.transform(m); s.take(b)
    def take(s, b):
        me = bpy.data.meshes.new('t'); b.to_mesh(me); b.free(); s.bm.from_mesh(me); bpy.data.meshes.remove(me)
    def at(s, x, y, z, rx=0, ry=0, rz=0): return Matrix.Translation((x, y, z)) @ Euler((rx, ry, rz), 'XYZ').to_matrix().to_4x4()
    def box(s, x, y, z, w, h, d, c, f=NONE, g=1, bev=.12, top=(1, 1), rot=(0, 0, 0), shift=0):
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
        for v in b.verts:
            if v.co.y > 0: v.co.x *= top[0]; v.co.z = v.co.z * top[1] + shift
            v.co = V((v.co.x * w, v.co.y * h, v.co.z * d))
        s.done(b, s.at(x, y, z, *rot), c, f, g, bev * min(w, h, d) if bev else 0)
    def cyl(s, x, y, z, r1, r2, h, c, n=16, f=NONE, g=1, bev=.1, rot=(0, 0, 0), sq=(1, 1)):
        b = bmesh.new(); bmesh.ops.create_cone(b, cap_ends=True, segments=n, radius1=r1, radius2=max(r2, 1e-4), depth=h)
        b.transform(Matrix.Rotation(-math.pi / 2, 4, 'X')); b.transform(Matrix.Diagonal((sq[0], 1, sq[1], 1)))
        if r2 < 1e-3: bmesh.ops.remove_doubles(b, verts=b.verts, dist=2e-4)
        s.done(b, s.at(x, y, z, *rot), c, f, g, bev * min(r1, h) if bev and r2 > 1e-3 else 0)
    def ball(s, x, y, z, w, h, d, c, f=NONE, g=1, n=14, cut=None):
        b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=n, v_segments=max(6, n * 2 // 3), radius=.5); b.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
        if cut is not None: bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, cut, 0), plane_no=(0, 1, 0), clear_inner=True)
        b.transform(Matrix.Diagonal((w, h, d, 1))); s.done(b, s.at(x, y, z), c, f, g)
    def ring(s, x, y, z, r, t, c, f=NONE, g=1, n=40, m=8, rot=(0, 0, 0), flat=1):
        b = bmesh.new(); vs = [[b.verts.new(((r + t * math.cos(j / m * 6.2832)) * math.cos(i / n * 6.2832), t * flat * math.sin(j / m * 6.2832), (r + t * math.cos(j / m * 6.2832)) * math.sin(i / n * 6.2832))) for j in range(m)] for i in range(n)]
        for i in range(n):
            for j in range(m): b.faces.new((vs[i][j], vs[i][(j + 1) % m], vs[(i + 1) % n][(j + 1) % m], vs[(i + 1) % n][j]))
        bmesh.ops.recalc_face_normals(b, faces=b.faces); s.done(b, s.at(x, y, z, *rot), c, f, g)
    def gable(s, x, y, z, w, h, d, c, over=.08, ry=0, wall=None): # ridge along z; optional gable-end colour
        b = bmesh.new(); a = w / 2 + over; e = d / 2 + over; t = .06
        P = [(-a, 0, -e), (0, h, -e), (a, 0, -e), (a - .02, -t, -e), (0, h - t * 1.4, -e), (-a + .02, -t, -e)]; A = [b.verts.new(p) for p in P]; B = [b.verts.new((p[0], p[1], -p[2])) for p in P]
        for i in range(6): b.faces.new((A[i], A[(i + 1) % 6], B[(i + 1) % 6], B[i]))
        for q in (A, B): b.faces.new((q[0], q[1], q[4], q[5])); b.faces.new((q[1], q[2], q[3], q[4]))
        bmesh.ops.recalc_face_normals(b, faces=b.faces); s.done(b, s.at(x, y, z, 0, ry), c, NONE, 1)
        if wall:
            b = bmesh.new(); k = h * .97; q = d / 2 - .01; t = [[b.verts.new((sx * w / 2, 0, zz)) for sx in (-1, 1)] + [b.verts.new((0, k, zz))] for zz in (-q, q)]
            b.faces.new(t[0]); b.faces.new(t[1]); b.normal_update(); bmesh.ops.recalc_face_normals(b, faces=b.faces); s.done(b, s.at(x, y, z, 0, ry), wall, NONE, 1)
    def hip(s, x, y, z, w, h, d, c, over=.07, ridge=.0, bev=0): s.box(x, y + h / 2, z, w + over * 2, h, d + over * 2, c, bev=0, top=(max(ridge, .01), .01 if d <= w else .5)); s.box(x, y - .02, z, w + over * 2, .05, d + over * 2, c, bev=0)
    def dome(s, x, y, z, r, c, h=1, f=NONE, n=18, tip=None):
        s.ball(x, y, z, r * 2, r * 2 * h, r * 2, c, f, n=n, cut=0)
        if tip: s.cyl(x, y + r * h + .1, z, .03, .01, .26, tip, 6, bev=0); s.ball(x, y + r * h + .06, z, .1, .1, .1, tip, n=6)
    def columns(s, pts, y, h, r, c=WHITE):
        for x, z in pts: s.cyl(x, y + h / 2, z, r, r * .84, h, c, 10, bev=0); s.box(x, y + h - .02, z, r * 2.7, .05, r * 2.7, c, bev=0); s.box(x, y + .02, z, r * 2.7, .05, r * 2.7, c, bev=0)
    # A hull drawn through cross-sections (z, half width, half height, centre y, chamfer), then plated: faces are inset, sunk, raised and tinted at random.
    def hull(s, secs, c=HULL, cuts=2, amt=.55, deep=.03, belly=DK):
        b = bmesh.new(); L = []
        for z, w, h, y, k in secs:
            k = min(k, .95); P = [(w, h * (1 - k)), (w * (1 - k * .8), h), (-w * (1 - k * .8), h), (-w, h * (1 - k)), (-w, -h * (1 - k)), (-w * (1 - k), -h), (w * (1 - k), -h), (w, -h * (1 - k))]; L.append([b.verts.new((p[0], p[1] + y, z)) for p in P])
        for A, B in zip(L, L[1:]):
            for i in range(8): b.faces.new((A[i], A[(i + 1) % 8], B[(i + 1) % 8], B[i]))
        b.faces.new(L[0][::-1]); b.faces.new(L[-1]); bmesh.ops.recalc_face_normals(b, faces=b.faces)
        for x in b.faces: x.material_index = s.mat(belly if x.normal.y < -.5 else c)
        size = max(abs(q[0]) for q in secs)
        for _ in range(cuts): bmesh.ops.subdivide_edges(b, edges=[e for e in b.edges if e.calc_length() > size * .2], cuts=1, use_grid_fill=True)
        s.plate(b, c, amt, deep, belly); s.take(b)
    def plate(s, b, c, amt, deep, belly=DK):
        r = s.r; F = [f for f in b.faces if f.calc_area() > deep * deep * 6]; r.shuffle(F)
        for f in F[:int(len(F) * amt)]:
            if not f.is_valid: continue
            under = f.normal.y < -.5; k = r.choice([.72, .82, .9, 1.08, 1.16]); side = math.sqrt(f.calc_area())
            q = bmesh.ops.inset_individual(b, faces=[f], thickness=min(side * .16, deep * 1.3), depth=r.choice([-1, -.5, .5, .8, 1.3]) * deep * .6); f.material_index = s.mat(belly if under else c, NONE, 1, k)
            if r.random() < .3 and side > deep * 4:
                n = bmesh.ops.inset_individual(b, faces=[f], thickness=side * .14, depth=deep * r.choice([.6, 1, 1.5])); f.material_index = s.mat(r.choice([DK, c, STEEL]), NONE, 1, k)
        for f in b.faces:
            if f.material_index in (s.key.get((c, NONE, 1.0, 1.0), -1), s.key.get((c, NONE, 1, 1.0), -1)): f.material_index = s.mat(c, NONE, 1, r.choice([.9, .96, 1, 1.05]))
    def greeble(s, n, w, y, z0, z1, c=(DK, STEEL, HULL), x0=0, top=1): # small machinery strewn along a deck
        for _ in range(n):
            a, b, h = s.r.uniform(.03, .11), s.r.uniform(.04, .18), s.r.uniform(.02, .07); s.box(x0 + s.r.uniform(-w, w), y + h / 2 * top, s.r.uniform(z0, z1), a, h, b, s.r.choice(c), bev=.15)
    def engine(s, x, y, z, r, l=.22, c=CYAN):
        s.cyl(x, y, z, r * .82, r, l, DK, 14, rot=(math.pi / 2, 0, 0)); s.ring(x, y, z + l * .5, r * .94, r * .1, STEEL, n=14, m=5, rot=(math.pi / 2, 0, 0)); s.cyl(x, y, z + l * .5 + .004, r * .8, r * .8, .02, c, 14, GLOW, 1.6, bev=0, rot=(math.pi / 2, 0, 0))
    def turret(s, x, y, z, r=.1, up=1, n=2):
        s.cyl(x, y + .03 * up, z, r, r * .9, .06, DK, 12); s.box(x, y + .08 * up, z, r * 1.5, .08, r * 1.7, HULL, top=(.75, .7), bev=.15)
        for i in range(n): o = (i - (n - 1) / 2) * r * .6; s.cyl(x + o, y + .09 * up, z - r * 2, .016, .014, r * 2.6, DARK, 7, bev=0, rot=(math.pi / 2, 0, 0))
    def windows(s, x, y, z, w, n=8, face=-1, h=.022, c=GLASS): # a lit strip on the bridge
        for i in range(n): s.box(x + (i - (n - 1) / 2) * w / n, y, z, w / n * .62, h, .012, c, GLOW, 1.2, bev=0)

# ---------------- ships ----------------
def ships():
    S = {}
    m = S['s0'] = M(1, False); m.hull([(-1, .02, .02, -.02, .5), (-.55, .09, .07, 0, .5), (0, .15, .12, 0, .5), (.45, .13, .11, 0, .4), (.6, .11, .09, 0, .4)], cuts=1, deep=.014)
    m.ball(0, .1, -.18, .15, .15, .46, '#1d3142'); m.box(0, .2, .3, .06, .05, .4, DK)
    for q in (-1, 1):
        m.box(q * .43, -.01, .2, .68, .035, .56, HULL, top=(1, .8), bev=.2, rot=(0, q * .16, q * .05)); m.box(q * .4, .012, .36, .5, .03, .16, '#888', TINT, bev=0, rot=(0, q * .16, q * .05)); m.box(q * .75, .05, .28, .035, .26, .62, HULL, top=(.7, .55), shift=.1, bev=.2); m.box(q * .772, .08, .3, .02, .1, .34, '#888', TINT, bev=0)
        m.cyl(q * .5, -.04, -.18, .022, .016, .6, DARK, 7, bev=0, rot=(math.pi / 2, 0, 0)); m.engine(q * .17, 0, .56, .095, .26)
    m.engine(0, .02, .6, .1, .2)

    m = S['s1'] = M(2, False); m.hull([(-1.35, .05, .04, 0, .5), (-1, .2, .11, 0, .45), (-.3, .25, .17, 0, .35), (.5, .23, .17, 0, .35), (.85, .19, .15, 0, .3)], deep=.02); m.box(0, .19, .3, .22, .16, .62, HULL, top=(.8, .8)); m.box(0, .31, .22, .3, .08, .2, DK, top=(.85, .7)); m.windows(0, .32, .115, .26, 7); m.cyl(0, .46, .36, .01, .006, .28, STEEL, 6, bev=0); m.box(0, .175, -.42, .38, .02, .5, '#888', TINT, bev=0); m.turret(0, .17, -.7, .075); m.greeble(16, .16, .16, -.2, .8)
    for q in (-1, 1):
        m.box(q * .36, 0, .35, .22, .09, .34, HULL, bev=.15); m.hull([(-.35 + .2, .05, .05, 0, .5), (0, .1, .1, 0, .4), (.75, .1, .1, 0, .4), (.85, .08, .08, 0, .4)], cuts=1, deep=.012)
        for v in m.bm.verts[-1:]: pass
        m.box(q * .5, 0, .42, .2, .19, .84, HULL, bev=.22); m.box(q * .605, 0, .4, .012, .08, .6, '#888', TINT, bev=0); m.engine(q * .5, 0, .9, .1); m.box(q * .5, .11, .3, .08, .05, .4, DK)
    m.engine(0, 0, .92, .12)

    m = S['s2'] = M(3, False); m.hull([(-1.45, .03, .03, 0, .5), (-1.2, .13, .08, 0, .45), (-.6, .26, .15, 0, .35), (.2, .3, .2, 0, .3), (.8, .29, .19, 0, .3), (1.02, .22, .15, 0, .3)], deep=.022); m.hull([(-.5, .12, .05, .2, .4), (-.1, .17, .09, .24, .35), (.7, .16, .1, .25, .3), (.85, .12, .07, .24, .3)], cuts=1, deep=.016)
    m.box(0, .42, .5, .2, .2, .3, HULL, top=(.8, .8)); m.box(0, .55, .46, .42, .07, .16, HULL, top=(.9, .7)); m.windows(0, .55, .375, .36, 10); m.ball(-.12, .62, .52, .07, .07, .07, STEEL, n=8); m.ball(.12, .62, .52, .07, .07, .07, STEEL, n=8); m.cyl(0, .7, .52, .01, .005, .24, STEEL, 6, bev=0); m.box(0, .012, -.45, .56, .05, .9, '#888', TINT, bev=0, top=(.98, 1))
    for z in (-.85, -.55): m.turret(0, .13 if z < -.7 else .155, z, .08)
    for q in (-1, 1):
        m.box(q * .4, -.03, .5, .3, .08, .5, HULL, bev=.15); m.box(q * .52, -.05, .52, .24, .24, .94, HULL, bev=.2, top=(.85, .92)); m.box(q * .646, -.05, .5, .012, .09, .66, '#888', TINT, bev=0); m.engine(q * .52, -.05, 1.02, .115); m.greeble(9, .08, .07, .15, .9, x0=q * .52); m.turret(q * .24, .16, -.05, .05); m.engine(q * .13, .03, 1.06, .09)
    m.cyl(0, 0, -1.52, .035, .03, .3, DK, 10, rot=(math.pi / 2, 0, 0)); m.ball(0, 0, -1.68, .07, .07, .1, CYAN, GLOW, 1.4, n=8); m.greeble(20, .26, .15, 0, .95)

    m = S['s3'] = M(4, False); m.hull([(-1.1, .3, .06, -.06, .4), (-.9, .42, .1, -.06, .3), (0, .47, .15, -.07, .25), (.8, .46, .15, -.07, .25), (1.02, .38, .12, -.06, .25)], deep=.024); m.box(0, .1, -.04, .86, .05, 2.08, DK, bev=.3); m.box(-.06, .13, -.08, .62, .012, 1.92, '#2c3138', bev=0)
    for z in [i * .19 - .95 for i in range(11)]: m.box(-.06, .14, z, .02, .008, .1, '#ffe6b0', GLOW, 1, bev=0)
    for q in (-.35, .23):
        for z in [i * .13 - 1 for i in range(15)]: m.box(q, .142, z, .014, .01, .03, CYAN if q < 0 else '#ff9a5a', GLOW, 1.3, bev=0)
    m.box(.44, .27, .3, .2, .3, .52, HULL, top=(.8, .85)); m.box(.44, .46, .24, .27, .09, .26, HULL, top=(.9, .75)); m.windows(.44, .465, .105, .24, 7); m.box(.44, .56, .34, .1, .12, .12, DK); m.cyl(.44, .72, .34, .012, .006, .3, STEEL, 6, bev=0); m.box(.44, .7, .34, .16, .05, .02, STEEL, bev=0); m.box(0, -.04, -1.11, .5, .07, .02, CYAN, GLOW, 1.2, bev=0)
    for q in (-1, 1):
        m.box(q * .52, -.02, -.02, .1, .2, 1.7, '#888', TINT, bev=.15)
        for z in (-.6, -.2, .2, .6): m.box(q * .575, -.03, z, .02, .11, .24, '#20262e', bev=0); m.box(q * .588, .03, z, .006, .012, .22, GLASS, GLOW, 1, bev=0)
        m.engine(q * .29, -.05, 1.06, .11); m.turret(q * .5, .1, -.85, .045)
    m.engine(0, -.05, 1.06, .12); m.greeble(18, .4, -.24, -.7, .9, top=-1)
    for x, z in ((-.2, -.5), (-.2, -.15), (.08, .2), (-.2, .55), (.08, -.35)): m.box(x, .155, z, .05, .03, .14, HULL, bev=.2, top=(.5, .4)); m.box(x, .15, z + .02, .16, .012, .06, '#888', TINT, bev=0)

    m = S['s4'] = M(5, False); m.hull([(-1.5, .05, .05, 0, .5), (-1.25, .2, .12, 0, .45), (-.6, .38, .21, 0, .35), (.2, .42, .25, 0, .3), (.8, .4, .24, 0, .3), (1.02, .3, .2, 0, .3)], cuts=2, deep=.026); m.hull([(-.85, .14, .04, .23, .4), (-.4, .24, .08, .27, .35), (.7, .24, .1, .3, .3), (.9, .18, .08, .28, .3)], cuts=1, deep=.018); m.hull([(.05, .12, .05, .42, .4), (.25, .17, .1, .46, .3), (.75, .16, .1, .47, .3), (.85, .1, .06, .45, .3)], cuts=1, deep=.016)
    m.box(0, .64, .5, .2, .2, .26, HULL, top=(.75, .8)); m.box(0, .77, .47, .52, .08, .18, HULL, top=(.92, .7)); m.windows(0, .775, .375, .46, 12); m.windows(0, .68, .366, .16, 4)
    for q in (-1, 1):
        m.ball(q * .16, .85, .52, .08, .08, .08, STEEL, n=8); m.box(q * .56, -.02, .45, .3, .3, 1.08, HULL, bev=.18, top=(.86, .94)); m.box(q * .716, -.02, .42, .012, .12, .8, '#888', TINT, bev=0); m.greeble(12, .1, .13, .02, .9, x0=q * .56); m.engine(q * .56, -.02, 1.02, .14); m.engine(q * .19, 0, 1.06, .13)
        for z in (-.75, -.42, -.05): m.turret(q * .27, .17 if z < -.6 else .2, z, .05)
        for z in (-.3, 0, .3, .6): m.box(q * .43, 0, z, .05, .06, .1, DARK, bev=0); m.cyl(q * .48, 0, z, .012, .012, .12, STEEL, 6, bev=0, rot=(0, 0, math.pi / 2))
    m.box(0, .005, -.6, .8, .045, .85, '#888', TINT, bev=0, top=(1, 1))
    for z in (-.95, -.6, -.22): m.turret(0, .19 if z < -.8 else .29 + (z > -.4) * .05, z, .115)
    m.greeble(26, .2, .37, -.1, .85); m.greeble(20, .3, -.23, -.6, .9, top=-1)

    m = S['s5'] = M(6, False); m.hull([(-1.5, .1, .1, 0, .5), (-1.1, .28, .24, 0, .45), (-.4, .4, .32, 0, .4), (.5, .46, .36, 0, .35), (.95, .4, .32, 0, .3)], cuts=2, deep=.03); m.ring(0, 0, -.55, .86, .085, HULL, rot=(math.pi / 2, 0, 0), n=48, m=8, flat=1.7); m.ring(0, 0, -.55, .955, .02, '#888', TINT, rot=(math.pi / 2, 0, 0), n=48, m=4, flat=5); m.ring(0, 0, -.55, .765, .018, '#c9a0ff', GLOW, 1.5, rot=(math.pi / 2, 0, 0), n=48, m=5)
    for i in range(16): a = i / 16 * 6.2832; m.box(math.cos(a) * .9, math.sin(a) * .9, -.55, .13, .09, .4 if i % 2 else .3, DK if i % 2 else HULL, bev=.15, rot=(0, 0, a))
    for i in range(4): a = i / 4 * 6.2832 + .785; m.box(math.cos(a) * .55, math.sin(a) * .55, -.55, .56, .09, .16, HULL, bev=.2, rot=(0, 0, a)); m.box(math.cos(a) * .55, math.sin(a) * .55, -.46, .5, .03, .03, '#c9a0ff', GLOW, 1.2, bev=0, rot=(0, 0, a))
    m.cyl(0, 0, -1.6, .12, .17, .5, DK, 14, rot=(math.pi / 2, 0, 0)); m.ball(0, 0, -1.84, .24, .24, .3, '#e2c8ff', GLOW, 1.7)
    for i in range(3): m.ring(0, 0, -1.45 - i * .13, .19 - i * .02, .022, STEEL, rot=(math.pi / 2, 0, 0), n=18, m=5)
    m.box(0, .46, .4, .32, .3, .52, HULL, top=(.75, .8)); m.box(0, .7, .36, .24, .2, .26, HULL, top=(.8, .8)); m.box(0, .84, .33, .56, .08, .2, HULL, top=(.92, .7)); m.windows(0, .845, .225, .5, 12); m.box(0, .33, -.1, .5, .05, .7, '#888', TINT, bev=.2)
    for x in (-.28, 0, .28):
        for y in (.13, -.15): m.engine(x, y, 1.0, .125)
    for q in (-1, 1):
        for z in (-.05, .3, .65): m.turret(q * .36, .28, z, .065)
        m.box(q * .5, -.12, .4, .16, .3, .9, HULL, bev=.2); m.box(q * .586, -.1, .4, .012, .1, .7, '#888', TINT, bev=0)
    m.greeble(34, .32, .34, -.1, .9); m.greeble(24, .34, -.34, -.4, .85, top=-1)

    m = S['s6'] = M(7, False); m.cyl(0, 0, 0, .3, .3, 1, HULL, 20, bev=.12); m.cyl(0, .62, 0, .22, .12, .3, HULL, 20); m.cyl(0, -.66, 0, .12, .24, .36, DK, 20); m.dome(0, .77, 0, .13, STEEL); m.cyl(0, 1.12, 0, .016, .006, .5, STEEL, 6, bev=0); m.ball(0, 1.38, 0, .07, .07, .07, '#ff6a4a', GLOW, 1.8, n=8); m.cyl(0, -1, 0, .03, .02, .4, STEEL, 8, bev=0)
    for y in (-.28, -.1, .1, .28): m.ring(0, y, 0, .303, .012, GLASS, GLOW, 1.1, n=40, m=4)
    m.ring(0, 0, 0, .95, .1, HULL, n=60, m=8, flat=.8); m.ring(0, 0, 0, 1.055, .02, '#888', TINT, n=60, m=4, flat=3.5); m.ring(0, .03, 0, .845, .012, GLASS, GLOW, 1.2, n=60, m=4)
    for i in range(24): a = i / 24 * 6.2832; m.box(math.cos(a) * .95, .06, math.sin(a) * .95, .17, .1, .12 if i % 3 else .2, HULL if i % 3 else DK, bev=.18, rot=(0, -a, 0)); m.box(math.cos(a) * .95, .125, math.sin(a) * .95, .05, .02, .05, GLASS, GLOW, 1, bev=0)
    for i in range(6): a = i / 6 * 6.2832; m.box(math.cos(a) * .58, 0, math.sin(a) * .58, .58, .07, .09, HULL, bev=.2, rot=(0, -a, 0)); m.box(math.cos(a) * .58, .045, math.sin(a) * .58, .5, .02, .025, '#888', TINT, bev=0, rot=(0, -a, 0))
    for i in range(3):
        a = i / 3 * 6.2832 + .5; m.box(math.cos(a) * 1.28, 0, math.sin(a) * 1.28, .5, .04, .05, STEEL, rot=(0, -a, 0))
        for q in (-1, 1): m.box(math.cos(a) * 1.4 - math.sin(a) * q * .22, 0, math.sin(a) * 1.4 + math.cos(a) * q * .22, .26, .012, .36, '#2a3f78', bev=0, rot=(0, -a, 0)); m.box(math.cos(a) * 1.4 - math.sin(a) * q * .22, .008, math.sin(a) * 1.4 + math.cos(a) * q * .22, .02, .012, .36, STEEL, bev=0, rot=(0, -a, 0))
    return S

# ---------------- houses, four forms for each of four eras ----------------
def houses():
    H = {}; new = lambda k: H.setdefault(k, M(hash_(k)))
    MUD, TIMBER, PLASTER, BRICK, SLATE = '#d6b684', '#6e4c30', '#f0e2c4', '#b8745a', '#55657a'
    m = new('h00'); m.cyl(0, .2, 0, .36, .33, .4, MUD, 12, bev=0); m.cyl(0, .62, 0, .56, 0, .6, THATCH, 12, bev=0); m.cyl(0, .42, 0, .5, .53, .06, '#96763a', 12, bev=0); m.box(0, .15, .35, .15, .28, .04, TIMBER, bev=0)
    m = new('h01'); m.box(0, .24, 0, .9, .48, .58, MUD, WALL, bev=.06); m.box(0, .5, 0, .96, .07, .64, '#a88a5c', bev=.2); m.box(-.2, .6, .1, .3, .16, .3, MUD, bev=.1)
    for x in (-.35, -.12, .12, .35): m.cyl(x, .46, 0, .025, .025, .76, TIMBER, 6, bev=0, rot=(math.pi / 2, 0, 0))
    m = new('h02'); m.box(0, .25, 0, .62, .5, .86, MUD, WALL, bev=.04); m.gable(0, .5, 0, .62, .42, .86, THATCH, .1, wall=MUD); m.box(.42, .12, .1, .2, .22, .4, TIMBER, bev=0)
    m = new('h03'); m.box(0, .16, 0, 1.1, .32, .5, '#9a7a52', bev=.06); m.gable(0, .3, 0, .56, .5, 1.12, THATCH, .1, ry=math.pi / 2, wall=TIMBER); m.box(.2, .7, 0, .1, .16, .1, STONE, bev=0)
    m = new('h10'); m.box(0, .34, 0, .66, .68, .9, PLASTER, WALL, bev=.04); m.gable(0, .68, 0, .66, .5, .9, ROOF, .09, wall=PLASTER); m.box(.18, 1.05, -.2, .13, .4, .13, STONE, bev=.1); m.box(-.42, .2, .1, .2, .4, .5, PLASTER, bev=.05); m.box(-.44, .43, .1, .3, .05, .58, '#8c4a36', bev=0, rot=(0, 0, .35))
    m = new('h11'); m.cyl(-.2, .6, 0, .28, .27, 1.2, STONE, 14, WALL, bev=0); m.cyl(-.2, 1.5, 0, .37, 0, .62, SLATE, 14, bev=0); m.box(.32, .3, 0, .62, .6, .52, PLASTER, WALL, bev=.04); m.gable(.32, .6, 0, .52, .38, .62, ROOF, .07, ry=math.pi / 2, wall=PLASTER)
    m = new('h12'); m.box(0, .3, 0, 1.06, .6, .56, '#cbb89a', WALL, bev=.04); m.gable(0, .6, 0, .56, .42, 1.06, '#8a4a36', .09, ry=math.pi / 2, wall='#cbb89a'); m.box(-.3, .95, .08, .13, .34, .13, '#6d5a4c', bev=.1); m.box(.24, .72, .2, .2, .22, .2, PLASTER, bev=0); m.gable(.24, .82, .2, .2, .14, .22, ROOF, .03)
    m = new('h13'); m.box(0, .45, 0, .58, .9, .58, '#c2a888', WALL, bev=.04); m.hip(0, .9, 0, .58, .4, .58, ROOF); m.box(0, .24, .58, .48, .48, .56, '#d6c6a8', WALL, bev=.04); m.gable(0, .48, .58, .48, .32, .56, ROOF, .07, wall='#d6c6a8'); m.box(.2, 1.1, .1, .1, .3, .1, STONE, bev=0)
    def roofkit(m, x, y, z, w, d, n=3):
        m.box(x, y + .02, z, w * 1.05, .06, d * 1.05, '#8b8782', bev=.2)
        for _ in range(n): m.box(x + m.r.uniform(-.3, .3) * w, y + .1, z + m.r.uniform(-.3, .3) * d, m.r.uniform(.1, .2), m.r.uniform(.08, .16), m.r.uniform(.1, .2), m.r.choice([STEEL, '#7a7670', DARK]), bev=.1)
    m = new('h20'); m.box(0, .8, 0, .7, 1.6, .7, '#cfc4b0', WALL, bev=.03); m.box(0, .07, 0, .76, .14, .76, '#6d6a68', bev=.1); roofkit(m, 0, 1.6, 0, .7, .7)
    m = new('h21'); m.box(0, .5, 0, .82, 1, .82, '#c9beb0', WALL, bev=.03); m.box(0, 1.45, 0, .6, .95, .6, '#c4c9cc', WALL, bev=.03); m.box(0, 2.25, 0, .42, .7, .42, '#d3d7da', WALL, bev=.03); m.box(0, 2.75, 0, .24, .34, .24, '#b9c0ca', WALL, bev=.05, top=(.6, .6)); m.cyl(0, 3.2, 0, .03, .008, .7, STEEL, 6, bev=0); m.box(0, 1, 0, .86, .06, .86, '#6d6a68', bev=.2); m.box(0, 1.94, 0, .64, .05, .64, '#6d6a68', bev=.2)
    m = new('h22'); m.box(0, .42, 0, 1.1, .84, .78, BRICK, WALL, bev=.03); roofkit(m, 0, .84, 0, 1.1, .78, 5); m.cyl(-.35, 1.2, .2, .07, .055, .6, '#7a4a3a', 10, bev=0)
    m = new('h23'); m.box(-.12, .62, 0, .5, 1.24, 1.1, '#dccdaf', WALL, bev=.03); m.box(.4, .36, .28, .56, .72, .5, '#dccdaf', WALL, bev=.03); roofkit(m, -.12, 1.24, 0, .5, 1.1); roofkit(m, .4, .72, .28, .56, .5, 1); m.box(.4, .03, -.28, .5, .05, .5, '#4f7a3c', bev=0)
    m = new('h30'); m.box(0, 1.7, 0, .74, 3.4, .74, '#d3dfea', WALL, bev=.05, top=(.62, .62)); m.box(0, .1, 0, .96, .2, .96, STEEL, bev=.2); m.cyl(0, 3.55, 0, .2, .02, .5, STEEL, 8, bev=0); m.ring(0, 2.5, 0, .4, .03, CYAN, GLOW, 1.2, n=20, m=4)
    m = new('h31'); m.dome(0, .02, 0, .62, '#dfe7ee', .8, n=20); m.ring(0, .08, 0, .64, .03, GLASS, GLOW, 1, n=24, m=4); m.cyl(.5, .5, .45, .16, .14, 1, '#aebccb', 14, WALL, bev=0); m.dome(.5, 1, .45, .16, STEEL, .6, n=12); m.box(-.4, .1, .6, .4, .2, .24, '#c9d4df', bev=.15)
    m = new('h32'); m.box(-.2, 1.2, 0, .3, 2.4, .7, '#b4c6d8', WALL, bev=.06, top=(1, .8)); m.box(.2, 1.7, 0, .3, 3.4, .7, '#dbe5ee', WALL, bev=.06, top=(1, .7)); m.box(0, 1.3, 0, .1, 2.4, .5, '#33485e', bev=0); m.box(0, .08, 0, .9, .16, .96, STEEL, bev=.2)
    for y in (.8, 1.6): m.box(0, y, 0, .74, .05, .3, '#dfe7ee', bev=.2)
    m = new('h33'); m.cyl(0, .9, 0, .46, .42, 1.8, '#cbd8e4', 18, WALL, bev=0); m.cyl(0, 1.84, 0, .54, .54, .1, '#e3e9ef', 20); m.cyl(0, 2.25, 0, .2, .18, .76, '#8fa3b8', 14, WALL, bev=0); m.dome(0, 2.62, 0, .2, '#dfe7ee', .7, n=12)
    for i in range(7): a = i * .9; m.ball(math.cos(a) * .37, 1.95, math.sin(a) * .37, .2, .18, .2, '#4f8a45', n=6)
    return H

# ---------------- trees ----------------
def trees():
    H = {}
    def crown(m, x, y, z, w, h, c, seed):
        b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=2, radius=.5); r = random.Random(seed); o = [V((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1))).normalized() for _ in range(9)]
        for v in b.verts: n = v.co.normalized(); v.co *= .82 + .34 * max(max(0, n.dot(q)) ** 7 for q in o); v.co = V((v.co.x * w, v.co.y * h, v.co.z * w))
        m.done(b, m.at(x, y, z), c, NONE, 1)
        for f in m.bm.faces[-80:]: f.material_index = m.mat(c, NONE, 1, .8 + .5 * max(0, f.normal.y) + m.r.uniform(-.08, .08))
    for k, (c, d) in enumerate([('#3c6a2a', '#4d7f33'), ('#456f28', '#5b8a36')]):
        m = H[f'tree{k}'] = M(30 + k); m.cyl(0, .16, 0, .05, .035, .32, WOOD, 6, bev=0); crown(m, 0, .55, 0, .82, .72, c, k + 1); crown(m, .2, .72, .12, .46, .42, d, k + 5)
    for n, c, e in (('fir', '#2a5232', '#37693f'), ('pine', '#4c6c5a', '#cfdce2')):
        m = H[n] = M(40); m.cyl(0, .1, 0, .04, .03, .2, WOOD, 5, bev=0)
        for i in range(4):
            b = bmesh.new(); R = .36 - i * .075; q = [b.verts.new((math.cos(a / 14 * 6.2832) * R * (1 if a % 2 else .66), -.05 * (a % 2), math.sin(a / 14 * 6.2832) * R * (1 if a % 2 else .66))) for a in range(14)]; t = b.verts.new((0, .36, 0))
            for a in range(14): b.faces.new((q[(a + 1) % 14], q[a], t))
            m.done(b, m.at(0, .22 + i * .23, 0, 0, i * .4), e if n == 'pine' and i % 2 else c, NONE, 1)
    m = H['palm'] = M(50)
    for i in range(4): m.cyl(.03 + .018 * i * i, .1 + i * .2, 0, .05 - i * .005, .045 - i * .005, .26, WOOD, 6, bev=0, rot=(0, 0, -.1 - i * .14))
    for i in range(9):
        a = i / 9 * 6.2832; b = bmesh.new(); P = [(0, 0), (.22, .1), (.42, .04), (.56, -.12)]; L = [(b.verts.new((x, y, -.07 * (1 - x))), b.verts.new((x, y + .03, 0)), b.verts.new((x, y, .07 * (1 - x)))) for x, y in P]
        for A, B in zip(L, L[1:]): b.faces.new((A[0], A[1], B[1], B[0])); b.faces.new((A[1], A[2], B[2], B[1]))
        m.done(b, m.at(.17, .86, 0, 0, a, (i % 3) * .14 - .1), '#3f7f35' if i % 2 else '#53933f', NONE, 1)
    return H

# ---------------- works, wonders and troops ----------------
def works():
    H = {}; new = lambda k, g=True: H.setdefault(k, M(hash_(k), g)); P2 = math.pi / 2
    def base(m, w, d, h=.12, c=STONE, n=2):
        for i in range(n): m.box(0, h * (i + .5), 0, w - i * .16, h, d - i * .16, c, bev=.12)
        return h * n
    def people_tent(m, x, z, c, tint=False): m.cyl(x, .5, z, .42, .0, .5, c, 8, TINT if tint else NONE, bev=0); m.cyl(x, .28, z, .03, .03, .56, WOOD, 6, bev=0); [m.cyl(x + a * .3, .16, z + b * .3, .02, .02, .34, WOOD, 5, bev=0) for a in (-1, 1) for b in (-1, 1)]; m.box(x, .1, z, .4, .16, .26, WOOD, bev=.1)
    # market
    for e in (0, 1):
        m = new(f'market{e}'); y = base(m, 2.2, 1.7, .06, STONE if e else '#a8926c', 1)
        for i, (x, z) in enumerate(((-.7, -.4), (0, -.45), (.7, -.35), (-.4, .42), (.45, .4))): people_tent(m, x, z, ['#c9543a', '#d8a13f', '#888', '#e6dcc4', '#3f7f8a'][i], i == 2)
        for i in range(14): m.box(m.r.uniform(-1, 1), .1, m.r.uniform(-.75, .75), .1, .1, .1, m.r.choice([WOOD, '#b0763a', '#7c8f3a']), bev=.1)
        if e: m.box(0, .45, -.0, .3, .9, .3, STONE, bev=.08); m.cyl(0, 1.05, 0, .3, 0, .4, SLATE_, 8, bev=0)
    for e in (2, 3):
        m = new(f'market{e}'); y = base(m, 2.4, 1.9, .08, STEEL, 2)
        if e == 2:
            m.box(0, .5, 0, 1.9, .7, 1.3, '#b9ad98', WALL, bev=.03)
            for x in (-.63, 0, .63): m.cyl(x, .84, 0, .32, .32, 1.34, '#9fc3cf', 16, bev=0, rot=(P2, 0, 0)); m.ring(x, .84, .68, .32, .03, STEEL, n=20, m=4, rot=(P2, 0, 0))
            m.box(0, 1.35, .5, .34, .7, .34, '#a87c62', WALL); m.hip(0, 1.7, .5, .34, .34, .34, '#5c6f86')
        else:
            for x, h, r in ((-.65, 1.5, .34), (0, 2.5, .4), (.65, 1.8, .34)): m.cyl(x, h / 2 + .1, 0, r, r * .8, h, '#b7c5d4', 20, WALL, bev=0); m.dome(x, h + .1, 0, r * .8, '#dfe7ee', .7); m.ring(x, h * .6, 0, r * 1.05, .025, '#ffd257', GLOW, 1.2, n=24, m=4)
            m.box(0, .3, .55, 1.7, .4, .5, '#33485e', bev=.1)
    # workshop / factory
    for e in (0, 1):
        m = new(f'shop{e}'); base(m, 2.1, 1.5, .06, '#8d7a62', 1); m.box(-.25, .42, 0, 1.3, .72, .95, WOOD if not e else '#cbb89a', WALL if e else NONE, bev=.03); m.gable(-.25, .78, 0, .95, .5, 1.3, '#6b4a32' if not e else ROOF, .1, ry=P2, wall=WOOD); m.box(.7, .7, -.25, .42, 1.4, .42, STONE, bev=.06, top=(.7, .7)); m.box(.7, .22, .02, .2, .24, .14, '#ff8a3c', GLOW, 1.6, bev=0)
        for i in range(8): m.cyl(.45 + (i % 4) * .13, .09 + (i // 4) * .11, .5, .055, .055, .5, WOOD, 7, bev=0, rot=(P2, 0, 0))
        if e: m.cyl(-1, .5, .1, .5, .5, .12, WOOD, 18, bev=0, rot=(0, 0, P2)); [m.box(-1, .5 + math.sin(a) * .47, .1 + math.cos(a) * .47, .2, .06, .14, '#5f4330', bev=0, rot=(-a, 0, 0)) for a in [i * .785 for i in range(8)]]
    for e in (2, 3):
        m = new(f'shop{e}'); base(m, 2.6, 1.9, .06, '#5d5f63', 1); c = BRICK_ if e == 2 else '#c9d4df'; m.box(-.2, .42, .1, 1.9, .74, 1.3, c, WALL, bev=.02)
        for i in range(4): m.box(-.9 + i * .47, .92, .1, .46, .3, 1.3, '#4a4f58' if e == 2 else '#8fa3b8', bev=0, top=(.12, 1), rot=(0, 0, 0)); m.box(-.8 + i * .47, .93, .1, .03, .2, 1.16, GLASS, GLOW, 1, bev=0, rot=(0, 0, .5))
        for i, x in enumerate((.9, 1.12)): m.cyl(x, 1.05, -.5 + i * .3, .13, .09, 2, '#8a5444' if e == 2 else WHITE, 14, bev=0); m.ring(x, 1.9, -.5 + i * .3, .1, .025, '#d8543c' if e == 2 else CYAN, NONE if e == 2 else GLOW, n=14, m=4)
        for x in (-.6, .1): m.cyl(x + .3, .28, .95, .16, .16, .5, STEEL, 14, bev=.1); m.dome(x + .3, .53, .95, .16, STEEL, .5, n=12)
        m.box(.95, .3, .5, .4, .5, .5, STEEL, bev=.08); m.cyl(.55, .75, .6, .04, .04, 1.1, DARK, 8, bev=0, rot=(0, 0, P2))
    # school
    for e in (0, 1):
        m = new(f'school{e}'); y = base(m, 2.3, 1.6, .08, WHITE, 3); m.box(0, y + .42, 0, 1.5, .84, .8, '#d9cdbb', bev=.03); m.columns([(x, z) for x in (-.9, -.54, -.18, .18, .54, .9) for z in (-.58, .58)] + [(q * .9, z) for q in (-1, 1) for z in (-.2, .2)], y, .84, .07); m.box(0, y + .9, 0, 2.05, .12, 1.4, WHITE, bev=.1); m.gable(0, y + .96, 0, 1.3, .36, 2, '#a8614a', .06, ry=P2, wall=WHITE)
        if e: m.dome(0, y + 1.2, 0, .36, '#5f8f94', 1, tip=GOLD)
    for e in (2, 3):
        m = new(f'school{e}'); y = base(m, 2.3, 1.7, .07, STONE if e == 2 else STEEL, 2)
        if e == 2:
            m.box(0, y + .45, 0, 2, .9, .7, '#b98a6c', WALL, bev=.02); [m.box(q * .85, y + .5, .3, .5, 1, .9, '#b98a6c', WALL, bev=.02) or m.hip(q * .85, y + 1, .3, .5, .3, .9, '#4f6072', ridge=.3) for q in (-1, 1)]; m.gable(0, y + .9, 0, .7, .34, 1.4, '#4f6072', .05, ry=P2); m.box(0, y + 1.1, .1, .42, 1, .42, '#d6c6a8', WALL, bev=.03); m.dome(0, y + 1.6, .1, .24, '#5f8f94', 1.1, tip=GOLD); m.columns([(x, .5) for x in (-.36, -.12, .12, .36)], y, .7, .05)
        else:
            m.dome(0, y, 0, .85, '#cfd8e2', .95, n=26); m.box(0, y + .6, .5, .2, .9, .7, '#22303e', bev=.05, rot=(-.5, 0, 0)); m.cyl(0, y + .75, .75, .1, .12, .7, WHITE, 12, rot=(.75, 0, 0)); m.ring(0, y + .1, 0, .92, .04, CYAN, GLOW, 1.2, n=40, m=5); [m.cyl(math.cos(a) * 1, y + .3, math.sin(a) * .75, .12, .1, .6, '#aebccb', 12, WALL, bev=0) or m.dome(math.cos(a) * 1, y + .6, math.sin(a) * .75, .1, WHITE, .8, n=10) for a in (.6, 2.5, 3.8, 5.6)]
    # temple
    for e in range(4):
        m = new(f'temple{e}')
        if e == 0:
            for i in range(9): a = i / 9 * 6.2832; m.box(math.cos(a) * .85, .4, math.sin(a) * .85, .26, .8 + (i % 3) * .1, .16, STONE, bev=.12, rot=(0, -a, .03)); i % 2 or m.box(math.cos(a + .35) * .85, .9, math.sin(a + .35) * .85, .2, .12, .72, STONE, bev=.15, rot=(0, -a - .35, 0))
            m.cyl(0, .06, 0, .4, .36, .12, STONE, 12); m.cyl(0, .3, 0, .13, 0, .4, '#ffb24a', 8, GLOW, 2, bev=0)
        elif e == 1:
            for i in range(5): m.box(0, .14 + i * .26, 0, 1.9 - i * .34, .26, 1.9 - i * .34, '#c8a878' if i % 2 else '#d6bb8c', bev=.06)
            m.box(0, .66, .86, .36, 1.4, .1, '#e2cda0', bev=0, rot=(-.58, 0, 0)); m.box(0, 1.6, 0, .44, .4, .44, WHITE, bev=.08); m.hip(0, 1.8, 0, .44, .3, .44, GOLD, over=.05)
        elif e == 2:
            y = base(m, 1.5, 2.3, .06, STONE, 1); m.box(0, .5, .1, .7, .9, 1.7, STONE, WALL, bev=.02); m.gable(0, .95, .1, .7, .5, 1.7, SLATE_, .05, wall=STONE)
            for q in (-1, 1): m.box(q * .3, .85, -.85, .34, 1.7, .34, STONE, WALL, bev=.03); m.cyl(q * .3, 2.05, -.85, .24, 0, .8, SLATE_, 8, bev=0); m.box(q * .52, .28, .1, .3, .5, 1.5, STONE, bev=.03); [m.box(q * .5, .5, z, .28, .06, .06, STONE, bev=0, rot=(0, 0, q * -.7)) for z in (-.4, 0, .4, .8)]
            m.cyl(0, 1.05, -.77, .17, .17, .03, '#ff9de0', 16, GLOW, 1.2, bev=0, rot=(P2, 0, 0))
        else:
            y = base(m, 1.9, 1.9, .08, STEEL, 2); m.box(0, 1.2, 0, .6, 2, .6, WHITE, bev=.08, top=(.35, .35)); [m.box(q * .45, .7, 0, .16, 1.2, .5, '#cfd8e2', bev=.15, rot=(0, 0, q * .22)) for q in (-1, 1)]; m.ring(0, 1.9, 0, .55, .04, '#e6c8ff', GLOW, 1.6, n=32, m=6); m.cyl(0, 2.6, 0, .16, 0, .5, '#e6c8ff', 6, GLOW, 1.5, bev=0); m.cyl(0, 2.22, 0, .001, .16, .28, '#e6c8ff', 6, GLOW, 1.5, bev=0)
    # fort
    for e in range(4):
        m = new(f'fort{e}'); W_ = [WOOD, STONE, '#9d9488', STEEL][e]
        if e < 3:
            for q in range(4):
                a = q * P2; x, z = math.cos(a + .785) * 1.35, math.sin(a + .785) * 1.35; m.cyl(x, .72, z, .32, .29, 1.44, W_, 14, bev=0); m.cyl(x, 1.42, z, .36, .36, .12, W_, 14, bev=.1)
                [m.box(x + math.cos(i * .785) * .32, 1.55, z + math.sin(i * .785) * .32, .12, .14, .12, W_, bev=0, rot=(0, -i * .785, 0)) for i in range(8)]
                if e != 2: m.cyl(x, 1.85, z, .38, 0, .5, '#888', 14, TINT, bev=0)
                X, Z = math.cos(a) * .95, math.sin(a) * .95; m.box(X, .45, Z, .2 if q % 2 == 0 else 1.6, .9, 1.6 if q % 2 == 0 else .2, W_, bev=.02); [m.box(X + (0 if q % 2 == 0 else i * .26), .96, Z + (i * .26 if q % 2 == 0 else 0), .2, .14, .14, W_, bev=0) for i in (-2, -1, 0, 1, 2)]
            m.box(0, .75, 0, .85, 1.5, .85, W_, WALL, bev=.03); m.box(0, 1.54, 0, .95, .1, .95, W_, bev=.1); [m.box(a * .4, 1.65, b * .4, .16, .16, .16, W_, bev=0) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b]; m.cyl(0, 1.95, 0, .02, .015, .9, WOOD, 6, bev=0); m.box(.2, 2.25, 0, .4, .24, .02, '#888', TINT, bev=0); m.box(0, .3, .99, .36, .6, .1, '#3a2a1e', bev=0)
        else:
            m.cyl(0, .16, 0, 1.25, 1.15, .32, STEEL, 8, bev=.1); m.cyl(0, .4, 0, .9, .75, .24, '#aeb6c2', 8, bev=.1); m.box(0, .9, 0, .5, 1, .5, WHITE, WALL, bev=.06, top=(.7, .7)); m.ring(0, .5, 0, 1.1, .04, CYAN, GLOW, 1.4, n=40, m=5)
            for i in range(4): a = i * P2 + .785; x, z = math.cos(a) * .95, math.sin(a) * .95; m.cyl(x, .42, z, .18, .15, .24, DK, 12); m.dome(x, .54, z, .15, STEEL, .8, n=12); [m.cyl(x + math.cos(a) * .25 - math.sin(a) * o, .62, z + math.sin(a) * .25 + math.cos(a) * o, .025, .02, .5, DARK, 7, bev=0, rot=(0, -a, P2 + .2)) for o in (-.05, .05)]
    m = new('air'); m.box(0, .03, 0, 2.6, .06, 1.8, '#5b6068', bev=0); m.box(.2, .07, .35, 2.1, .03, .34, '#34383f', bev=0); [m.box(-.7 + i * .3, .09, .35, .14, .01, .03, WHITE, bev=0) for i in range(7)]; [m.cyl(x, .2, -.45, .36, .36, .7, '#8f98a4', 18, bev=0, rot=(P2, 0, 0)) or m.box(x, .15, -.09, .56, .26, .02, '#22272e', bev=0) for x in (-.75, 0)]; m.box(.8, .5, -.45, .2, .9, .2, WHITE, bev=.05); m.box(.8, 1.02, -.45, .36, .18, .36, '#2a4356', bev=.1, top=(1.15, 1.15)); m.box(.8, 1.14, -.45, .42, .05, .42, WHITE, bev=.2)
    for x in (-.2, .5): m.box(x, .17, .35, .07, .08, .42, '#c9d0d8', bev=.2, top=(.7, .6)); m.box(x, .17, .36, .46, .02, .1, '#888', TINT, bev=0); m.box(x, .2, .54, .16, .02, .06, '#c9d0d8', bev=0)
    m = new('field'); m.box(-.1, .3, 0, .9, .6, .62, '#9c4a36', bev=.03); m.gable(-.1, .6, 0, .62, .42, .9, '#5f4634', .08, ry=P2, wall='#9c4a36'); m.box(-.1, .24, .32, .3, .42, .02, WHITE, bev=0); m.cyl(.68, .5, -.05, .2, .2, 1, '#c9b98f', 14, bev=0); m.dome(.68, 1, -.05, .2, STEEL, .8, n=14); [m.cyl(-.85 + (i % 2) * .2, .1, -.3 + i * .16, .1, .1, .18, '#cfa44c', 10, bev=0, rot=(0, 0, P2)) for i in range(5)]; [m.box(-.9 + i * .22, .1, .62, .03, .2, .03, WOOD, bev=0) for i in range(9)]; m.box(0, .14, .62, 1.8, .03, .02, WOOD, bev=0)
    m = new('rig'); m.cyl(0, .05, 0, .95, .9, .1, '#5d5148', 16, bev=0)
    for a in range(4): q = a * P2 + .785; m.box(math.cos(q) * .24, .95, math.sin(q) * .24, .06, 1.8, .06, '#6e4a3c', bev=0, rot=(math.sin(q) * -.17, 0, math.cos(q) * .17))
    for y, w in ((.45, .62), (.9, .48), (1.35, .34)): [m.box(0 if a % 2 else (a - 1) * w / 2, y, 0 if a % 2 == 0 else (a - 2) * w / 2, w if a % 2 else .04, .04, .04 if a % 2 else w, '#6e4a3c', bev=0) for a in range(4)]
    m.box(0, 1.9, 0, .32, .16, .32, STEEL, bev=.1); m.cyl(0, 1.95, .1, .16, .16, .06, DARK, 14, rot=(P2, 0, 0)); m.box(.62, .28, .3, .5, .46, .5, '#8c6a5a', WALL, bev=.03); m.gable(.62, .5, .3, .5, .24, .5, STEEL, .05); [m.ball(-.55 + m.r.uniform(-.2, .2), .12, .35 + m.r.uniform(-.2, .2), .22, .2, .22, '#4a4440', n=6) for _ in range(9)]; m.box(-.5, .14, -.45, .4, .16, .24, WOOD, bev=.1)
    m = new('pier'); m.box(0, .13, 0, .3, .05, 1.8, WOOD, bev=0); [m.cyl(x, 0, z, .03, .03, .34, '#5a3d28', 6, bev=0) for x in (-.14, .14) for z in (-.8, -.4, 0, .4, .8)]
    for x, z, t in ((.55, .3, True), (-.6, -.35, False)):
        b = m; b.box(x, .1, z, .26, .16, .84, '#7a4c30', bev=.25, top=(1.2, 1.1)); b.cyl(x, .6, z, .02, .015, .9, WOOD, 6, bev=0); b.box(x, .66, z + .05, .5, .5, .015, WHITE, TINT if t else NONE, bev=0, rot=(.12, 0, 0))
    m.box(0, .28, -.95, .5, .3, .4, '#cbb89a', WALL, bev=.04); m.gable(0, .43, -.95, .5, .24, .4, ROOF, .05)
    m = new('power'); m.box(0, .03, 0, 2.3, .06, 1.8, '#5b6068', bev=0)
    for x, z in ((-.6, -.2), (.15, -.35)): 
        for i in range(6): t = i / 5; r = lambda t: .36 - .17 * math.sin(t * 2.3); m.cyl(x, .06 + (i + .5) * .24, z, r(t), r(t + .2), .24, '#c9c6c0', 20, bev=0)
        m.cyl(x, 1.46, z, .26, .26, .02, '#3a3d42', 18, bev=0)
    m.box(.75, .3, .35, .8, .5, .7, '#aab2bc', WALL, bev=.03); m.cyl(1, .9, .1, .06, .05, 1.2, '#d8543c', 10, bev=0); m.box(-.3, .2, .55, .8, .26, .4, STEEL, bev=.08)
    H.update(wonders()); return {k + '0' if k in ('air', 'field', 'rig', 'pier', 'power') else k: v for k, v in H.items()}
SLATE_, BRICK_, GOLD = '#5c6f86', '#a0654c', '#d8a13f'
def wonders():
    H = {}; P2 = math.pi / 2; new = lambda k: H.setdefault(k, M(hash_(k)))
    m = new('w0')
    for i in range(12): a = i / 12 * 6.2832; m.box(math.cos(a) * 1.5, .7, math.sin(a) * 1.5, .3, 1.4 + (i * 7 % 3) * .06, .42, STONE, bev=.12, rot=(0, -a, .02 * (i % 3 - 1))); i % 4 == 3 or m.box(math.cos(a + .26) * 1.5, 1.5, math.sin(a + .26) * 1.5, .3, .2, .86, STONE, bev=.15, rot=(0, -a - .26, 0))
    for i in range(5): a = i / 5 * 3.4 + 1.4; m.box(math.cos(a) * .75, .8, math.sin(a) * .75, .3, 1.6, .4, '#a89c8c', bev=.12, rot=(0, -a, 0))
    m.box(0, .12, 0, .5, .24, .9, '#8f857a', bev=.15)
    m = new('w1')
    for i in range(17): s = 3.7 * (1 - i / 17.5); m.box(0, .08 + i * .155, 0, s, .16, s, '#dcbf85' if i % 2 else '#cfae72', bev=.04)
    m.cyl(0, 2.85, 0, .2, 0, .36, '#ffe08a', 4, GLOW, 1.2, bev=0, rot=(0, .785, 0)); m.box(0, .22, 2.0, .5, .44, .4, '#cfae72', bev=.05); m.box(0, .2, 2.21, .2, .34, .02, '#2a2018', bev=0)
    for x, z, s in ((2.2, 1.2, .9), (2.3, 0, .7)): [m.box(x, .07 + i * .13, z, s * (1 - i / 7), .13, s * (1 - i / 7), '#d4b57a', bev=.05) for i in range(7)]
    m = new('w2'); [m.box(0, .06 + i * .1, 0, 3.6 - i * .2, .1, 2.6 - i * .2, WHITE, bev=.1) for i in range(3)]; m.box(0, .9, 0, 2.3, 1.2, 1.2, '#d9cdbb', bev=.02); m.columns([(-1.35 + i * .3, z) for i in range(10) for z in (-1, 1)] + [(q * 1.35, z) for q in (-1, 1) for z in (-.6, -.2, .2, .6)], .3, 1.2, .08); m.box(0, 1.58, 0, 3, .16, 2.3, WHITE, bev=.08); m.gable(0, 1.66, 0, 2.2, .5, 2.9, '#a8614a', .05, ry=P2, wall=WHITE); m.cyl(0, 2.1, 0, .72, .7, .5, WHITE, 24, WALL, bev=0); m.dome(0, 2.34, 0, .72, '#5f8f94', .95, n=24, tip=GOLD)
    m = new('w3'); m.box(0, .9, .2, 1, 1.8, 3, STONE, WALL, bev=.02); m.gable(0, 1.8, .2, 1, .8, 3, SLATE_, .06, wall=STONE); m.box(0, .9, .5, 2.6, 1.8, .8, STONE, WALL, bev=.02); m.gable(0, 1.8, .5, .8, .7, 2.6, SLATE_, .06, ry=P2, wall=STONE); m.box(0, 2.6, .5, .3, .6, .3, STONE, bev=.05); m.cyl(0, 3.5, .5, .24, 0, 1.4, SLATE_, 8, bev=0)
    for q in (-1, 1):
        m.box(q * .5, 1.7, -1.4, .6, 3.4, .6, STONE, WALL, bev=.03); m.box(q * .5, 3.45, -1.4, .68, .12, .68, STONE, bev=.1); m.cyl(q * .5, 4.2, -1.4, .38, 0, 1.4, SLATE_, 8, bev=0); [m.cyl(q * .5 + a * .28, 3.7, -1.4 + b * .28, .06, 0, .5, STONE, 6, bev=0) for a in (-1, 1) for b in (-1, 1)]
        for z in (-.6, -.1, 1.1, 1.5): m.box(q * .75, .6, z, .12, 1.2, .14, STONE, bev=.05); m.box(q * .62, 1.35, z, .5, .08, .08, STONE, bev=0, rot=(0, 0, q * -.75))
    m.cyl(0, 1.7, -1.32, .34, .34, .05, '#ff9de0', 20, GLOW, 1.2, bev=0, rot=(P2, 0, 0)); m.ring(0, 1.7, -1.34, .36, .05, STONE, n=24, m=5, rot=(P2, 0, 0)); m.box(0, .4, -1.72, .34, .8, .05, '#3a2a1e', bev=0)
    m = new('w4'); m.cyl(0, .1, 0, 1.4, 1.35, .2, STONE, 28); m.cyl(0, .8, 0, 1, 1, 1.3, WHITE, 28, WALL, bev=0); m.cyl(0, 1.48, 0, 1.1, 1.1, .12, STONE, 28); m.dome(0, 1.52, 0, 1, '#8fa7a0', .95, n=30); m.box(0, 2.1, .55, .3, 1, .9, '#1c262e', bev=0, rot=(-.62, 0, 0)); m.cyl(0, 2.35, .8, .16, .2, 1.8, GOLD, 16, rot=(.85, 0, 0)); m.ring(0, 1.5, 0, 1.03, .03, GLASS, GLOW, 1.2, n=40, m=5); m.box(0, .5, 1.1, .7, .9, .5, WHITE, bev=.05); m.gable(0, .95, 1.1, .7, .26, .5, SLATE_, .05); m.columns([(x, 1.42) for x in (-.27, -.09, .09, .27)], .1, .8, .04)
    m = new('w5'); I = '#7a4c3a'
    for a in (-1, 1):
        for b in (-1, 1):
            for i in range(9):
                t = i / 9; u = (i + 1) / 9; f = lambda t: .95 * (1 - t) ** 2.1 + .07; y = lambda t: t * 5; p, q = V((a * f(t), y(t), b * f(t))), V((a * f(u), y(u), b * f(u))); d = q - p; M_ = d.to_track_quat('Y', 'Z').to_euler(); c = (p + q) / 2; m.box(c.x, c.y, c.z, .13 - t * .07, d.length * 1.03, .13 - t * .07, I, bev=0, rot=tuple(M_))
    for i in range(1, 9):
        t = i / 9; w = .95 * (1 - t) ** 2.1 + .07
        for q in (-1, 1): m.box(q * w, t * 5, 0, .035, .05, w * 2, I, bev=0); m.box(0, t * 5, q * w, w * 2, .05, .035, I, bev=0); [m.box(q * w, t * 5 + .27, 0, .02, .02, math.hypot(w * 2, .5), I, bev=0, rot=(s * math.atan2(.5, w * 2), 0, 0)) or m.box(0, t * 5 + .27, q * w, math.hypot(w * 2, .5), .02, .02, I, bev=0, rot=(0, 0, s * math.atan2(.5, w * 2))) for s in (-1, 1)]
    m.box(0, 1.15, 0, 1.4, .1, 1.4, I, bev=.1); m.box(0, 2.3, 0, .72, .1, .72, I, bev=.1); m.box(0, 4.75, 0, .3, .16, .3, I, bev=.1); m.cyl(0, 5.4, 0, .03, .01, 1.1, STEEL, 6, bev=0); m.ball(0, 5.95, 0, .16, .16, .16, GLASS, GLOW, 2, n=10); [m.box(a, .06, b, .4, .12, .4, STONE, bev=.1) for a in (-.98, .98) for b in (-.98, .98)]
    m = new('w6'); m.box(0, .95, 0, 3.7, 1.9, .3, '#b9bec4', bev=.03); m.box(0, .8, .3, 3.6, 1.6, .5, '#a5abb2', bev=0, top=(1, .1), shift=-.2); m.box(0, 1.95, 0, 3.8, .1, .42, '#8d939a', bev=.1); [m.box(x, .75, .42, .1, 1.5, .4, '#c3c8ce', bev=.05, top=(1, .3), shift=-.12) for x in (-1.5, -.9, -.3, .3, .9, 1.5)]; [m.box(x, .7, .52, .24, .9, .06, '#dff6ff', GLOW, .8, bev=0, rot=(-.22, 0, 0)) for x in (-1.2, -.6, 0, .6, 1.2)]; m.box(0, .02, .95, 3.4, .05, .7, '#3f8fb0', bev=0); [m.box(q * 1.95, 1.1, 0, .3, 2.2, .6, '#8d939a', bev=.05) for q in (-1, 1)]; m.box(1.2, .25, .95, .8, .4, .3, '#aab2bc', WALL, bev=.05)
    m = new('w7'); m.cyl(0, .15, 0, 1.3, 1.15, .3, STEEL, 24); m.cyl(0, .5, 0, .8, .5, .5, '#aeb6c2', 24); [m.box(math.cos(a) * .85, .5, math.sin(a) * .85, .5, .5, .18, HULL, bev=.15, rot=(0, -a, -.5)) for a in (0, P2, math.pi, -P2)]
    for i in range(3): a = i * 2.094; m.cyl(math.cos(a) * .1, 9, math.sin(a) * .1, .035, .02, 17.6, WHITE, 6, bev=0)
    for i in range(12): m.ring(0, 1.2 + i * 1.4, 0, .14, .02, CYAN if i % 2 else STEEL, GLOW if i % 2 else NONE, 1.6, n=12, m=4)
    m.cyl(0, 6, 0, .2, .2, .4, HULL, 10); m.cyl(0, 12, 0, .2, .2, .4, HULL, 10); m.cyl(0, 18, 0, .7, .5, .4, WHITE, 24); m.dome(0, 18.2, 0, .5, STEEL, .6); m.ring(0, 18, 0, 1.1, .09, HULL, n=40, m=6); m.ring(0, 18, 0, 1.2, .025, CYAN, GLOW, 1.6, n=40, m=5); [m.box(math.cos(a) * .8, 18, math.sin(a) * .8, .6, .08, .1, HULL, rot=(0, -a, 0)) for a in (0, 1.57, 3.14, 4.71)]
    return H
def hash_(k): return sum(ord(c) * 31 ** i for i, c in enumerate(k)) % 99991

# ---------------- the later halls, the great works of the twelve paths, and everyone who marches or flies ----------------
def torch(m, x, y, z, c='#ffb24a', s=1): m.cyl(x, y + .1 * s, z, .06 * s, .08 * s, .1 * s, DARK, 8, bev=0); m.cyl(x, y + .27 * s, z, .07 * s, 0, .26 * s, c, 7, GLOW, 1.8, bev=0)
def flag(m, x, y, z, h=1.2, w=.42): m.cyl(x, y + h / 2, z, .022, .016, h, WOOD, 6, bev=0); m.box(x + w / 2, y + h - .16, z, w, .26, .02, '#888', TINT, bev=0, rot=(0, .15, 0))
def halls2():
    H = {}; P2 = math.pi / 2; new = lambda k: H.setdefault(k, M(hash_(k))); T = 6.2832
    def pad(m, r, c=STONE, n=24, h=.1): m.cyl(0, h / 2, 0, r, r * .97, h, c, n); m.cyl(0, h * 1.4, 0, r * .88, r * .86, h * .8, c, n)
    m = new('silo0'); m.cyl(0, .07, 0, 1.15, 1.12, .14, '#6a6f78', 8); m.box(.75, .3, .5, .5, .4, .6, '#8f98a4', WALL, bev=.05)
    for q in (-1, 1): m.box(q * .52, .2, -.1, .42, .1, .9, STEEL, bev=.2); [m.box(q * .5, .26, -.1 + i * .16 - .32, .36, .02, .05, '#e0b23a', bev=0) for i in range(5)]
    m.cyl(0, .8, -.1, .2, .2, 1.2, WHITE, 18, bev=0); m.cyl(0, 1.62, -.1, .2, .02, .46, '#888', 18, TINT, bev=0); m.ring(0, 1.1, -.1, .205, .015, DARK, n=20, m=4); [m.box(math.cos(a) * .22, .32, -.1 + math.sin(a) * .22, .16, .26, .03, DK, bev=0, rot=(0, -a, 0)) for a in (.8, 2.4, 3.9, 5.5)]; m.ring(0, .16, -.1, .36, .025, '#ff5a3c', GLOW, 1.5, n=24, m=5); m.cyl(-.85, .7, .7, .02, .02, 1.2, STEEL, 6, bev=0); m.dome(-.85, 1.2, .7, .16, STEEL, .5, n=12)
    m = new('yard0'); pad(m, 1.45, '#6d7682', 28); m.box(0, .16, 0, .5, .06, 2.5, '#3a3f47', bev=0); m.cyl(0, 1.35, 0, .27, .27, 2, WHITE, 20, bev=0); m.cyl(0, 2.75, 0, .27, .03, .8, '#888', 20, TINT, bev=0); m.ring(0, 2.35, 0, .275, .02, DK, n=22, m=4); m.ring(0, 1.5, 0, .275, .02, '#d8543c', n=22, m=4)
    for a in (0, math.pi): m.cyl(math.cos(a) * .4, .95, 0, .13, .13, 1.3, '#dfe3e8', 14, bev=0); m.cyl(math.cos(a) * .4, 1.74, 0, .13, .01, .3, '#d8543c', 14, bev=0); m.cyl(math.cos(a) * .4, .26, 0, .13, .09, .16, DK, 14, bev=0)
    for y in [i * .32 + .3 for i in range(9)]:
        for q in (-1, 1): m.box(q * .16, y, -.72, .035, .32, .035, '#b0483a', bev=0); m.box(q * .16, y, -.95, .035, .32, .035, '#b0483a', bev=0)
        m.box(0, y + .15, -.83, .36, .03, .27, '#b0483a', bev=0); m.box(0, y, -.72, .02, .42, .02, '#b0483a', bev=0, rot=(0, 0, .8))
    for y in (1.2, 1.9, 2.6): m.box(0, y, -.5, .1, .06, .5, STEEL, bev=0)
    [m.dome(math.cos(a) * 1.15, .12, math.sin(a) * 1.15, .2, WHITE, 1, n=14) for a in (.5, 1.1, 2.6)]; m.box(-1, .35, .55, .5, .4, .4, '#aab2bc', WALL, bev=.05)
    m = new('battery0'); m.cyl(0, .12, 0, .95, .8, .24, '#7d838c', 8); m.cyl(0, .34, 0, .5, .46, .2, DK, 18); m.dome(0, .42, 0, .42, STEEL, .85, n=20)
    for q in (-1, 1): m.box(q * .4, .62, 0, .1, .5, .42, HULL, bev=.15); m.cyl(q * .16, 1.02, -.42, .05, .04, 1.3, DARK, 10, bev=0, rot=(-.95, 0, 0)); m.cyl(q * .16, 1.41, -.97, .06, .06, .14, '#ff5a3c', 10, GLOW, 1.2, bev=0, rot=(-.95, 0, 0))
    m.box(0, .7, 0, .5, .3, .5, HULL, bev=.2); m.box(0, .3, .66, .5, .3, .3, HULL, WALL, bev=.05); m.dome(.62, .3, -.5, .16, STEEL, .5, n=12); [m.box(math.cos(a) * .72, .28, math.sin(a) * .72, .1, .16, .4, '#9a8f7c', bev=.2, rot=(0, -a, 0)) for a in (.9, 2.2, 3.4, 5.4)]
    m = new('granary0'); m.box(0, .04, .05, 2, .08, 1.4, '#a8926c', bev=0)
    for x, r in ((-.5, .4), (.4, .34)): m.cyl(x, .5, -.1, r, r * .94, .84, '#d2b382', 18, bev=0); m.cyl(x, 1.16, -.1, r * 1.24, 0, .56, THATCH, 18, bev=0); m.ring(x, .35, -.1, r * .99, .02, WOOD, n=20, m=4); m.ring(x, .72, -.1, r * .97, .02, WOOD, n=20, m=4); m.box(x, .24, -.1 + r * .96, .2, .32, .04, WOOD, bev=0)
    [m.ball(.75 + (i % 3) * .14, .13 + i // 3 * .1, .5 + (i % 2) * .1, .17, .14, .2, '#cbb07a', n=8) for i in range(6)]; m.box(-.05, .2, .55, .5, .14, .3, WOOD, bev=.05); [m.cyl(-.05 + q * .3, .15, .55, .13, .13, .04, '#5a3d28', 12, bev=0, rot=(0, 0, P2)) for q in (-1, 1)]
    m = new('barracks0'); m.box(0, .03, 0, 2.6, .06, 2, '#a3916f', bev=0); [m.box(-.35, .24, z, 1.5, .4, .42, '#a59672', WALL, bev=.03) or m.gable(-.35, .44, z, .42, .28, 1.5, '#5d6b52', .06, ry=P2, wall='#a59672') for z in (-.62, 0, .62)]; m.box(.85, .4, -.55, .3, .8, .3, WOOD, bev=0); m.hip(.85, .8, -.55, .36, .2, .36, '#5d6b52'); flag(m, .85, .05, .3, 1.5)
    for q in (-1, 1): [m.box(-1.25 + i * .167, .17, q * .97, .05, .3, .05, WOOD, bev=0) for i in range(16)]
    m = new('embassy0'); m.box(0, .06, 0, 2.2, .12, 1.7, WHITE, bev=.1); m.box(0, .55, -.1, 1.7, .86, 1, '#e3d8c4', WALL, bev=.02); m.box(0, 1.02, -.1, 1.8, .1, 1.1, WHITE, bev=.2); m.columns([(x, .52) for x in (-.36, -.12, .12, .36)], .12, .8, .045); m.gable(0, .98, .42, 1, .26, .4, WHITE, .02, wall=WHITE); m.cyl(0, 1.2, -.1, .36, .34, .3, WHITE, 20, WALL, bev=0); m.dome(0, 1.34, -.1, .36, '#5f8f94', 1, n=20, tip=GOLD); [flag(m, x, .1, .75, 1.3, .3) for x in (-.95, -.7, .6, .85)]; [m.ball(x, .2, .68, .22, .2, .2, '#3f6f34', n=8) for x in (-.4, .4)]
    m = new('foundry0'); m.box(0, .05, 0, 2.4, .1, 1.8, '#5d5148', bev=0); m.box(-.3, .5, .1, 1.3, .8, 1.2, '#7a4a3a', WALL, bev=.02); m.gable(-.3, .9, .1, 1.2, .4, 1.3, DARK, .05, ry=P2, wall='#7a4a3a')
    for x, z in ((.7, -.35), (.75, .4)): m.cyl(x, .7, z, .3, .2, 1.3, '#5b4a44', 18, bev=0); m.cyl(x, 1.36, z, .2, .2, .04, '#ff9a3c', 16, GLOW, 2, bev=0); [m.ring(x, y, z, .3 - y * .075, .02, STEEL, n=18, m=4) for y in (.3, .7, 1.1)]
    m.box(.3, .13, .1, .12, .03, 1.3, '#ff8a2c', GLOW, 1.8, bev=0); m.cyl(-.75, 1.4, -.3, .09, .07, 1.2, '#6a4438', 12, bev=0); m.box(.2, 1.15, .02, 1.2, .06, .08, STEEL, bev=0); m.box(-.3, .3, .72, .5, .44, .04, '#ff9a3c', GLOW, 1.4, bev=0); [m.box(-.7 + i * .16, .14, .82, .12, .08, .3, '#8d98a6', bev=.1) for i in range(4)]
    m = new('tower0'); pad(m, .8, '#8d8690', 12); m.cyl(0, 1.2, 0, .42, .3, 2.1, '#7a7488', 12, WALL, bev=0); m.cyl(0, 2.3, 0, .28, .46, .2, '#6a6478', 12, bev=0); m.cyl(0, 2.55, 0, .44, .44, .34, '#7a7488', 12, WALL, bev=0); m.cyl(0, 3.2, 0, .56, 0, 1, '#3e4a78', 12, bev=0); m.ball(0, 3.78, 0, .13, .13, .13, '#bcd8ff', GLOW, 1.8, n=8); m.cyl(.5, 1.75, .1, .16, .13, .7, '#7a7488', 10, WALL, bev=0); m.cyl(.5, 1.32, .1, .02, .16, .24, '#6a6478', 10, bev=0); m.cyl(.5, 2.35, .1, .22, 0, .5, '#3e4a78', 10, bev=0); [m.box(math.cos(a) * .47, .5, math.sin(a) * .47, .3, .9, .1, '#8d8690', bev=.05, top=(.3, 1), rot=(0, -a, 0)) for a in (0, 2.1, 4.2)]; m.ring(0, 2.0, 0, .62, .02, '#7fb4ff', GLOW, 1.8, n=32, m=5, rot=(.25, 0, .1))
    def tree(m, h, w, c, seed, blossom=None, y0=0, x0=0, z0=0):
        r = random.Random(seed); bark = '#6a4a34'; ends = []
        def limb(p, d, l, rad, k):
            q = p + d * l; e = d.to_track_quat('Y', 'Z').to_euler(); c_ = (p + q) / 2; m.cyl(c_.x, c_.y, c_.z, rad, rad * .68, l * 1.06, bark, 8, bev=0, rot=tuple(e))
            if k == 0: ends.append(q); return
            for i in range(3 if k > 1 else 2): a = i * 2.1 + r.random() * 1.2 + k; limb(q, (d * .75 + V((math.cos(a), r.uniform(.05, .4), math.sin(a))) * .85).normalized(), l * r.uniform(.55, .75), rad * .62, k - 1)
        limb(V((x0, y0, z0)), V((.04, 1, 0)).normalized(), h * .42, h * .06, 2)
        [m.cyl(x0 + math.cos(a) * h * .07, y0 + h * .04, z0 + math.sin(a) * h * .07, h * .025, h * .012, h * .2, bark, 6, bev=0, rot=(math.sin(a) * .9, 0, -math.cos(a) * -.9)) for a in (0, 1.3, 2.6, 3.9, 5.2)]
        for q in ends + [V((x0, y0 + h * .85, z0))]:
            s = w * r.uniform(.36, .5); b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=2, radius=.5)
            for v in b.verts: v.co *= .84 + r.random() * .3
            b.transform(Matrix.Diagonal((s, s * .72, s, 1))); m.done(b, m.at(q.x, q.y, q.z), c, NONE, 1)
            for f in m.bm.faces[-80:]: f.material_index = m.mat(blossom if blossom and r.random() < .3 else c, NONE, 1, .75 + .5 * max(0, f.normal.y))
    m = new('grove0'); m.cyl(0, .05, 0, 1.2, 1.1, .1, '#4f6a34', 20); tree(m, 2.1, 1.9, '#4f8a38', 3, '#e6e08a'); [m.box(math.cos(a) * .92, .22, math.sin(a) * .92, .16, .34 + (i % 3) * .1, .1, STONE, bev=.15, rot=(0, -a, 0)) for i, a in enumerate([k * .698 for k in range(9)])]; [m.ball(m.r.uniform(-.8, .8), .5 + m.r.random() * .9, m.r.uniform(-.8, .8), .06, .06, .06, '#ffe08a', GLOW, 1.8, n=6) for _ in range(7)]
    m = new('choir0'); pad(m, 1.05, WHITE, 28); [m.cyl(math.cos(a) * .8, .62, math.sin(a) * .8, .06, .05, .9, WHITE, 10, bev=0) for a in [k * .5236 for k in range(12)]]; m.ring(0, 1.1, 0, .8, .08, WHITE, n=36, m=6); m.dome(0, 1.12, 0, .8, '#d98ab4', .85, n=26); [m.cyl(math.cos(a) * .55, 1.72 - .0, math.sin(a) * .55, .02, .02, .1, GOLD, 5, bev=0) for a in (0,)]; m.cyl(0, 1.95, 0, .16, .13, .3, WHITE, 14, bev=0); m.dome(0, 2.1, 0, .15, '#d98ab4', 1, n=12, tip=GOLD); m.cyl(0, .4, 0, .26, .3, .5, '#f1d9e6', 16); m.ball(0, .85, 0, .3, .3, .3, '#ffb8dc', GLOW, 1.5, n=12)
    [m.cyl(-.9 + i * .1, .3 + .35 * (1 - abs(i - 4) / 5), 1.0, .035, .035, .4 + .7 * (1 - abs(i - 4) / 5), GOLD, 8, bev=0) for i in range(0)]
    m = new('sanctum0')
    for i in range(4): m.box(0, .08 + i * .14, 0, 2.2 - i * .4, .15, 2.2 - i * .4, '#e6d9b8' if i % 2 else '#d9c795', bev=.08)
    m.box(0, .3, 1.0, .5, .1, .7, '#efe5c8', bev=0, rot=(.62, 0, 0)); m.columns([(x, z) for x in (-.36, .36) for z in (-.36, .36)] + [(0, -.36), (-.36, 0), (.36, 0)], .56, .8, .06); m.box(0, 1.42, 0, 1, .1, 1, WHITE, bev=.15); m.hip(0, 1.47, 0, .9, .36, .9, GOLD); m.ball(0, 1.95, 0, .16, .16, .16, '#ffe9a8', GLOW, 1.8, n=10); m.cyl(0, .72, 0, .2, .16, .3, STONE, 12); m.cyl(0, 1.0, 0, .12, 0, .34, '#ffd27a', 8, GLOW, 2, bev=0); [torch(m, x, .1, z, s=1.2) for x in (-.98, .98) for z in (-.98, .98)]; m.ring(0, 2.05, 0, .42, .025, '#ffe08a', GLOW, 1.4, n=32, m=5, rot=(P2, 0, 0))
    m = new('crypt0'); m.ball(0, .02, -.15, 2.1, 1.5, 1.9, '#5a5648', n=22, cut=0); m.box(0, .42, .72, .9, .84, .36, '#6b6478', bev=.05); m.gable(0, .84, .72, .9, .34, .36, '#5a5468', .05, wall='#6b6478'); m.box(0, .34, .915, .36, .62, .03, '#c9a0ff', GLOW, 1.1, bev=0); m.columns([(-.36, .98), (.36, .98)], 0, .8, .055, '#7d758c'); [m.box(x, .2, z, .16, .4, .07, '#8a8496', bev=.2, rot=(.08 * i, 0, .1 * (i % 3 - 1))) for i, (x, z) in enumerate(((-.95, .75), (-1.1, .35), (.98, .7), (1.15, .3), (-.75, 1.05), (.75, 1.1)))]; tree_dead(m, -.7, .55, -.35); m.ball(.3, .95, .74, .08, .08, .08, '#c9a0ff', GLOW, 1.8, n=6)
    m = new('engine0'); m.box(0, .05, 0, 2.2, .1, 1.7, '#4b525e', bev=0); m.box(0, .5, 0, 1.6, .8, 1.1, '#56606d', WALL, bev=.03); [m.box(-.55 + i * .36, 1.12, -.2, .26, .5, .5, '#2f3640', bev=.08) or m.box(-.55 + i * .36, 1.16, .06, .18, .3, .02, CYAN, GLOW, 1.2, bev=0) for i in range(4)]
    def gear(m, x, y, z, r, c, n=12): m.ring(x, y, z, r, r * .14, c, n=28, m=6, rot=(P2, 0, 0)); [m.box(x + math.cos(i / n * T) * r * 1.16, y + math.sin(i / n * T) * r * 1.16, z, r * .18, r * .2, r * .2, c, bev=0, rot=(0, 0, i / n * T)) for i in range(n)]; [m.box(x, y, z, r * 1.9, r * .12, r * .1, c, bev=0, rot=(0, 0, a)) for a in (0, 1.05, 2.1)]; m.cyl(x, y, z, r * .24, r * .24, r * .3, STEEL, 12, rot=(P2, 0, 0))
    gear(m, -.42, .58, .64, .36, '#b8863c'); gear(m, .22, .42, .64, .22, '#8d98a6', 10); gear(m, .62, .72, .64, .18, '#b8863c', 9); [m.cyl(.95, .35 + i * .22, -.4, .04, .04, .9, '#b8863c', 8, bev=0, rot=(P2, 0, 0)) for i in range(3)]; m.cyl(.9, 1.3, -.55, .08, .06, .9, DARK, 12, bev=0)
    m = new('clinic0'); m.box(0, .05, 0, 2.2, .1, 1.7, '#c3c9cf', bev=0); m.box(-.2, .5, -.1, 1.3, .8, .9, WHITE, WALL, bev=.03); m.box(-.2, .95, -.1, 1.4, .1, 1, '#aeb6c2', bev=.2); m.box(-.2, 1.2, -.1, .7, .4, .6, WHITE, WALL, bev=.03); m.cyl(.72, .7, -.1, .32, .32, 1.2, '#cfe3ea', 20, WALL, bev=0); m.dome(.72, 1.3, -.1, .32, '#9fc3cf', .7, n=18); m.box(-.2, .7, .37, .12, .4, .04, '#e0483a', GLOW, 1, bev=0); m.box(-.2, .7, .37, .4, .12, .04, '#e0483a', GLOW, 1, bev=0); m.cyl(-.2, 1.43, -.1, .26, .26, .03, '#5b6068', 18, bev=0); m.box(-.2, .2, .5, .7, .06, .4, '#aeb6c2', bev=0); [m.box(.3 + i * .3, .16, .66, .2, .12, .3, '#e9e6e2', bev=.2) for i in range(2)]
    m = new('dock0'); m.box(0, .14, 0, .4, .07, 2, WOOD, bev=0); m.box(.55, .14, -.7, 1.3, .07, .4, WOOD, bev=0); m.box(.55, .14, .75, 1.3, .07, .3, WOOD, bev=0); [m.cyl(x, 0, z, .04, .04, .4, '#5a3d28', 6, bev=0) for x in (-.18, .18, 1.1) for z in (-.85, -.3, .3, .85) if x < 1 or abs(z) > .5]
    m.box(-.05, .75, -.6, .09, 1.2, .09, WOOD, bev=0); m.box(.35, 1.32, -.6, 1, .08, .08, WOOD, bev=0); m.box(.12, 1.14, -.6, .06, .46, .06, WOOD, bev=0, rot=(0, 0, -.8)); m.cyl(.8, 1.05, -.6, .008, .008, .5, DARK, 4, bev=0); m.box(.8, .76, -.6, .2, .16, .2, '#b0763a', bev=.1); hullboat(m, .68, .02, .05, .42, .95); [m.cyl(.68, .55, .05 + z, .02, .015, .9, WOOD, 6, bev=0) or m.box(.68, .66, .09 + z, .46, .42, .015, '#888', TINT, bev=0, rot=(.1, 0, 0)) for z in (-.12, .2)]; m.box(-.55, .32, 0, .6, .5, .9, '#cbb89a', WALL, bev=.03); m.gable(-.55, .57, 0, .6, .32, .9, ROOF, .06, wall='#cbb89a')
    m = new('aerie0'); m.cyl(0, .5, 0, .5, .2, 1, '#8a8078', 9, bev=0); m.cyl(.1, 1.3, 0, .2, .3, .9, '#978c82', 9, bev=0); m.cyl(.1, 1.8, 0, .7, .66, .12, WHITE, 24); [m.cyl(.1 + math.cos(a) * .52, 2.08, math.sin(a) * .52, .035, .03, .46, WHITE, 8, bev=0) for a in [i * .785 for i in range(8)]]; m.cyl(.1, 2.34, 0, .64, .6, .08, WHITE, 24); m.cyl(.1, 2.62, 0, .58, .02, .5, '#7fa6c8', 24, bev=0); m.cyl(.1, 2.98, 0, .012, .008, .4, GOLD, 5, bev=0); m.box(.28, 3.08, 0, .34, .14, .015, '#888', TINT, bev=0)
    for a in (.4, 2.5, 4.6): m.box(.1 + math.cos(a) * .95, 1.84, math.sin(a) * .95, .6, .04, .2, WOOD, bev=0, rot=(0, -a, 0)); m.box(.1 + math.cos(a) * 1.15, 2.02, math.sin(a) * 1.15, .5, .02, .22, '#dfe9f2', bev=0, rot=(.2, -a + 1.2, .1)); m.box(.1 + math.cos(a) * 1.15, 1.98, math.sin(a) * 1.15, .06, .05, .3, '#a8744a', bev=0, rot=(0, -a + 1.2, 0))
    m = new('bank0'); [m.box(0, .05 + i * .08, 0, 2.1 - i * .16, .08, 1.7 - i * .16, WHITE, bev=.1) for i in range(3)]; m.box(0, .72, -.12, 1.4, .92, 1, '#d9cdb0', WALL, bev=.02); m.columns([(x, .56) for x in (-.65, -.39, -.13, .13, .39, .65)], .24, .9, .06); m.box(0, 1.2, .1, 1.7, .12, 1.5, WHITE, bev=.1); m.gable(0, 1.26, .1, 1.56, .36, 1.4, '#c9a04a', .04, wall=WHITE); m.cyl(0, 1.42, .82, .14, .14, .05, GOLD, 18, rot=(P2, 0, 0)); [m.cyl(.8 + (i % 2) * .16, .3 + (i // 2) * .05, .68, .08, .08, .045, GOLD, 12, bev=0) for i in range(6)]
    m = new('clock0'); m.box(0, .12, 0, 1.1, .24, 1.1, STONE, bev=.08); m.box(0, 1.25, 0, .62, 2.1, .62, '#a89a88', WALL, bev=.03); m.box(0, 2.62, 0, .78, .74, .78, '#c3b59c', bev=.04); m.hip(0, 3, 0, .78, 1, .78, '#4a4466'); m.cyl(0, 4.1, 0, .015, .008, .4, GOLD, 5, bev=0)
    for a in range(4): q = a * P2; x, z = math.sin(q), math.cos(q); m.cyl(x * .4, 2.64, z * .4, .28, .28, .03, '#fff1d0', 24, GLOW, 1, bev=0, rot=(P2, 0, 0) if a % 2 == 0 else (0, 0, P2)); m.ring(x * .41, 2.64, z * .41, .29, .03, GOLD, n=24, m=5, rot=(P2, 0, 0) if a % 2 == 0 else (0, 0, P2)); m.box(x * .43, 2.72, z * .43, .03, .2, .03, DARK, bev=0); m.box(x * .43 + z * .06, 2.64, z * .43 + x * .06, .14 if a % 2 == 0 else .03, .03, .14 if a % 2 else .03, DARK, bev=0); m.cyl((x + z) * .39, 3.1, (z - x) * .39, .07, 0, .34, '#4a4466', 8, bev=0)
    m.ring(0, 2.1, 0, .85, .025, '#b28dff', GLOW, 1.5, n=40, m=5, rot=(.3, 0, .2))
    m = new('camp0'); m.cyl(0, .02, 0, 1.2, 1.2, .04, '#9a8258', 18, bev=0)
    for x, z, s in ((-.55, -.4, 1), (.5, -.45, .85), (.55, .45, .75), (-.5, .55, .7)):
        m.cyl(x, .4 * s, z, .42 * s, .05, .8 * s, '#c9ad7a', 10, bev=0); m.cyl(x, .24 * s, z, .355 * s, .3 * s, .06, '#a4503a', 10, bev=0); [m.cyl(x + math.cos(a) * .04, .86 * s, z + math.sin(a) * .04, .012, .012, .24, WOOD, 4, bev=0, rot=(math.sin(a) * .35, 0, -math.cos(a) * .35)) for a in (0, 2, 4)]; q = math.atan2(-x, -z); m.box(x + math.sin(q) * .3 * s, .16 * s, z + math.cos(q) * .3 * s, .16 * s, .3 * s, .1, '#3a2a1e', bev=0, rot=(0, q, 0))
    [m.cyl(math.cos(a) * .06, .06, math.sin(a) * .06, .02, .02, .24, WOOD, 5, bev=0, rot=(math.sin(a) * 1.1, 0, -math.cos(a) * 1.1)) for a in (0, 1.5, 3, 4.5)]; m.cyl(0, .2, 0, .1, 0, .28, '#ff9a3c', 7, GLOW, 2, bev=0); [m.ball(math.cos(a) * .18, .05, math.sin(a) * .18, .08, .06, .08, STONE, n=6) for a in [i * .785 for i in range(8)]]; m.box(0, .25, -.85, .5, .03, .03, WOOD, bev=0); [m.cyl(q * .25, .13, -.85, .015, .015, .28, WOOD, 4, bev=0) for q in (-1, 1)]

    # --- great works ---
    m = new('wp0'); pad(m, 1.6, '#6d625c', 8, .16) # forge: a crucible mountain with hammers
    m.cyl(0, 1.3, 0, .95, .62, 2.1, '#5b4a44', 10, bev=0); m.cyl(0, 2.42, 0, .66, .74, .2, STEEL, 10); m.cyl(0, 2.5, 0, .6, .6, .06, '#ff8a2c', 20, GLOW, 2, bev=0); [m.box(math.cos(a) * .8, 1.2, math.sin(a) * .8, .3, 2.2, .22, '#4b525e', bev=.08, top=(.5, .8), rot=(0, -a, 0)) for a in [i * T / 5 for i in range(5)]]; [m.box(math.cos(a) * .93, .7, math.sin(a) * .93, .04, .8, .16, '#ff8a2c', GLOW, 1.8, bev=0, rot=(0, -a, .17)) for a in [(i + .5) * T / 5 for i in range(5)]]
    for a in (.3, 2.4, 4.5): x, z = math.cos(a) * 1.35, math.sin(a) * 1.35; m.cyl(x, 1.4, z, .14, .1, 2.6, '#7a4a3a', 12, bev=0); m.ring(x, 2.6, z, .11, .03, '#ff9a3c', GLOW, 1.6, n=14, m=4)
    m.box(0, 3.2, 0, .5, .5, .9, STEEL, bev=.12); m.cyl(0, 2.9, 0, .06, .06, .9, WOOD, 8, bev=0); m.box(0, 3.2, 0, .54, .1, .94, '#ff9a3c', GLOW, 1, bev=0)
    m = new('wp1'); pad(m, 1.4, '#7d7a92', 12, .14); m.cyl(0, 1.6, 0, .55, .32, 2.8, '#5a5e86', 8, WALL, bev=0); m.cyl(0, 3.1, 0, .3, .62, .3, '#4a4e76', 8, bev=0); m.cyl(0, 3.35, 0, .62, .62, .2, '#6a6e96', 8); m.ball(0, 4.05, 0, .7, .7, .7, '#9cc4ff', GLOW, 1.5, n=16); [m.box(math.cos(a) * .52, 3.85, math.sin(a) * .52, .08, .95, .14, GOLD, bev=.1, rot=(0, -a, -.28)) for a in [i * T / 5 for i in range(5)]] # arcana: an orb held in claws
    for r, rx in ((1.05, .3), (1.28, -.35)): m.ring(0, 4.05, 0, r, .035, GOLD, n=48, m=6, rot=(rx, 0, rx * 1.4)); m.ring(0, 4.05, 0, r + .05, .012, '#9cc4ff', GLOW, 1.8, n=48, m=4, rot=(rx, 0, rx * 1.4))
    [m.cyl(math.cos(a) * 1.1, .75, math.sin(a) * 1.1, .16, .1, 1.2, '#6a6e96', 6, bev=0) or m.cyl(math.cos(a) * 1.1, 1.55, math.sin(a) * 1.1, .1, 0, .4, '#7fb4ff', 6, GLOW, 1.5, bev=0) for a in [i * T / 6 for i in range(6)]]
    m = new('wp2'); m.cyl(0, .08, 0, 1.6, 1.4, .16, '#4f6a34', 24); tree(m, 4.2, 3.6, '#4a8536', 8, '#7fb84a', .1); [m.ball(m.r.uniform(-1.3, 1.3), 1.2 + m.r.random() * 2.4, m.r.uniform(-1.3, 1.3), .12, .12, .12, '#c8ff8a', GLOW, 1.8, n=6) for _ in range(12)]; [m.box(math.cos(a) * 1.3, .3, math.sin(a) * 1.3, .2, .5, .14, STONE, bev=.15, rot=(0, -a, 0)) for a in [i * T / 9 for i in range(9)]]
    m = new('wp3'); pad(m, 1.5, WHITE, 32, .14); m.cyl(0, .55, 0, 1.05, .95, .7, '#efe2ea', 28, WALL, bev=0) # choir: a hall of pipes
    for i in range(21): a = i / 21 * T; h = 1.6 + 1.5 * abs(math.cos(a * 1.5)) ** 1.5; m.cyl(math.cos(a) * .82, .9 + h / 2, math.sin(a) * .82, .1, .1, h, '#e0a8c6' if i % 2 else GOLD, 10, bev=.1); m.box(math.cos(a) * .93, 1.12, math.sin(a) * .93, .02, .12, .1, '#5a2a44', bev=0, rot=(0, -a, 0))
    m.dome(0, .9, 0, .7, '#d98ab4', 2.1, n=24); m.ball(0, 2.75, 0, .4, .4, .4, '#ffc4e2', GLOW, 1.7, n=14); m.ring(0, 2.75, 0, .7, .03, '#ffc4e2', GLOW, 1.4, n=40, m=5)
    m = new('wp4') # altar: stepped sun temple with a halo
    for i in range(6): m.box(0, .14 + i * .26, 0, 3 - i * .4, .27, 3 - i * .4, '#e0cf9e' if i % 2 else '#cfb87e', bev=.06)
    [m.box(math.sin(a) * 1.1, .8, math.cos(a) * 1.1, .5, .12, 2, '#efe5c8', bev=0, rot=(.9 if a == 0 else 0, a if a else 0, 0)) for a in (0,)]; m.box(0, 1.75, 0, .7, .4, .7, WHITE, bev=.06); m.cyl(0, 2.6, 0, .26, .02, 1.4, GOLD, 4, bev=0, rot=(0, .785, 0)); m.ring(0, 2.9, 0, .85, .06, GOLD, n=48, m=6, rot=(P2, 0, 0)); m.ring(0, 2.9, 0, .74, .03, '#ffe9a8', GLOW, 1.8, n=48, m=5, rot=(P2, 0, 0)); [m.box(math.cos(a) * 1.05, 2.9 + math.sin(a) * 1.05, 0, .3, .05, .05, GOLD, bev=0, top=(1, 1), rot=(0, 0, a)) for a in [i * T / 16 for i in range(16)]]; [torch(m, x, .27, z, s=2) for x in (-1.3, 1.3) for z in (-1.3, 1.3)]
    m = new('wp5'); pad(m, 1.4, '#4a4458', 9, .14) # veil: a gate that stands open
    for q in (-1, 1): m.box(q * .75, 1.5, 0, .42, 2.8, .5, '#3a3448', bev=.08, top=(.75, .8)); m.box(q * .75, 3.1, 0, .3, .5, .36, '#4a4458', bev=.1, top=(.1, .1)); m.box(q * 1.12, .7, 0, .3, 1.2, .3, '#3a3448', bev=.08, top=(.5, .6), rot=(0, 0, q * .12))
    m.box(0, 2.72, 0, 1.6, .34, .42, '#4a4458', bev=.1); m.box(0, 1.35, 0, 1.12, 2.4, .05, '#b890ff', GLOW, .9, bev=0); m.box(0, 1.35, 0, .6, 1.7, .08, '#ecdcff', GLOW, 1.3, bev=0); m.ball(0, 3.05, 0, .26, .26, .26, '#d9b8ff', GLOW, 1.6, n=10); [m.box(math.cos(a) * 1.2, .5 + (i % 3) * .5, math.sin(a) * 1.2, .16, .3, .1, '#5a5270', bev=.2, rot=(.3 * i, a, .4)) for i, a in enumerate([k * T / 8 for k in range(8)]) if abs(math.sin(a)) > .3]
    m = new('wp6'); m.box(0, .1, 0, 2.6, .2, 2.6, '#2c3138', bev=.1) # circuit: a stacked mind
    for i in range(6): s = 1.7 - i * .17; m.box(0, .5 + i * .5, 0, s, .4, s, '#39414c' if i % 2 else '#2b323c', bev=.06, rot=(0, i * .16, 0)); m.box(0, .74 + i * .5, 0, s * .9, .06, s * .9, '#6ff2e6', GLOW, 1.3, bev=0, rot=(0, i * .16, 0))
    m.cyl(0, 3.9, 0, .06, .02, 1.2, STEEL, 8, bev=0); m.ball(0, 3.6, 0, .36, .36, .36, '#a8fff4', GLOW, 1.7, n=12); [m.box(x, .7, z, .34, 1.1, .34, '#39414c', bev=.08) or m.box(x, 1.27, z, .24, .04, .24, '#6ff2e6', GLOW, 1.4, bev=0) for x in (-1.05, 1.05) for z in (-1.05, 1.05)]; [m.box(x, .22, 0, .05, .03, 2.4, '#6ff2e6', GLOW, 1, bev=0) for x in (-1.2, -.95, .95, 1.2)]
    m = new('wp7'); pad(m, 1.3, '#8d98a6', 24, .16) # chrome: a colossus
    for q in (-1, 1): m.box(q * .28, .3, .08, .34, .2, .6, '#6d7682', bev=.15); m.box(q * .27, .8, 0, .28, .9, .32, HULL, bev=.15, top=(.85, .85)); m.ball(q * .27, 1.24, .04, .32, .28, .34, DK, n=12); m.box(q * .24, 1.62, 0, .34, .8, .38, HULL, bev=.15, top=(1.1, 1.05)); m.ball(q * .72, 3.0, 0, .56, .5, .54, HULL, n=14); m.box(q * .82, 2.45, .02, .22, .8, .26, DK, bev=.2, rot=(0, 0, q * .12)); m.box(q * .88, 1.88, .1, .28, .7, .32, HULL, bev=.15, rot=(-.2, 0, 0)); m.box(q * .88, 1.44, .18, .2, .24, .24, DK, bev=.2)
    m.box(0, 2.08, 0, .72, .3, .42, DK, bev=.15); m.box(0, 2.62, 0, 1.0, .9, .56, HULL, bev=.12, top=(1.2, 1.1)); m.box(0, 2.72, .32, .5, .4, .06, '#888', TINT, bev=.1); m.cyl(0, 2.72, .37, .13, .13, .04, '#8feaff', 16, GLOW, 1.8, bev=0, rot=(P2, 0, 0)); m.cyl(0, 3.2, 0, .14, .13, .2, DK, 12, bev=0); m.box(0, 3.48, .02, .36, .42, .4, HULL, bev=.15, top=(.8, .85)); m.box(0, 3.5, .215, .28, .07, .03, '#8feaff', GLOW, 1.8, bev=0); m.box(0, 3.74, -.02, .06, .16, .4, '#888', TINT, bev=0)
    m = new('wp8'); pad(m, 1.5, '#7f98a4', 28, .14); m.cyl(0, .2, 0, 1.3, 1.3, .06, '#4fb8d8', 28, GLOW, .5, bev=0) # tide: a lighthouse on a spiral shell
    for i in range(26): t = i / 26; a = t * T * 2.2; r = .95 * (1 - t * .6); m.box(math.cos(a) * r, .35 + t * 1.7, math.sin(a) * r, .42 * (1 - t * .4), .4 * (1 - t * .3), .42 * (1 - t * .4), '#d9e6ea' if i % 2 else '#a8c6d0', bev=.2, rot=(0, -a, 0))
    m.cyl(0, 1.9, 0, .5, .26, 3.4, WHITE, 18, WALL, bev=0); m.cyl(0, 3.64, 0, .42, .4, .1, STEEL, 18); m.cyl(0, 3.92, 0, .22, .22, .46, '#d8fbff', 14, GLOW, 2, bev=0); m.dome(0, 4.16, 0, .32, '#3f8fa6', .9, n=16, tip=GOLD); [m.cyl(math.cos(a) * .3, 3.92, math.sin(a) * .3, .015, .015, .5, STEEL, 5, bev=0) for a in [i * T / 8 for i in range(8)]]
    m = new('wp9'); pad(m, 1.3, '#93a2b4', 24, .14) # gale: a sail spire
    m.cyl(0, 2.1, 0, .2, .08, 4, WHITE, 12, bev=0)
    for k in range(3):
        a0 = k * T / 3
        for i in range(9): t = i / 9; a = a0 + t * 1.5; r = .95 * math.sin((t * .85 + .12) * math.pi) + .12; m.box(math.cos(a) * r * .5, .6 + t * 3.2, math.sin(a) * r * .5, r, .4, .035, '#e8f1f8' if i % 2 else '#c4d8e8', bev=0, rot=(0, -a, .12))
    m.ring(0, 4.15, 0, .42, .03, GOLD, n=32, m=5); m.ball(0, 4.3, 0, .2, .2, .2, '#dff4ff', GLOW, 1.8, n=10); [m.cyl(math.cos(a) * 1.05, .7, math.sin(a) * 1.05, .05, .03, 1.1, STEEL, 8, bev=0) or m.box(math.cos(a) * 1.05, 1.25, math.sin(a) * 1.05, .5, .1, .02, WHITE, bev=0, rot=(0, a, .7)) or m.box(math.cos(a) * 1.05, 1.25, math.sin(a) * 1.05, .5, .1, .02, WHITE, bev=0, rot=(0, a, 2.3)) for a in [i * T / 5 for i in range(5)]]
    m = new('wp10'); m.box(0, .12, 0, 2.6, .24, 2, WHITE, bev=.06); m.box(0, .34, 0, 2.2, .2, 1.6, '#d9cdb0', bev=.06); m.box(0, 1.1, 0, 1.6, 1.3, 1.1, '#e3d3a4', WALL, bev=.02); m.columns([(x, z) for x in (-.9, -.54, -.18, .18, .54, .9) for z in (-.68, .68)], .44, 1.3, .075); m.box(0, 1.82, 0, 2.1, .16, 1.6, WHITE, bev=.08); m.cyl(0, 2.2, 0, .5, .46, .6, WHITE, 24, WALL, bev=0); m.dome(0, 2.5, 0, .5, GOLD, 1.05, n=26); m.cyl(0, 3.3, 0, .34, .34, .07, GOLD, 26, rot=(P2, .4, 0)); m.ring(0, 3.3, 0, .34, .035, '#ffe9a8', GLOW, 1, n=28, m=5, rot=(P2, .4, 0)); [m.cyl(1.05 + (i % 3) * .1 - .1, .5 + i // 3 * .06, .85 + (i % 2) * .1, .12, .12, .05, GOLD, 12, bev=0) for i in range(12)] # fortune: the great exchange
    m = new('wp11'); pad(m, 1.4, '#6a6478', 24, .14) # hours: an hourglass between two worlds
    for s, y in ((-1, 1.35), (1, 2.45)): m.cyl(0, y, 0, .62 if s < 0 else .1, .1 if s < 0 else .62, 1.1, '#b9a0e6', 20, GLOW, .55, bev=0)
    for y in (.72, 3.08): m.cyl(0, y, 0, .86, .86, .16, GOLD, 24)
    m.cyl(0, .4, 0, .5, .8, .5, '#4a4466', 16); m.cyl(0, 1.05, 0, .46, .02, .5, '#ffe9a8', 16, GLOW, 1.6, bev=0); [m.cyl(math.cos(a) * .74, 1.9, math.sin(a) * .74, .045, .045, 2.3, GOLD, 8, bev=0) for a in [i * T / 6 for i in range(6)]]; m.ring(0, 1.9, 0, 1.3, .06, '#6a5a9a', n=52, m=6, rot=(.35, 0, .3)); m.ring(0, 1.9, 0, 1.22, .015, '#d9c4ff', GLOW, 1.8, n=52, m=4, rot=(.35, 0, .3)); [m.box(0, 0, 0, .001, .001, .001, GOLD, bev=0)]; m.dome(0, 3.16, 0, .5, '#4a4466', .7, n=18, tip=GOLD)
    return H
def tree_dead(m, x, y, z): m.cyl(x, y + .35, z, .05, .03, .8, '#3f382f', 6, bev=0, rot=(0, 0, .15)); [m.cyl(x - .1 + math.cos(a) * .14, y + .75 + a * .03, z + math.sin(a) * .14, .022, .008, .42, '#3f382f', 5, bev=0, rot=(math.sin(a) * .9, 0, -math.cos(a) * .9)) for a in (0, 1.6, 3.2, 4.8)]
def hullboat(m, x, y, z, w, l, c='#7a4c30', h=.24): # a rounded wooden or steel hull, bow towards +z
    b = bmesh.new(); L = []
    for t, k, up in ((-.5, .62, .1), (-.36, .9, .03), (0, 1, 0), (.25, .86, .02), (.42, .45, .08), (.52, .06, .16)): W = w / 2 * k; L.append([b.verts.new(p) for p in ((-W, h + up * l * .4, t * l), (-W * .8, h * .3, t * l), (0, 0 + up * .4, t * l * .94), (W * .8, h * .3, t * l), (W, h + up * l * .4, t * l), (W * .8, h * .8 + up * l * .4, t * l), (-W * .8, h * .8 + up * l * .4, t * l))])
    for A, B in zip(L, L[1:]): [b.faces.new((A[i], A[(i + 1) % 7], B[(i + 1) % 7], B[i])) for i in range(7)]
    b.faces.new(L[0]); b.faces.new(L[-1]); bmesh.ops.recalc_face_normals(b, faces=b.faces); m.done(b, m.at(x, y, z), c, NONE, 1); m.box(x, y + h * .82, z - l * .02, w * .74, .02, l * .8, '#b48a5a' if c != HULL else '#6d7682', bev=0)
def people():
    H = {}; P2 = math.pi / 2; new = lambda k: H.setdefault(k, M(hash_(k))); SKIN = '#b98a68'
    def soldier(m, x=0, y=0, z=0, cloth='#888', legs='#4a3b30', boots='#2b241f', stride=.14, aim=False, seat=False, f=TINT, arm=None):
        for q in (-1, 1):
            if seat: m.box(x + q * .1, y + .2, z + .07, .085, .1, .26, legs, bev=.2); m.box(x + q * .12, y + .06, z + .18, .08, .26, .09, boots, bev=.2)
            else: m.box(x + q * .06, y + .2, z + q * stride * .45, .09, .26, .1, legs, bev=.2, rot=(-q * stride * 1.6, 0, 0)); m.box(x + q * .065, y + .05, z + q * stride * .85 + .02, .09, .1, .16, boots, bev=.25)
        m.box(x, y + .44, z, .23, .28, .15, cloth, f, bev=.2, top=(1.12, 1)); m.box(x, y + .31, z, .235, .05, .16, '#4a3628', bev=.1); m.cyl(x, y + .6, z, .035, .035, .06, SKIN, 8, bev=0); m.ball(x, y + .68, z + .01, .135, .16, .145, SKIN, n=12)
        for q in (-1, 1):
            c, g = (arm, NONE) if arm else (cloth, f)
            if aim: m.box(x + q * .12, y + .48, z + .09, .07, .08, .22, c, g, bev=.2, rot=(.2, -q * .5, 0)); m.ball(x + q * .06, y + .46, z + .2, .06, .06, .06, SKIN, n=6)
            else: m.box(x + q * .155, y + .44, z + q * .02, .07, .26, .08, c, g, bev=.25, rot=(-q * .3, 0, q * .12)); m.ball(x + q * .175, y + .3, z + q * .08, .06, .06, .06, SKIN, n=6)
    def helm(m, y, c, x=0, z=0, n=14): m.ball(x, y, z, .17, .17, .18, c, n=n, cut=0)
    def rifle(m, y, l, c=DARK, stock=WOOD, z=0): m.box(.05, y, .1 + z, .035, .05, .26, stock, bev=.1); m.cyl(.05, y + .015, .1 + l / 2 + z, .013, .013, l, c, 6, bev=0, rot=(P2, 0, 0))
    m = new('u00'); soldier(m, legs='#8a6a4a'); m.ball(0, .7, 0, .16, .13, .17, '#5a4030', n=10, cut=0); m.cyl(.2, .5, .1, .014, .014, 1.05, WOOD, 6, bev=0); m.cyl(.2, 1.08, .1, .035, 0, .15, STEEL, 6, bev=0); m.cyl(-.2, .42, .13, .17, .17, .03, '#8a5a34', 18, bev=.2, rot=(P2, 0, 0)); m.cyl(-.2, .42, .15, .05, .03, .04, GOLD, 10, bev=0, rot=(P2, 0, 0)); m.ring(-.2, .42, .14, .16, .012, GOLD, n=20, m=4, rot=(P2, 0, 0))
    m = new('u01'); soldier(m, legs='#e3dccb', aim=True); m.cyl(0, .77, 0, .13, .13, .02, '#23222a', 14, bev=0); m.box(0, .81, 0, .15, .08, .14, '#23222a', bev=.2, top=(.8, .8)); m.box(0, .8, .075, .04, .07, .01, GOLD, bev=0); m.box(0, .44, .08, .035, .3, .01, '#efe9dc', bev=0, rot=(0, 0, .6)); rifle(m, .47, .55, '#5a5f68'); m.cyl(.05, .485, .78, .006, .002, .18, STEEL, 5, bev=0, rot=(P2, 0, 0))
    m = new('u02'); G_ = '#566046'; soldier(m, legs=G_, aim=True, arm=G_); helm(m, .7, G_); m.cyl(0, .705, .01, .11, .1, .02, G_, 14, bev=0); m.box(0, .46, -.12, .2, .24, .1, '#49523b', bev=.2); m.box(0, .36, .09, .22, .07, .04, '#6b6a48', bev=.2); rifle(m, .47, .34, DARK, DARK); m.box(.05, .42, .16, .03, .09, .05, DARK, bev=0)
    m = new('u03'); A_ = '#d9dee4'; soldier(m, legs=DK, boots=A_, aim=True, arm=A_); m.ball(0, .69, .01, .19, .2, .2, A_, n=14); m.box(0, .69, .09, .14, .05, .05, CYAN, GLOW, 1.4, bev=0); [m.ball(q * .155, .56, 0, .14, .12, .15, A_, n=10) or m.box(q * .065, .3, q * .06, .1, .1, .12, A_, bev=.25) for q in (-1, 1)]; m.box(0, .5, -.13, .2, .26, .12, A_, bev=.2); [m.cyl(q * .05, .34, -.13, .03, .035, .06, CYAN, 8, GLOW, 1.2, bev=0) for q in (-1, 1)]; m.box(.05, .47, .26, .06, .09, .44, A_, bev=.2); m.box(.05, .48, .5, .03, .04, .05, CYAN, GLOW, 1.6, bev=0)
    def horse(m, c, mane):
        m.box(0, .5, 0, .2, .24, .62, c, bev=.3, top=(.9, 1)); m.ball(0, .52, -.24, .24, .28, .26, c, n=12); m.ball(0, .52, .24, .22, .28, .26, c, n=12); m.box(0, .72, .38, .11, .36, .17, c, bev=.25, rot=(.6, 0, 0), top=(.8, .8)); m.box(0, .87, .54, .09, .12, .26, c, bev=.3, rot=(.35, 0, 0)); [m.box(q * .035, .96, .44, .025, .07, .03, c, bev=0) for q in (-1, 1)]; m.box(0, .8, .3, .035, .32, .09, mane, bev=0, rot=(.6, 0, 0)); m.box(0, .46, -.38, .05, .34, .06, mane, bev=.2, rot=(.25, 0, 0))
        for i, (x, z, a) in enumerate(((-.07, .22, .45), (.07, .24, -.25), (-.07, -.24, -.4), (.07, -.22, .3))): m.box(x, .3, z + a * .1, .065, .26, .08, c, bev=.2, rot=(-a, 0, 0)); m.box(x, .1, z + a * .2, .05, .2, .055, mane, bev=.2, rot=(a * .5, 0, 0))
    m = new('u10'); horse(m, '#8a5a3a', '#2e1f16'); m.box(0, .63, -.02, .22, .03, .24, '#888', TINT, bev=0); soldier(m, y=.42, seat=True, legs='#8a6a4a'); m.ball(0, 1.12, 0, .16, .13, .17, '#5a4030', n=10, cut=0); m.cyl(.2, .92, .25, .014, .01, 1.3, WOOD, 6, bev=0, rot=(1.25, 0, 0)); m.cyl(.2, 1.14, .9, .03, 0, .14, STEEL, 6, bev=0, rot=(1.25, 0, 0))
    m = new('u11'); horse(m, '#4a3a34', '#1d1613'); m.box(0, .52, 0, .24, .26, .4, '#888', TINT, bev=.1); m.box(0, .55, .3, .24, .26, .16, STEEL, bev=.2); soldier(m, y=.42, seat=True, legs=STEEL, boots=STEEL, arm=STEEL); helm(m, 1.1, STEEL); m.box(0, 1.1, .08, .12, .1, .03, '#5a6068', bev=.1); m.box(0, 1.24, -.03, .02, .1, .16, '#c8402f', bev=0); m.box(.2, 1.02, .16, .025, .5, .05, '#cfd6de', bev=0, rot=(.7, 0, 0), top=(.4, .4))
    m = new('u12'); O_ = '#5f6a4a'; m.box(0, .24, 0, .44, .2, .95, O_, bev=.15, top=(.95, .8)); m.box(0, .3, .4, .5, .06, .22, O_, bev=0, rot=(.5, 0, 0))
    for q in (-1, 1):
        m.box(q * .29, .16, 0, .15, .24, 1.02, '#2e3029', bev=.35); m.box(q * .29, .3, 0, .17, .03, 1.0, O_, bev=0); [m.cyl(q * .37, .13, z, .075, .075, .02, '#4b5240', 12, bev=0, rot=(0, 0, P2)) for z in (-.38, -.19, 0, .19, .38)]; [m.box(q * .29, .285, -.46 + i * .077, .16, .012, .03, '#20221d', bev=0) for i in range(0)]
    m.box(0, .44, -.06, .4, .19, .48, O_, bev=.18, top=(.82, .8)); m.box(0, .45, -.06, .41, .05, .3, '#888', TINT, bev=0); m.cyl(-.08, .56, -.12, .09, .09, .04, O_, 14); m.cyl(0, .45, .55, .03, .026, .75, '#4b5240', 10, bev=0, rot=(P2, 0, 0)); m.cyl(0, .45, .92, .04, .04, .08, DARK, 10, bev=0, rot=(P2, 0, 0)); m.cyl(.14, .72, -.22, .005, .003, .4, DARK, 4, bev=0); m.box(0, .3, -.5, .36, .12, .08, '#4b5240', bev=.1); [m.box(q * .15, .33, .455, .05, .04, .02, GLASS, GLOW, 1, bev=0) for q in (-1, 1)]
    m = new('u13'); m.box(0, .95, 0, .42, .26, .66, HULL, bev=.2, top=(.75, .8)); m.box(0, .8, 0, .3, .12, .5, DK, bev=.15); m.box(0, 1.1, -.04, .28, .1, .34, '#888', TINT, bev=.2); m.box(0, .97, .31, .26, .05, .06, '#ff6a4a', GLOW, 1.8, bev=0); m.cyl(.2, .92, .42, .035, .03, .56, DARK, 8, bev=0, rot=(P2, 0, 0)); m.cyl(-.2, .92, .42, .035, .03, .56, DARK, 8, bev=0, rot=(P2, 0, 0)); m.box(0, 1.2, -.2, .3, .08, .14, HULL, bev=.15)
    for x in (-1, 1):
        for z in (-1, 1): m.ball(x * .22, .84, z * .26, .16, .16, .16, DK, n=10); m.box(x * .34, .68, z * .33, .09, .42, .12, HULL, bev=.2, rot=(z * -.2, 0, x * .55)); m.ball(x * .45, .5, z * .37, .11, .11, .11, DK, n=8); m.box(x * .48, .26, z * .4, .075, .5, .09, HULL, bev=.2, top=(1.3, 1.3), rot=(0, 0, x * -.1)); m.box(x * .5, .03, z * .41, .15, .06, .18, DK, bev=.2)
    def wheel(m, x, y, z, r, c=WOOD): m.ring(x, y, z, r, r * .1, c, n=20, m=5, rot=(0, 0, P2)); m.cyl(x, y, z, r * .16, r * .16, r * .3, c, 8, bev=0, rot=(0, 0, P2)); [m.box(x, y, z, r * .08, r * 1.9, r * .1, c, bev=0, rot=(a, 0, 0)) for a in (0, .785, 1.57, 2.356)]
    m = new('u20'); [m.box(q * .17, .2, 0, .06, .08, .85, WOOD, bev=.1) for q in (-1, 1)]; [m.box(0, .2, z, .38, .07, .07, WOOD, bev=.1) for z in (-.38, 0, .38)]; [wheel(m, q * .25, .16, z, .15) for q in (-1, 1) for z in (-.28, .28)]; [m.box(q * .17, .46, .06, .06, .5, .06, WOOD, bev=0) or m.box(q * .17, .4, -.12, .04, .46, .04, WOOD, bev=0, rot=(.7, 0, 0)) for q in (-1, 1)]; m.cyl(0, .7, .06, .04, .04, .42, WOOD, 8, bev=0, rot=(0, 0, P2)); m.cyl(0, .62, -.2, .028, .02, .95, WOOD, 7, bev=0, rot=(-1.05, 0, 0)); m.ball(0, .9, -.6, .18, .18, .18, STONE, n=8); m.box(0, .28, .2, .22, .1, .14, '#888', TINT, bev=.1)
    m = new('u21'); wheel(m, -.2, .23, 0, .22); wheel(m, .2, .23, 0, .22); m.cyl(0, .34, .14, .085, .06, .8, '#a8844a', 14, bev=0, rot=(P2 - .16, 0, 0)); [m.ring(0, .34 + z * .16, .14 + z, .078, .012, '#8a6a34', n=14, m=4, rot=(P2 - .16, 0, 0)) for z in (-.32, 0, .34)]; m.ball(0, .27, -.28, .1, .1, .1, '#a8844a', n=8); [m.box(q * .07, .2, -.28, .05, .1, .7, WOOD, bev=.1, rot=(-.22, 0, 0)) for q in (-1, 1)]; m.box(0, .36, -.05, .3, .08, .1, '#888', TINT, bev=.1); [m.ball(.36 + (i % 2) * .08, .05 + (i // 4) * .07, -.2 + (i % 4) * .07, .085, .085, .085, DARK, n=6) for i in range(6)]
    m = new('u22'); m.box(0, .2, -.05, .42, .16, .8, O_, bev=.15); [m.box(q * .25, .14, -.05, .12, .2, .84, '#2e3029', bev=.35) for q in (-1, 1)]; m.box(0, .36, -.2, .4, .2, .4, O_, bev=.12, top=(.85, .8)); m.box(0, .37, -.2, .41, .05, .24, '#888', TINT, bev=0); m.cyl(0, .68, .28, .05, .04, 1.2, '#4b5240', 12, bev=0, rot=(P2 - .55, 0, 0)); m.box(0, .97, .76, .1, .1, .12, DARK, bev=.2, rot=(-.55, 0, 0)); m.box(0, .13, -.52, .5, .2, .06, O_, bev=0, rot=(-.4, 0, 0))
    m = new('u23'); m.cyl(0, .22, 0, .46, .38, .14, HULL, 20); m.ring(0, .14, 0, .38, .03, CYAN, GLOW, 1.6, n=28, m=5); m.box(0, .36, -.08, .4, .2, .46, HULL, bev=.2, top=(.8, .8)); m.box(0, .37, -.08, .41, .06, .3, '#888', TINT, bev=0); [m.box(q * .09, .48, .36, .05, .1, .95, DK, bev=.15) for q in (-1, 1)]; [m.box(0, .48, -.04 + i * .2, .13, .05, .05, '#c9a0ff', GLOW, 1.6, bev=0) for i in range(5)]; m.ball(0, .48, .84, .12, .12, .12, '#e2c8ff', GLOW, 1.8, n=8)
    # boats sail towards +z
    m = new('b0'); hullboat(m, 0, .02, 0, .36, 1.2); m.cyl(0, .7, .05, .025, .018, 1, WOOD, 6, bev=0); m.box(0, .8, .1, .66, .56, .02, WHITE, TINT, bev=0, rot=(.08, 0, 0)); m.box(0, 1.1, .08, .74, .03, .03, WOOD, bev=0); [m.box(q * .28, .16, z, .4, .015, .04, WOOD, bev=0, rot=(0, 0, q * .35)) for q in (-1, 1) for z in (-.3, -.1, .1, .3)]
    m = new('b1'); hullboat(m, 0, .02, 0, .42, 1.5, '#6a4028', .34); m.box(0, .46, -.58, .38, .24, .34, '#7d5030', WALL, bev=.05); m.box(0, .29, 0, .44, .04, 1.1, '#c9a04a', bev=0)
    for z, h in ((-.38, 1.2), (.02, 1.45), (.42, 1.2)): m.cyl(0, .35 + h / 2, z, .022, .014, h, WOOD, 6, bev=0); m.box(0, .35 + h * .42, z + .06, .72, h * .38, .02, WHITE, bev=0, rot=(.07, 0, 0)); m.box(0, .35 + h * .8, z + .05, .54, h * .28, .02, WHITE, TINT, bev=0, rot=(.07, 0, 0))
    m.cyl(0, .5, .86, .015, .01, .4, WOOD, 5, bev=0, rot=(P2 - .4, 0, 0)); [m.box(q * .2, .22, -.35 + i * .2, .05, .04, .05, DARK, bev=0) for q in (-1, 1) for i in range(5)]
    m = new('b2'); hullboat(m, 0, .02, 0, .4, 1.9, HULL, .26); m.box(0, .36, -.05, .26, .2, .66, HULL, bev=.08); m.box(0, .54, .08, .22, .18, .24, HULL, WALL, bev=.08, top=(.85, .8)); m.box(0, .37, -.05, .27, .05, .5, '#888', TINT, bev=0); m.cyl(0, .62, -.22, .07, .06, .26, DK, 12, bev=0); m.cyl(0, .82, .08, .012, .006, .5, STEEL, 5, bev=0); m.box(0, .84, .08, .18, .03, .03, STEEL, bev=0)
    for z, d in ((.42, 1), (.62, 1), (-.58, -1)): m.box(0, .34 + (.06 if z == .42 else 0), z, .17, .09, .18, DK, bev=.2); [m.cyl(q * .04, .36 + (.06 if z == .42 else 0), z + d * .18, .013, .011, .26, DARK, 6, bev=0, rot=(P2, 0, 0)) for q in (-1, 1)]
    m = new('b3'); m.box(0, .32, 0, .42, .14, 1.7, HULL, bev=.25, top=(.8, .92)); m.box(0, .46, -.1, .3, .18, .8, HULL, bev=.25, top=(.6, .7)); m.box(0, .47, -.1, .31, .05, .5, '#888', TINT, bev=0); m.box(0, .5, .24, .18, .06, .1, CYAN, GLOW, 1.2, bev=0); m.box(0, .22, 0, .3, .03, 1.5, CYAN, GLOW, 1.2, bev=0); [m.box(q * .36, .2, 0, .07, .13, 1.3, HULL, bev=.3) or m.box(q * .28, .27, 0, .16, .03, .5, HULL, bev=.1, rot=(0, 0, q * -.5)) for q in (-1, 1)]; m.box(0, .44, .62, .1, .07, .26, DK, bev=.2)
    # aircraft flies towards +z like the troops
    m = new('plane'); m.cyl(0, 0, .02, .075, .035, .95, '#c9d0d8', 12, bev=0, rot=(P2, 0, 0)); m.cyl(0, 0, .58, .035, .002, .2, DK, 12, bev=0, rot=(P2, 0, 0)); m.ball(0, .06, .22, .09, .1, .28, '#22384a', n=10)
    for q in (-1, 1): m.box(q * .3, 0, -.06, .5, .025, .34, '#c9d0d8', bev=0, rot=(0, q * .45, 0), top=(1, .8)); m.box(q * .46, .016, -.14, .18, .015, .2, '#888', TINT, bev=0, rot=(0, q * .45, 0)); m.box(q * .16, 0, -.44, .24, .02, .14, '#c9d0d8', bev=0, rot=(0, q * .4, 0)); m.box(q * .07, .11, -.42, .02, .2, .16, '#888', TINT, bev=0, rot=(-.4, 0, -q * .25)); m.cyl(q * .045, 0, -.5, .045, .04, .12, DK, 10, bev=0, rot=(P2, 0, 0)); m.cyl(q * .045, 0, -.565, .03, .03, .01, '#ffb070', 10, GLOW, 1.8, bev=0, rot=(P2, 0, 0))
    return H

# ---------------- shading and packing ----------------
def pack(m, few=False, rays=40): # few: cottage windows, not office blocks
    b = m.bm; b.normal_update(); hi = V((max(v.co.x for v in b.verts), max(v.co.y for v in b.verts), max(v.co.z for v in b.verts))); lo = V((min(v.co.x for v in b.verts), min(v.co.y for v in b.verts), min(v.co.z for v in b.verts))); size = (hi - lo).length
    long = [e for e in b.edges if e.calc_length() > size * .3 and len(e.link_faces) == 2]
    if len(b.faces) < 900 and long: bmesh.ops.subdivide_edges(b, edges=long, cuts=2, use_grid_fill=True)
    bmesh.ops.triangulate(b, faces=b.faces); b.normal_update(); b.verts.ensure_lookup_table(); tree = BVHTree.FromBMesh(b)
    reach = min(size * .35, 1.4); D = []; g = math.pi * (3 - math.sqrt(5))
    for i in range(rays): z = math.sqrt(1 - (i + .5) / rays); r = math.sqrt(1 - z * z); D.append(V((math.cos(g * i) * r, math.sin(g * i) * r, z)))
    cache = {}; verts = {}; out = []; idx = []; top = max(abs(x) for x in (*hi, *lo)); K = 32000 / top
    def ao(v, n):
        k = (v.index, round(n.x, 1), round(n.y, 1), round(n.z, 1))
        if k in cache: return cache[k]
        q = n.to_track_quat('Z', 'Y'); o = v.co + n * size * .0025; hit = 0
        for d in D:
            w = q @ d
            if m.ground and w.y < -1e-3 and -o.y / w.y < reach: hit += .75 * (1 - (-o.y / w.y) / reach); continue
            t = tree.ray_cast(o, w, reach)
            if t[0]: hit += 1 - .55 * t[3] / reach
        cache[k] = r = 1 - hit / rays; return r
    for f in b.faces:
        c, fl, g_ = m.pal[f.material_index]
        for v in f.verts:
            n = V((0, 0, 0))
            for x in v.link_faces:
                if x.normal.dot(f.normal) > .72: n += x.normal * max(1e-6, x.calc_area())
            n = n.normalized() if n.length > 1e-9 else f.normal; a = 1 if fl == GLOW else .42 + .58 * max(0, ao(v, n)) ** 1.1; col = tuple(int(round(255 * math.sqrt(a * (1 if fl == TINT else x ** 2.2)))) for x in c)
            q = (*(int(round(x * K)) for x in v.co), *(int(round(x * 127)) for x in n), *col, fl | (min(63, int(g_ * (32 if few and fl == WALL else 16))) << 2)); i = verts.get(q)
            if i is None: i = verts[q] = len(out); out.append(q)
            idx.append(i)
    data = struct.pack('<IIf', len(out), len(idx), top / 32000) + b''.join(struct.pack('<3h', *q[:3]) for q in out) + b''.join(struct.pack('<3b', *q[3:6]) for q in out) + b''.join(struct.pack('<4B', *q[6:]) for q in out)
    return data + bytes(-len(data) % 2) + struct.pack(f'<{len(idx)}H', *idx) if len(out) < 65536 else sys.exit('too many vertices'), len(idx) // 3
FEW = {'h00', 'h01', 'h02', 'h03', 'h10', 'h11', 'h12', 'h13', 'shop0', 'shop1', 'fort0', 'fort1', 'fort2', 'temple2', 'field0', 'pier0', 'rig0', 'w3', 'w4', 'barracks0', 'dock0', 'crypt0', 'b1'}
GROUPS = {'ships': ships, 'houses': houses, 'trees': trees, 'works': works, 'halls2': halls2, 'people': people}
def make(group): return {k: pack(m, k in FEW) for k, m in GROUPS[group]().items()}
if __name__ == '__main__':
    R = {}
    with Pool(4) as p:
        for r in p.imap_unordered(make, GROUPS): R.update(r)
    print(len(R), 'models', sum(v[1] for v in R.values()), 'triangles', sum(len(v[0]) for v in R.values()) // 1024, 'KB')
    with open(HERE + '/../models.js', 'w') as f: f.write('// Made by tools/models.py with Blender. Do not edit by hand.\nconst MODELS = {\n' + ''.join(f"{json.dumps(k)}: '{base64.b64encode(v[0]).decode()}',\n" for k, v in sorted(R.items())) + '};\nif (typeof module !== \'undefined\') module.exports = MODELS;\n')
