# Builds every model in the game with Blender's Python module and packs them into models.js.
#   pip install bpy     (Python 3.13)     then     python tools/models.py
# Game axes: y up, one unit is about a street block. Ships fly towards -z; troops, boats and aircraft face +z.
import bpy, bmesh, math, random, json, sys, os, base64, struct, zlib
from mathutils import Vector as V, Matrix, Euler, noise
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

# ---------------- finer tools: organic tubes, windows, leaves, rock ----------------
def tube(m, P, c, f=NONE, g=1, n=10, cap=True): # skin through ellipses (x, y, z, half width, half depth) along a path
    b = bmesh.new(); L = []
    for i, p in enumerate(P):
        o = V(p[:3]); t = (V(P[min(i + 1, len(P) - 1)][:3]) - V(P[max(i - 1, 0)][:3])).normalized(); s = V((1, 0, 0)); s = s - t * s.dot(t); s = s.normalized() if s.length > .2 else (V((0, 0, 1)) - t * t.z).normalized(); u = t.cross(s)
        L.append([b.verts.new(o + s * math.cos(k / n * 6.2832) * p[3] + u * math.sin(k / n * 6.2832) * p[4]) for k in range(n)])
    for A, B in zip(L, L[1:]): [b.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k])) for k in range(n)]
    if cap: b.faces.new(L[0]); b.faces.new(L[-1])
    bmesh.ops.recalc_face_normals(b, faces=b.faces); m.done(b, Matrix.Identity(4), c, f, g)
def side(m, x, y, z, ry, w, h, d, c, f=NONE, g=1, out=0): # a box laid on a wall that faces ry
    m.box(x + math.sin(ry) * out, y, z + math.cos(ry) * out, w, h, d, c, f, g, bev=0, rot=(0, ry, 0))
def win(m, x, y, z, ry=0, w=.11, h=.15, trim='#6e4c30', shut=None):
    side(m, x, y, z, ry, w * 1.35, h * 1.25, .03, trim); side(m, x, y, z, ry, w, h, .034, GLASS, GLOW, 1, .003); side(m, x, y - h * .68, z, ry, w * 1.6, .025, .07, trim)
    if shut: [m.box(x + math.cos(ry) * q * w * 1.05, y, z - math.sin(ry) * q * w * 1.05, w * .5, h * 1.15, .035, shut, bev=0, rot=(0, ry, 0)) for q in (-1, 1)]
def door(m, x, z, ry=0, c='#5a3a24', w=.16, h=.3, trim='#6e4c30', y=0): side(m, x, y + h / 2, z, ry, w * 1.35, h * 1.1, .035, trim); side(m, x, y + h / 2, z, ry, w, h, .045, c); side(m, x, y + .02, z, ry, w * 1.6, .04, .16, STONE)
def beams(m, w, h, d, y=0, c='#5a3d28', x=0, z=0): # half-timbering
    for a in (-1, 1):
        for b in (-1, 1): m.box(x + a * w / 2, y + h / 2, z + b * d / 2, .05, h, .05, c, bev=0)
        for k in (.02, .5, .97): m.box(x + a * w / 2, y + h * k, z, .035, .04, d, c, bev=0); m.box(x, y + h * k, z + a * d / 2, w, .04, .035, c, bev=0)
        m.box(x - w * .3 * a, y + h * .74, z + a * d / 2, .035, h * .52, .03, c, bev=0, rot=(0, 0, .6)); m.box(x + w * .3 * a, y + h * .74, z + a * d / 2, .035, h * .52, .03, c, bev=0, rot=(0, 0, -.6))
def leafy(m, x, y, z, w, h, c, seed, k=70, s=.17): # a dark heart under leaf tufts, all lit as one soft ball
    r = random.Random(seed); N = m.bm.verts.layers.float_vector['n']; b = bmesh.new(); nl = b.verts.layers.float_vector.new('n'); bmesh.ops.create_icosphere(b, subdivisions=2, radius=.43)
    for v in b.verts: n = v.co.normalized(); v[nl] = n; v.co = V((v.co.x * w, v.co.y * h, v.co.z * w))
    m.done(b, m.at(x, y, z), c, NONE, 1, 0); [setattr(f, 'material_index', m.mat(c, NONE, 1, .5)) for f in list(m.bm.faces)[-80:]]
    for i in range(k):
        t = 1 - 2 * (i + .5) / k; q = math.sqrt(1 - t * t); a = i * 2.39996 + r.random(); n = V((math.cos(a) * q, t, math.sin(a) * q)); e = n.orthogonal().normalized(); e.rotate(Matrix.Rotation(r.random() * 6.28, 3, n)); f = n.cross(e); o = V((n.x * w, n.y * h, n.z * w)) * (.45 + r.random() * .09); z_ = s * r.uniform(.75, 1.3) * (w + h) / 2; lift = n * z_ * .28
        b = bmesh.new(); nl = b.verts.layers.float_vector.new('n'); P = [o - e * z_ - lift, o - f * z_ * .7 + lift * .3, o + e * z_ - lift, o + f * z_ * .7 + lift * .3]; vs = [b.verts.new(p) for p in P]; b.faces.new(vs).normal_update(); [v.__setitem__(nl, (n + v.co.normalized() * .3 + V((0, .25, 0))).normalized()) for v in vs]
        if b.faces[:][0].normal.dot(n) < 0: b.faces[:][0].normal_flip()
        m.done(b, m.at(x, y, z), c, NONE, 1); m.bm.faces.ensure_lookup_table(); m.bm.faces[-1].material_index = m.mat(c, NONE, 1, round(r.uniform(.82, 1.22) * (.86 + .2 * t), 1))
def soft(seed): m = M(seed); m.bm.verts.layers.float_vector.new('n'); return m
def stone(m, x, y, z, w, h, d, c, seed, rough=.45, sub=2, f=NONE, g=1, flat=False): # noise-carved rock
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=.5); o = V((seed * 3.7, seed * 1.3, seed * 5.1))
    for v in b.verts: n = v.co.normalized(); k = 1 + rough * (noise.noise(n * 1.6 + o) + .5 * noise.noise(n * 3.7 + o) + .25 * noise.noise(n * 8 + o)); v.co = V((n.x * w, n.y * h, n.z * d)) * .5 * k
    m.done(b, m.at(x, y, z), c, f, g); [setattr(q, 'material_index', m.mat(c, f, g, round(.92 + .2 * noise.noise(q.calc_center_median() * 5 / max(w, h, d) + o), 1))) for q in list(m.bm.faces)[-20 * 4 ** (sub - 1):]]

# ---------------- houses, six forms for each of four eras ----------------
def houses():
    H = {}; new = lambda k: H.setdefault(k, M(hash_(k))); P2 = math.pi / 2; pi = math.pi
    MUD, TIM, PLA, BRK, SLA = '#d6b684', '#6e4c30', '#f0e2c4', '#b8745a', '#64788e'; SH = '#4f7a78'
    def thatch(m, x, y, z, w, h, d, ry=0, wall=None): m.gable(x, y, z, w, h, d, THATCH, .1, ry=ry, wall=wall); m.gable(x, y + h * .74, z, w * .3, h * .3, d + .02, '#a27f3e', .03, ry=ry)
    def tiles(m, x, y, z, w, h, d, c=ROOF, ry=0, wall=None, over=.08): # roof with ridge cap and courses
        m.gable(x, y, z, w, h, d, c, over, ry=ry, wall=wall); L = math.hypot(w / 2 + over, h); a = math.atan2(h, w / 2 + over)
        for q in (-1, 1):
            for k in (.25, .5, .75): px, py = q * (w / 2 + over) * (1 - k), y + h * k + .012; m.box(x + px * math.cos(ry), py, z - px * math.sin(ry), .03, .02, d + over * 2, c, bev=0, rot=(0, ry, 0))
        m.cyl(x, y + h, z, .03, .03, d + over * 2, '#7d3a2a' if c == ROOF else DK, 6, bev=0, rot=(P2, 0, 0) if not ry else (0, 0, P2))
    def chim(m, x, y, z, h=.4, c=STONE): m.box(x, y, z, .13, h, .13, c, bev=0); m.box(x, y + h / 2, z, .17, .05, .17, c, bev=0); m.cyl(x, y + h / 2 + .06, z, .035, .03, .08, '#8a4a36', 6, bev=0)
    m = new('h00'); m.cyl(0, .2, 0, .36, .33, .4, MUD, 14, bev=0); m.cyl(0, .6, 0, .56, .02, .58, THATCH, 14, bev=0); m.cyl(0, .4, 0, .5, .555, .07, '#96763a', 14, bev=0); m.cyl(0, .86, 0, .1, .02, .12, '#96763a', 8, bev=0); door(m, 0, .34, h=.26); [m.cyl(math.cos(a) * .47, .19, math.sin(a) * .47, .018, .018, .38, TIM, 5, bev=0) for a in [i * .785 + .4 for i in range(8)]]; m.cyl(.45, .06, .35, .07, .06, .12, '#a0603c', 8, bev=0)
    m = new('h01'); m.box(0, .24, 0, .9, .48, .58, MUD, bev=.06); m.box(0, .5, 0, .94, .06, .62, '#b89564', bev=0); [m.box(q * .45, .56, 0, .05, .1, .62, MUD, bev=0) or m.box(0, .56, q * .29, .94, .1, .05, MUD, bev=0) for q in (-1, 1)]; m.box(-.22, .66, -.05, .34, .24, .32, MUD, bev=.08); [m.cyl(x, .44, 0, .022, .022, .74, TIM, 5, bev=0, rot=(P2, 0, 0)) for x in (-.35, -.12, .12, .35)]; door(m, .18, .3); win(m, -.2, .28, .3, w=.09, h=.09); win(m, .46, .28, 0, P2, .09, .09); [m.cyl(.33 + q * .05, .7, .2 - k * .0, .012, .012, .7, TIM, 4, bev=0, rot=(.25, 0, 0)) for q in (-1, 1) for k in (0,)]; m.box(.33, .66, .0, .22, .02, .22, '#c8705a', bev=0)
    m = new('h02'); m.box(0, .25, 0, .62, .5, .86, MUD, bev=0); thatch(m, 0, .5, 0, .62, .46, .86, wall=MUD); door(m, 0, .44); win(m, 0, .66, .44, 0, .08, .09); win(m, .32, .28, .1, P2, .1, .1); win(m, .32, .28, -.24, P2, .1, .1); win(m, -.32, .28, 0, -P2, .1, .1); [m.box(.48, .1 + i * .0, -.25 + i * .12, .2, .16, .02, TIM, bev=0) for i in range(3)]; [m.cyl(q * .3, .2, .56, .02, .02, .4, TIM, 5, bev=0) for q in (-1, 1)]
    m = new('h03'); m.box(0, .2, 0, 1.1, .4, .5, '#a5845a', bev=0); thatch(m, 0, .36, 0, .56, .5, 1.12, ry=P2, wall=TIM); [m.cyl(-.5 + i * .2, .2, q * .26, .03, .03, .4, TIM, 6, bev=0) for i in range(6) for q in (-1, 1)]; door(m, .1, .27, w=.2); [m.box(q * .62, .92, 0, .03, .5, .04, TIM, bev=0, rot=(s * .55, 0, 0)) for q in (-1, 1) for s in (-1, 1)]; m.box(.2, .9, 0, .16, .1, .14, STONE, bev=0)
    m = new('h04'); m.box(0, .12, 0, .7, .06, .6, TIM, bev=0); [m.cyl(a * .3, .06, b * .24, .035, .035, .26, TIM, 6, bev=0) for a in (-1, 1) for b in (-1, 1)]; m.box(0, .36, -.04, .62, .42, .46, '#b48a5a', bev=0); [m.box(-.31 + i * .078, .36, .195, .012, .42, .01, TIM, bev=0) for i in range(9)]; thatch(m, 0, .57, 0, .6, .36, .66, ry=P2); door(m, .1, .2, y=.15, h=.26); m.box(.1, .05, .4, .2, .03, .3, TIM, bev=0, rot=(.35, 0, 0)); win(m, -.18, .4, .2, w=.08, h=.08)
    m = new('h05'); [m.cyl(x, .16, z, r, r * .92, .32, '#c4a271', 12, bev=0) or m.cyl(x, .47, z, r * 1.35, .02, .36, THATCH, 12, bev=0) for x, z, r in ((-.25, -.1, .28), (.28, .15, .22))]; door(m, -.2, .18, h=.22, w=.13); [m.box(math.cos(a) * .62, .1, math.sin(a) * .55, .03, .2, .03, TIM, bev=0) for a in [i * .42 for i in range(15)]]; m.ball(.1, .08, -.42, .2, .16, .16, '#cbb07a', n=6)
    m = new('h10'); m.box(0, .08, 0, .72, .16, .96, STONE, bev=0); m.box(0, .42, 0, .66, .56, .9, PLA, bev=0); beams(m, .67, .56, .91, .14); tiles(m, 0, .7, 0, .66, .54, .9, wall=PLA); m.box(0, .95, .46, .035, .5, .02, TIM, bev=0); door(m, .12, .47, y=.1); win(m, -.16, .36, .46, 0, shut=SH); win(m, 0, .86, .46, 0, .1, .13); [win(m, q * .34, y, z, q * P2, .1, .13) for q in (-1, 1) for y in (.36, .58) for z in (-.24, .1) if y < .5]; chim(m, .18, 1.12, -.2, .44); m.box(-.44, .2, .1, .22, .4, .5, STONE, bev=0); m.box(-.46, .43, .1, .32, .04, .6, '#8c4a36', bev=0, rot=(0, 0, .35))
    m = new('h11'); m.cyl(-.24, .6, 0, .28, .25, 1.2, STONE, 16, bev=0); m.cyl(-.24, 1.2, 0, .29, .33, .1, STONE, 16, bev=0); m.cyl(-.24, 1.54, 0, .38, .01, .62, SLA, 16, bev=0); m.cyl(-.24, 1.9, 0, .012, .008, .2, STEEL, 4, bev=0); [win(m, -.24 + math.sin(a) * .265, y, math.cos(a) * .265, a, .06, .14) for a, y in ((0, .55), (0, .95), (-1.4, .75))]; m.box(.32, .3, 0, .62, .6, .52, PLA, bev=0); beams(m, .62, .6, .53, 0, x=.32); tiles(m, .32, .6, 0, .52, .4, .62, ry=P2, wall=PLA); door(m, .2, .28); win(m, .46, .32, .27, shut='#a4503a'); win(m, .64, .34, 0, P2)
    m = new('h12'); m.box(0, .3, 0, 1.06, .6, .56, '#e3d0ac', bev=0); m.box(0, .06, 0, 1.12, .12, .62, STONE, bev=0); tiles(m, 0, .6, 0, .56, .44, 1.06, '#9a5340', ry=P2, wall='#e3d0ac'); [win(m, x, .36, .285, 0, shut=SH) for x in (-.38, -.14, .38)]; door(m, .12, .29); [m.box(x, .8, .2, .18, .2, .2, PLA, bev=0) or m.gable(x, .9, .2, .18, .13, .22, ROOF, .03) or win(m, x, .8, .305, 0, .08, .1) for x in (-.25, .25)]; chim(m, -.4, 1.02, 0); chim(m, .4, 1.02, 0); [win(m, q * .53, .36, 0, q * P2) for q in (-1, 1)]
    m = new('h13'); m.box(0, .45, 0, .58, .9, .58, '#d8bd97', bev=0); [m.box(a * .29, .45, b * .29, .07, .9, .07, STONE, bev=0) for a in (-1, 1) for b in (-1, 1)]; m.box(0, .48, 0, .62, .04, .62, STONE, bev=0); m.hip(0, .9, 0, .58, .42, .58, ROOF); m.box(0, .24, .56, .46, .48, .54, PLA, bev=0); tiles(m, 0, .48, .56, .46, .32, .54, wall=PLA, over=.06); door(m, 0, .84); [win(m, q * .24, .27, .56, q * P2) for q in (-1, 1)]; [win(m, math.sin(a) * .3, .7, math.cos(a) * .3, a, .1, .16) for a in (0, P2, -P2, pi)]; chim(m, .2, 1.1, -.1, .36)
    m = new('h14') # a row of three narrow gabled fronts
    for i, (c, h, rc) in enumerate((('#e8cf9c', .84, ROOF), ('#c98a6a', 1.0, SLA), ('#dfe0cf', .78, '#8a4a36'))):
        x = (i - 1) * .36; m.box(x, h / 2, 0, .35, h, .62, c, bev=0); tiles(m, x, h, 0, .35, .32, .62, rc, wall=c, over=.02); door(m, x - .06, .315, w=.1, h=.24, c=['#3f6a5a', '#7a3a2a', '#3f527a'][i]); win(m, x + .08, .2, .315, 0, .08, .12); [win(m, x + q * .08, y, .315, 0, .07, .13, '#f4efe4') for q in (-1, 1) for y in (.5, .72) if y < h - .08]
        win(m, x, h + .1, .315, 0, .06, .08, '#f4efe4')
    m = new('h15'); m.cyl(0, .4, 0, .3, .22, .8, PLA, 12, bev=0); m.dome(0, .8, 0, .23, '#7a4c34', .7, n=12); door(m, 0, .29, h=.26); win(m, .24, .5, .08, 1.3, .07, .09); m.cyl(0, .86, .24, .035, .035, .2, TIM, 6, bev=0, rot=(P2, 0, 0)) # windmill
    for i in range(4): a = i * P2 + .3; m.box(math.cos(a) * .36, .86 + math.sin(a) * .36, .33, .7, .025, .02, TIM, bev=0, rot=(0, 0, a)); m.box(math.cos(a) * .42 - math.sin(a) * .05, .86 + math.sin(a) * .42 + math.cos(a) * .05, .33, .5, .1, .01, '#efe6d2', bev=0, rot=(0, 0, a))
    def crown(m, x, y, z, w, d, n=3, c='#9a958e'): # parapet, vents, tank
        [m.box(x + q * w / 2, y + .03, z, .04, .1, d, c, bev=0) or m.box(x, y + .03, z + q * d / 2, w, .1, .04, c, bev=0) for q in (-1, 1)]; m.box(x, y + .005, z, w, .02, d, '#7d7974', bev=0)
        for _ in range(n): m.box(x + m.r.uniform(-.3, .3) * w, y + .07, z + m.r.uniform(-.3, .3) * d, m.r.uniform(.1, .18), m.r.uniform(.08, .14), m.r.uniform(.1, .18), m.r.choice([STEEL, '#a7a39b', '#6d7682']), bev=0)
    def tank(m, x, y, z): [m.cyl(x + a * .06, y + .08, z + b * .06, .01, .01, .18, DARK, 4, bev=0) for a in (-1, 1) for b in (-1, 1)]; m.cyl(x, y + .24, z, .09, .09, .16, '#8a5f40', 10, bev=0); m.cyl(x, y + .36, z, .1, .005, .08, '#5f4430', 10, bev=0)
    m = new('h20'); m.box(0, .86, 0, .66, 1.72, .66, '#cfc4b0', WALL, bev=0); m.box(0, .1, 0, .74, .2, .74, '#8a8176', bev=0); [m.box(a * .33, .86, b * .33, .07, 1.72, .07, '#e4dac6', bev=0) for a in (-1, 1) for b in (-1, 1)]; [m.box(0, y, 0, .72, .04, .72, '#e4dac6', bev=0) for y in (.5, 1.1, 1.7)]; crown(m, 0, 1.74, 0, .7, .7); tank(m, .17, 1.76, -.15); m.box(0, .25, .4, .3, .03, .12, '#a4503a', bev=0); door(m, 0, .37, w=.14, h=.2, c=DARK, trim=STEEL)
    m = new('h21'); [m.box(0, y, 0, s, h, s, c, WALL, bev=0) or m.box(0, y + h / 2, 0, s * 1.05, .05, s * 1.05, '#e8e0d0', bev=0) or [m.box(a * s / 2, y, b * s / 2, .05, h, .05, '#e8e0d0', bev=0) for a in (-1, 1) for b in (-1, 1)] for y, s, h, c in ((.5, .82, 1, '#c9beb0'), (1.42, .6, .84, '#c4c9cc'), (2.14, .42, .6, '#d3d7da'))]; m.box(0, 2.6, 0, .26, .32, .26, '#d3d7da', WALL, bev=0); m.box(0, 2.86, 0, .2, .22, .2, STEEL, bev=0, top=(.3, .3)); m.cyl(0, 3.2, 0, .02, .006, .6, STEEL, 5, bev=0); [m.box(math.sin(a) * .42, .16, math.cos(a) * .42, .3, .3, .05, '#8a8176', bev=0, rot=(0, a, 0)) for a in (0, P2, -P2, pi)]
    m = new('h22'); m.box(0, .42, 0, 1.1, .84, .74, BRK, WALL, bev=0); m.box(0, .06, 0, 1.16, .12, .8, '#8a8176', bev=0); crown(m, 0, .86, 0, 1.12, .76, 2); [m.box(-.55 + i * .22, .42, q * .375, .05, .84, .03, '#9a5c46', bev=0) for i in range(6) for q in (-1, 1)]; [m.box(-.33 + i * .33, .95, 0, .26, .16, .5, '#9fb3bd', bev=0, top=(.3, 1)) for i in range(3)]; m.cyl(-.42, 1.25, -.22, .075, .055, .8, '#8a4e3c', 10, bev=0); m.cyl(-.42, 1.62, -.22, .07, .07, .05, '#e4dac6', 10, bev=0); m.box(.35, .16, .42, .3, .3, .12, STEEL, bev=0)
    m = new('h23'); m.box(-.16, .62, 0, .46, 1.24, 1.06, '#dccdaf', WALL, bev=0); m.box(.36, .4, .28, .58, .8, .5, '#e6d8bd', WALL, bev=0); crown(m, -.16, 1.26, 0, .48, 1.08); crown(m, .36, .82, .28, .6, .52, 1); [m.box(.1, y, -.24, .1, .025, .46, '#b8b1a4', bev=0) or m.box(.145, y + .05, -.24, .01, .09, .46, '#6d7682', bev=0) for y in (.35, .62, .89, 1.12)]; m.box(.4, .02, -.28, .5, .04, .5, '#5f8a48', bev=0); [m.ball(.28 + i * .22, .14, -.3 + i * .1, .2, .24, .2, '#4d7f38', n=7) for i in range(2)]; tank(m, -.2, 1.28, .3)
    m = new('h24'); m.box(0, .5, 0, .95, 1, .46, '#e6dcc6', WALL, bev=0); [m.box(-.38 + i * .19, .5, q * .235, .035, 1, .02, '#fff6e2', bev=0) for i in range(5) for q in (-1, 1)]; m.box(0, 1.03, 0, 1.0, .08, .52, '#fff6e2', bev=0); m.box(0, 1.17, 0, .92, .22, .44, '#5a6f82', bev=0, top=(.86, .6)); [m.box(-.3 + i * .2, 1.17, .19, .09, .14, .06, '#fff6e2', bev=0) or m.box(-.3 + i * .2, 1.17, .222, .055, .1, .01, GLASS, GLOW, 1, bev=0) for i in range(4)]; [m.box(-.36 + i * .24, .22, .28, .2, .02, .1, ['#b8483a', '#3f7a6a'][i % 2], bev=0, rot=(.4, 0, 0)) for i in range(4)]; m.box(0, .04, 0, 1.0, .08, .56, STONE, bev=0) # mansard block with awnings
    m = new('h25'); m.cyl(.0, .75, 0, .4, .4, 1.5, '#d6d2c6', 20, WALL, bev=0); [m.cyl(0, y, 0, .43, .43, .04, '#f2ecdc', 20, bev=0) for y in (.3, .7, 1.1, 1.5)]; m.box(-.42, .5, 0, .5, 1, .6, '#cfc4b0', WALL, bev=0); crown(m, -.42, 1.02, 0, .5, .6, 2); m.cyl(0, 1.62, 0, .24, .24, .22, '#d6d2c6', 16, bev=0); m.cyl(0, 2.0, 0, .025, .01, .6, STEEL, 6, bev=0); m.cyl(0, .2, .1, .46, .46, .05, '#a4503a', 20, bev=0)
    m = new('h30'); m.box(0, 1.7, 0, .72, 3.4, .72, '#d3dfea', WALL, bev=0, top=(.6, .6)); [m.box(a * .285, 1.72, b * .285, .06, 3.46, .06, '#f2f6fa', bev=0, rot=(b * -.042, 0, a * .042)) for a in (-1, 1) for b in (-1, 1)]; m.box(0, .1, 0, .98, .2, .98, STEEL, bev=.15); m.box(0, 3.45, 0, .46, .1, .46, '#f2f6fa', bev=.2); m.cyl(0, 3.75, 0, .12, .01, .6, STEEL, 8, bev=0); [m.box(0, y, 0, .74 - y * .083, .025, .74 - y * .083, CYAN, GLOW, 1.2, bev=0) for y in (1.2, 2.4)]
    m = new('h31'); m.dome(0, .06, 0, .6, '#eef3f7', .85, n=20); m.cyl(0, .05, 0, .68, .66, .1, STEEL, 20, bev=0); [tube(m, [(math.cos(a) * .61 * math.cos(b), .06 + .61 * .85 * math.sin(b), math.sin(a) * .61 * math.cos(b), .015, .012) for b in (0, .4, .8, 1.2, 1.55)], '#a9b6c4', n=4) for a in [i * 1.047 for i in range(6)]]; m.ring(0, .16, 0, .6, .02, GLASS, GLOW, 1, n=24, m=4); m.cyl(.56, .55, .4, .16, .14, 1.1, '#cbd8e4', 14, WALL, bev=0); m.cyl(.56, 1.12, .4, .2, .2, .05, '#f2f6fa', 14, bev=0); m.dome(.56, 1.14, .4, .13, CYAN, .7, GLOW, n=10); m.box(-.42, .12, .56, .4, .24, .24, '#dbe5ee', bev=.15); m.box(0, .16, .66, .2, .26, .14, '#33485e', bev=0)
    m = new('h32'); m.box(-.2, 1.2, 0, .3, 2.4, .66, '#b4c6d8', WALL, bev=0, top=(1, .75)); m.box(.2, 1.7, 0, .3, 3.4, .66, '#dbe5ee', WALL, bev=0, top=(1, .65)); m.box(0, 1.25, 0, .1, 2.4, .46, '#33485e', bev=0); m.box(0, .08, 0, .92, .16, .98, STEEL, bev=.15); [m.box(0, y, 0, .5, .07, .24, '#f2f6fa', bev=.15) for y in (.8, 1.6, 2.1)]; [m.box(q * .36, 1.2 + (q > 0) * .5, 0, .02, 2.4 + (q > 0), .05, CYAN, GLOW, 1, bev=0) for q in (-1, 1)]; [m.ball(-.2, 2.43, -.12 + i * .12, .15, .12, .14, '#5c9a4c', n=6) for i in range(3)]
    m = new('h33'); m.cyl(0, .9, 0, .44, .4, 1.8, '#cbd8e4', 18, WALL, bev=0); [m.cyl(0, y, 0, .5, .5, .05, '#f2f6fa', 20, bev=0) for y in (.6, 1.2)]; m.cyl(0, 1.84, 0, .56, .56, .1, '#f2f6fa', 20); m.cyl(0, 2.25, 0, .2, .18, .76, '#a9bccf', 14, WALL, bev=0); m.dome(0, 2.62, 0, .2, '#f2f6fa', .7, n=12); [m.ball(math.cos(a) * .39, 1.97, math.sin(a) * .39, .22, .2, .22, m.r.choice(['#4f8a45', '#6aa04a']), n=6) for a in [i * .7 for i in range(9)]]; [m.ball(math.cos(a) * .46, y, math.sin(a) * .46, .12, .1, .12, '#5c9a4c', n=5) for a in (.5, 2.4, 4.2) for y in (.67, 1.27)]
    m = new('h34') # stacked, turned slabs
    for i in range(7): m.box(0, .22 + i * .34, 0, .8 - i * .045, .27, .62 - i * .03, '#dbe5ee' if i % 2 else '#c2d0de', WALL, bev=0, rot=(0, i * .17, 0)); m.box(0, .385 + i * .34, 0, .88 - i * .045, .045, .7 - i * .03, '#f2f6fa', bev=0, rot=(0, i * .17, 0))
    m.cyl(0, 2.75, 0, .03, .01, .5, STEEL, 6, bev=0); m.ball(0, 3.02, 0, .08, .08, .08, CYAN, GLOW, 1.5, n=8)
    m = new('h35'); [m.cyl(x, h / 2, z, r, r * .82, h, '#cbd8e4', 16, WALL, bev=0) or m.dome(x, h, z, r * .82, '#8fd0dc', .9, n=14) or m.cyl(x, h + .0, z, r * .9, r * .9, .05, '#f2f6fa', 16, bev=0) for x, z, r, h in ((-.26, 0, .24, 1.7), (.24, .16, .2, 1.1), (.2, -.26, .18, 2.3))]; m.box(0, 1.0, -.05, .5, .06, .12, '#f2f6fa', bev=.2); m.cyl(0, .05, 0, .64, .6, .1, STEEL, 20)
    return H

# ---------------- trees ----------------
def trees():
    H = {}; BARK = '#6d5038'
    def trunk(m, h, r, lean=0): tube(m, [(0, 0, 0, r * 1.7, r * 1.7), (.0, h * .15, 0, r * 1.1, r * 1.1), (lean * .5, h * .6, 0, r * .85, r * .85), (lean, h, 0, r * .6, r * .6)], BARK, n=6)
    for k, (c, d, L) in enumerate((('#4a7a30', '#5b8c38', ((0, .56, 0, .74, .56), (.2, .74, .12, .44, .36), (-.2, .7, -.12, .42, .36))), ('#5a8432', '#6d973c', ((0, .6, 0, .6, .66), (-.16, .82, .08, .4, .4), (.18, .52, .16, .38, .34))))):
        m = H[f'tree{k}'] = soft(30 + k); trunk(m, .5, .045, .03); [m.box(q * .1, .36, 0, .03, .26, .03, BARK, bev=0, rot=(0, 0, -q * .7)) for q in (-1, 1)]; [leafy(m, x, y, z, w, h, d if i else c, k * 9 + i, 60 if i == 0 else 26, .2) for i, (x, y, z, w, h) in enumerate(L)]
    for n, c, e in (('fir', '#33603a', '#3f7345'), ('pine', '#557562', '#dfeaf0')):
        m = H[n] = soft(40); trunk(m, .9, .035); r = random.Random(7)
        for i in range(6):
            R = .34 * (1 - i / 6.6); y = .2 + i * .145
            for a in range(9): # drooping boughs
                q = (a + i * .5 + r.uniform(-.15, .15)) / 9 * 6.2832; b = bmesh.new(); nl = b.verts.layers.float_vector.new('n'); s = R * r.uniform(.85, 1.15); w = s * .42; vs = [b.verts.new(p) for p in ((.02, .11, 0), (s * .62, .02, -w), (s, -.07, 0), (s * .62, .02, w))]; b.faces.new((vs[0], vs[3], vs[2], vs[1])); [v.__setitem__(nl, V((.75 if j else .2, .75, v.co.z * 1.5)).normalized()) for j, v in enumerate(vs)]
                for v in vs: v[nl] = Matrix.Rotation(q, 3, 'Y') @ v[nl]
                b.normal_update(); b.faces.ensure_lookup_table()
                if b.faces[0].normal.y < 0: b.faces[0].normal_flip()
                m.done(b, m.at(0, y, 0, 0, q), e if n == 'pine' and (a + i) % 2 else c, NONE, 1); m.bm.faces.ensure_lookup_table(); m.bm.faces[-1].material_index = m.mat(e if n == 'pine' and (a + i) % 2 else c, NONE, 1, round(r.uniform(.8, 1.2), 1))
            m.cyl(0, y + .03, 0, R * .55, .02, .16, c, 7, bev=0)
        m.cyl(0, 1.08, 0, .05, .004, .2, e, 6, bev=0)
    m = H['palm'] = soft(50); tube(m, [(0, 0, 0, .065, .065), (.02, .2, 0, .045, .045), (.07, .5, 0, .038, .038), (.16, .86, 0, .032, .032)], BARK, n=7); [m.cyl(.0 + .16 * (i / 7) ** 1.6, .06 + i * .115, 0, .05 - i * .002, .042 - i * .002, .03, '#5a4230', 7, bev=0) for i in range(7)]; [m.ball(.16 + math.cos(a) * .05, .83, math.sin(a) * .05, .07, .07, .07, '#7a5530', n=6) for a in (0, 2.1, 4.2)]
    for i in range(11):
        a = i / 11 * 6.2832; b = bmesh.new(); P = [(0, 0, .02), (.16, .09, .06), (.32, .09, .08), (.46, 0, .06), (.56, -.14, .01)]; L = [(b.verts.new((x, y - w * .5, -w)), b.verts.new((x, y, 0)), b.verts.new((x, y - w * .5, w))) for x, y, w in P]
        for A, B in zip(L, L[1:]): b.faces.new((A[1], A[0], B[0], B[1])); b.faces.new((A[2], A[1], B[1], B[2]))
        b.normal_update(); [f.normal_flip() for f in b.faces if f.normal.y < 0]; m.done(b, m.at(.16, .88, 0, 0, a, (i % 3) * .2 - .2), ['#4a8a3c', '#5fa048', '#77a848'][i % 3], NONE, 1)
    return H

# ---------------- ground features, weather's leavings, hardware in orbit ----------------
def props():
    H = {}; P2 = math.pi / 2; new = lambda k: H.setdefault(k, M(hash_(k))); T = 6.2832
    def shard(m, x, z, h, r, rx, rz, c, g=.5): b = bmesh.new(); n = 6; A = [b.verts.new((math.cos(i / n * T) * r, 0, math.sin(i / n * T) * r)) for i in range(n)]; B = [b.verts.new((math.cos(i / n * T) * r * 1.12, h * .72, math.sin(i / n * T) * r * 1.12)) for i in range(n)]; t = b.verts.new((r * .2, h, 0)); [(b.faces.new((A[(i + 1) % n], A[i], B[i], B[(i + 1) % n])), b.faces.new((B[(i + 1) % n], B[i], t))) for i in range(n)]; bmesh.ops.recalc_face_normals(b, faces=b.faces); m.done(b, m.at(x, -.04, z, rx, 0, rz), c, GLOW, g)
    m = new('gem'); stone(m, 0, .02, 0, 1.0, .3, .9, '#7d7a92', 4, .5); [shard(m, x, z, h, r, rx, rz, c, g) for x, z, h, r, rx, rz, c, g in ((0, 0, 1.3, .16, .1, .12, '#9feaf5', .5), (.24, .1, .9, .12, .25, -.4, '#c4b3ff', .5), (-.22, .08, .8, .11, .2, .45, '#8fdcf0', .5), (.05, -.24, .7, .1, -.45, -.05, '#d3c6ff', .5), (-.12, .28, .5, .08, .6, .2, '#bff4ff', .5), (.34, -.14, .45, .07, -.4, -.6, '#a8e6ff', .5))]
    m = new('ruin'); m.box(.1, .04, .05, 1.3, .08, .9, '#b3a68b', bev=.15); m.box(.1, .1, .0, 1.1, .06, .7, '#c4b797', bev=.15); C_ = '#d6c8a8'
    for x, z, h in ((-.35, -.25, .9), (-.05, -.25, .62), (.25, -.25, .95), (.55, -.25, .34), (-.35, .25, .4), (.55, .25, .7)): m.cyl(x, .13 + h / 2, z, .075, .065, h, C_, 10, bev=0); m.box(x, .15, z, .2, .05, .2, C_, bev=0); h > .8 and m.box(x, .13 + h, z, .2, .06, .2, C_, bev=0)
    m.box(-.2, 1.12, -.25, .55, .09, .2, C_, bev=.15, rot=(0, 0, -.04)); [m.cyl(-.2 + i * .2, .2, .38 + (i % 2) * .06, .07, .07, .16, C_, 10, bev=.1, rot=(P2, .4 * i, 0)) for i in range(3)]; [m.ball(m.r.uniform(-.5, .7), .1, m.r.uniform(-.4, .5), .22, .12, .2, '#6d8f4a', n=6) for _ in range(5)]; [m.box(m.r.uniform(-.7, .8), .04, m.r.uniform(.4, .7), .12, .08, .1, C_, bev=.2, rot=(0, m.r.random() * 3, .2)) for _ in range(6)]
    m = new('ley')
    for i in range(7): a = i / 7 * T; h = .8 + (i * 5 % 3) * .16; stone(m, math.cos(a) * .85, h / 2 - .05, math.sin(a) * .85, .3, h * 1.15, .24, '#7f879c', i + 3, .3); m.box(math.cos(a) * .725, h * .5, math.sin(a) * .725, .02, h * .4, .05, '#bcd8ff', GLOW, 1.6, bev=0, rot=(0, -a, 0))
    m.cyl(0, .02, 0, .62, .6, .04, '#5c6680', 20, bev=0); [m.ring(0, .045, 0, r, .012, '#9cc8ff', GLOW, 1.4, n=30, m=4) for r in (.55, .36)]; [m.box(math.cos(a) * .3, .045, math.sin(a) * .3, .5, .012, .015, '#9cc8ff', GLOW, 1.3, bev=0, rot=(0, -a, 0)) for a in (0, 1.05, 2.1, 3.14, 4.19, 5.24)]; shard(m, 0, 0, 1.2, .1, 0, 0, '#d6e8ff', 1.7)
    m = new('lair'); [stone(m, x, y, z, w, h, d, c, i + 11, .6, 3 if i < 2 else 2) for i, (x, y, z, w, h, d, c) in enumerate(((-.1, .35, -.25, 1.5, 1.3, 1.1, '#4d4450'), (.55, .22, -.05, .9, .8, .9, '#574c58'), (-.72, .18, .05, .7, .7, .8, '#463d4a'), (.05, .82, .0, .8, .4, .7, '#5b505e')))]; m.ball(0, .24, .32, .62, .62, .4, '#0c070c', n=14); [m.cyl(-.2 + i * .1, .46 - abs(i - 2) * .05, .5, .035, .0, .16, '#e6dccb', 6, bev=0, rot=(math.pi, 0, 0)) for i in range(5)]; [m.cyl(-.2 + i * .1, .03, .52, .035, .0, .13, '#e6dccb', 6, bev=0) for i in range(5)]; [m.ball(q * .12, .3, .5, .08, .06, .05, '#ff5a3c', GLOW, 2.4, n=8) for q in (-1, 1)]
    [tube(m, [(x, 0, z, .03, .03), (x + a, .2, z + .05, .026, .026), (x + a * 1.2, .38, z - .04, .012, .012)], '#e0d6c4', n=6) for x, z, a in ((-.6, .7, .12), (-.45, .8, .1), (.6, .68, -.12), (.45, .8, -.1))]; m.ball(.25, .07, .85, .16, .14, .18, '#e6dccb', n=8); [m.ball(.25 + q * .035, .08, .935, .04, .045, .03, '#0c070c', n=5) for q in (-1, 1)]
    m = new('deck0'); [m.box(-1.36 + i * .195, .02, 0, .18, .08, 2.4, '#8a6240' if i % 2 else '#7a5638', bev=0) for i in range(15)]; [m.box(0, -.05, z, 2.9, .08, .12, '#5f4330', bev=0) for z in (-.9, 0, .9)]; [m.cyl(x, -.1, z, .07, .07, .6, '#5f4330', 8, bev=0) or m.ring(x, .16, z, .075, .015, '#c9ad7a', n=10, m=4) for x in (-1.4, 1.4) for z in (-1.15, 0, 1.15)]; [m.box(1.6 + i * .13, .0, 0, .11, .05, .36, '#7a5638', bev=0) for i in range(6)]; [m.cyl(1.2, .16, .7 + i * .17, .08, .08, .2, '#9a6a40', 9, bev=0) for i in range(2)]
    m = new('deck1'); m.cyl(0, .02, 0, 1.7, 1.66, .12, '#8b96a4', 8); m.cyl(0, .085, 0, 1.5, 1.5, .02, '#5d6875', 8, bev=0); [m.box(math.cos(a) * 1.56, .2, math.sin(a) * 1.56, .03, .22, 1.24, '#c9d4df', bev=0, rot=(0, -a, 0)) for a in [i * .785 + .3927 for i in range(8)]]; [m.cyl(math.cos(a) * 1.25, -.4, math.sin(a) * 1.25, .16, .13, .9, '#5b6470', 12, bev=0) or m.ring(math.cos(a) * 1.25, -.12, math.sin(a) * 1.25, .17, .03, '#e0b23a', n=14, m=4) for a in (.785, 2.356, 3.927, 5.498)]; [m.box(math.cos(a) * 1.68, .16, math.sin(a) * 1.68, .06, .06, .06, '#ff6a4a', GLOW, 1.6, bev=0) for a in [i * .785 for i in range(8)]]; m.cyl(0, .1, 0, .5, .5, .01, '#e8ecf0', 24, bev=0)
    def flame(m, x, z, h, r, g=1.7): tube(m, [(x, 0, z, r * .7, r * .7), (x + r * .15, h * .22, z, r, r), (x - r * .2, h * .55, z + r * .1, r * .6, r * .6), (x + r * .25, h, z, .004, .004)], '#ff7a24', GLOW, g, n=8); tube(m, [(x, .02, z + r * .5, r * .4, r * .4), (x, h * .3, z + r * .55, r * .55, r * .55), (x + r * .1, h * .7, z + r * .3, .004, .004)], '#ffd670', GLOW, g * 1.1, n=7)
    m = new('e_fire'); m.cyl(0, .015, 0, .5, .42, .03, '#241612', 12, bev=0); [m.cyl(math.cos(a) * .16, .06, math.sin(a) * .16, .035, .03, .5, '#1c1210', 6, bev=0, rot=(math.sin(a) * 1.2, 0, -math.cos(a) * 1.2)) for a in (.2, 1.7, 3.1, 4.6)]; [flame(m, x, z, h, r) for x, z, h, r in ((0, 0, .85, .17), (.22, .1, .55, .12), (-.2, .08, .5, .11), (.02, -.22, .45, .1))]
    m = new('e_frost'); m.cyl(0, .012, 0, .66, .6, .025, '#eefaff', 14, bev=0); [shard(m, x, z, h, r, rx, rz, '#dff6ff', .28) for x, z, h, r, rx, rz in ((0, 0, .75, .1, 0, .1), (.2, .05, .5, .07, .2, -.45), (-.18, .1, .45, .07, .3, .5), (.03, -.2, .4, .06, -.5, 0), (-.05, .24, .3, .05, .6, .1))]; [m.ball(m.r.uniform(-.45, .45), .04, m.r.uniform(-.45, .45), .24, .1, .2, '#f6fcff', n=7) for _ in range(5)]
    m = new('e_bloom')
    for i, (x, z, h, c) in enumerate(((0, 0, .42, '#ff9fd0'), (.3, .16, .3, '#ffd76a'), (-.28, .2, .32, '#c9a0ff'), (.1, -.3, .26, '#ff8a7a'), (-.2, -.22, .36, '#ffffff'))):
        tube(m, [(x, 0, z, .018, .018), (x + .02, h, z, .012, .012)], '#4c8a3a', n=5); m.ball(x + .02, h + .02, z, .09, .07, .09, '#ffe08a', GLOW, .5, n=8)
        for a in [k * T / 6 for k in range(6)]: b = bmesh.new(); vs = [b.verts.new(p) for p in ((.03, 0, 0), (.1, .03, -.055), (.17, .02, 0), (.1, .03, .055))]; b.faces.new((vs[0], vs[3], vs[2], vs[1])); m.done(b, m.at(x + .02, h + .01, z, 0, a, .15), c, NONE, 1)
        [m.box(x + math.cos(a) * .09, .06, z + math.sin(a) * .09, .18, .012, .06, '#5a9a42', bev=0, rot=(0, -a, .5), top=(.7, .4)) for a in (i, i + 2.4)]
    m = new('e_rot'); m.cyl(0, .012, 0, .55, .5, .025, '#4a4a26', 12, bev=0)
    for x, z, h, r in ((0, 0, .42, .24), (.28, .14, .26, .15), (-.24, .2, .2, .13), (.05, -.3, .3, .16)): tube(m, [(x, 0, z, r * .32, r * .32), (x + .02, h * .5, z, r * .2, r * .2), (x, h, z, r * .24, r * .24)], '#a39c72', n=8); m.dome(x, h - .03, z, r, '#9aa03a', .62, n=12); m.cyl(x, h - .035, z, r * .5, r * .98, .03, '#6b6a3a', 12, bev=0); [m.ball(x + math.cos(a) * r * .6, h + r * .32, z + math.sin(a) * r * .6, r * .3, r * .12, r * .3, '#dfe67a', GLOW, .4, n=6) for a in (0, 2.2, 4.1)]
    m = new('e_shade'); [m.box(x, h / 2, z, .22, h, .08, '#5a4d72', bev=.15, rot=(rx, ry, rz)) or m.cyl(x, h, z, .11, .11, .08, '#5a4d72', 12, bev=0, rot=(P2 + rx, 0, ry)) for x, z, h, rx, ry, rz in ((0, 0, .5, -.08, .1, .08), (.42, .18, .36, .1, -.3, -.12), (-.38, .24, .3, 0, .4, .1))]; m.box(.1, .5, -.3, .06, .8, .06, '#4a3d60', bev=.1); m.box(.1, .68, -.3, .3, .06, .06, '#4a3d60', bev=.1); tree_dead(m, -.4, 0, -.3); [tube(m, [(x, y, z, .05, .05), (x + .03, y + .1, z, .07, .07), (x - .02, y + .26, z, .004, .004)], '#b28dff', GLOW, 1.8, n=7) for x, y, z in ((.2, .75, .1), (-.15, .6, .25))]
    m = new('e_rain'); m.cyl(0, .01, 0, .7, .7, .016, '#7fb6e6', 20, bev=0); [m.ring(x, .02, z, r, .006, '#dff2ff', n=16, m=3) for x, z, r in ((0, 0, .3), (.3, .2, .14), (-.28, -.2, .18))]; [m.box(math.cos(a) * .68, .1, math.sin(a) * .68, .015, .22, .015, '#5a8a48', bev=0, rot=(.1, 0, .1)) for a in (.3, .5, .7, 2.9, 3.1, 4.6, 4.8)]
    m = new('e_storm'); m.cyl(0, .012, 0, .5, .45, .02, '#4d4862', 12, bev=0); tube(m, [(0, 0, 0, .1, .1), (.02, .2, 0, .07, .07), (.06, .42, 0, .05, .05)], '#2e211c', n=7); [m.box(.06 + math.cos(a) * .03, .46, math.sin(a) * .03, .03, .14, .02, '#2e211c', bev=0, rot=(.3 * math.sin(a), a, .3)) for a in (0, 2, 4)]; m.cyl(.3, .06, .15, .05, .04, .5, '#2e211c', 7, bev=0, rot=(P2, .6, 0)); m.box(.04, .3, .06, .015, .3, .01, '#e9ddff', GLOW, 1.4, bev=0, rot=(0, 0, .15))
    m = new('sat'); m.ground = False; m.box(0, 0, 0, .46, .46, .7, '#d8b25a', bev=.12); m.box(0, 0, .2, .48, .48, .1, STEEL, bev=0); m.cyl(0, 0, -.5, .3, .08, .16, WHITE, 18, bev=0, rot=(P2, 0, 0)); m.cyl(0, 0, -.62, .02, .02, .2, STEEL, 6, bev=0, rot=(P2, 0, 0)); m.cyl(0, 0, .45, .1, .16, .2, DK, 12, bev=0, rot=(P2, 0, 0)); m.ball(0, .28, 0, .12, .12, .12, '#ff6a4a', GLOW, 1.6, n=8)
    for q in (-1, 1): m.box(q * .34, 0, 0, .3, .05, .05, STEEL, bev=0); [m.box(q * (.66 + i * .36), 0, 0, .33, .025, .62, '#2f4f8f', bev=0) or m.box(q * (.66 + i * .36), .015, 0, .01, .01, .6, '#9fb4e0', bev=0) for i in range(4)]; [m.box(q * 1.2, .015, z, 1.44, .01, .01, '#9fb4e0', bev=0) for z in (-.2, 0, .2)]
    m = new('seg'); m.ground = False; m.box(0, 0, 0, 1.3, .14, .56, HULL, bev=.15); [m.box(-.5 + i * .25, .1, -.14, .18, .1 + (i * 3 % 4) * .06, .16, '#c4ccd6', bev=.1) for i in range(5)]; m.box(0, .09, .14, 1.2, .05, .16, '#888', TINT, bev=0); [m.box(-.45 + i * .3, .12, .14, .18, .03, .12, '#5c9a4c', bev=0) for i in range(4)]; m.box(0, .02, .285, 1.2, .04, .01, GLASS, GLOW, 1.2, bev=0); m.box(0, .02, -.285, 1.2, .04, .01, GLASS, GLOW, 1.2, bev=0); m.box(0, -.1, 0, 1, .08, .2, DK, bev=.15); [m.box(q * .62, 0, 0, .08, .2, .6, STEEL, bev=.1) for q in (-1, 1)]; m.greeble(10, .5, -.07, -.2, .2, top=-1)
    m = new('panel'); m.ground = False; m.cyl(0, 0, 0, .5, .5, .03, '#c9a86a', 6, bev=0); m.cyl(0, .02, 0, .44, .44, .012, '#ffcf87', 6, GLOW, .8, bev=0); [m.box(0, .03, 0, .9, .012, .015, '#8a6a34', bev=0, rot=(0, a, 0)) for a in (0, 1.047, 2.094)]; m.cyl(0, -.05, 0, .1, .08, .08, STEEL, 8, bev=0)
    m = new('rock'); m.ground = False; b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=4, radius=1); r = random.Random(5); pits = [(V((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(), r.uniform(.12, .42)) for _ in range(16)]
    for v in b.verts:
        n = v.co.normalized(); k = .86 + .42 * noise.noise(n * 1.1 + V((3, 1, 7))) + .16 * noise.noise(n * 2.9) + .06 * noise.noise(n * 7)
        for q, s in pits:
            d = math.acos(max(-1, min(1, n.dot(q)))) / s
            if d < 1.3: k += s * (.22 * (d * d - 1) if d < 1 else .1 * (1.3 - d))
        v.co = n * k
    m.done(b, Matrix.Identity(4), '#a5948a', NONE, 1); [setattr(f, 'material_index', m.mat('#a5948a', NONE, 1, round(.9 + .5 * noise.noise(f.calc_center_median() * 2.3), 1))) for f in m.bm.faces]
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
    m = new('w11'); pad(m, 1.6, '#6d625c', 8, .16) # forge: a crucible mountain with hammers
    m.cyl(0, 1.3, 0, .95, .62, 2.1, '#5b4a44', 10, bev=0); m.cyl(0, 2.42, 0, .66, .74, .2, STEEL, 10); m.cyl(0, 2.5, 0, .6, .6, .06, '#ff8a2c', 20, GLOW, 2, bev=0); [m.box(math.cos(a) * .8, 1.2, math.sin(a) * .8, .3, 2.2, .22, '#4b525e', bev=.08, top=(.5, .8), rot=(0, -a, 0)) for a in [i * T / 5 for i in range(5)]]; [m.box(math.cos(a) * .93, .7, math.sin(a) * .93, .04, .8, .16, '#ff8a2c', GLOW, 1.8, bev=0, rot=(0, -a, .17)) for a in [(i + .5) * T / 5 for i in range(5)]]
    for a in (.3, 2.4, 4.5): x, z = math.cos(a) * 1.35, math.sin(a) * 1.35; m.cyl(x, 1.4, z, .14, .1, 2.6, '#7a4a3a', 12, bev=0); m.ring(x, 2.6, z, .11, .03, '#ff9a3c', GLOW, 1.6, n=14, m=4)
    m.box(0, 3.2, 0, .5, .5, .9, STEEL, bev=.12); m.cyl(0, 2.9, 0, .06, .06, .9, WOOD, 8, bev=0); m.box(0, 3.2, 0, .54, .1, .94, '#ff9a3c', GLOW, 1, bev=0)
    m = new('w17'); pad(m, 1.4, '#7d7a92', 12, .14); m.cyl(0, 1.6, 0, .55, .32, 2.8, '#5a5e86', 8, WALL, bev=0); m.cyl(0, 3.1, 0, .3, .62, .3, '#4a4e76', 8, bev=0); m.cyl(0, 3.35, 0, .62, .62, .2, '#6a6e96', 8); m.ball(0, 4.05, 0, .7, .7, .7, '#9cc4ff', GLOW, 1.5, n=16); [m.box(math.cos(a) * .52, 3.85, math.sin(a) * .52, .08, .95, .14, GOLD, bev=.1, rot=(0, -a, -.28)) for a in [i * T / 5 for i in range(5)]] # arcana: an orb held in claws
    for r, rx in ((1.05, .3), (1.28, -.35)): m.ring(0, 4.05, 0, r, .035, GOLD, n=48, m=6, rot=(rx, 0, rx * 1.4)); m.ring(0, 4.05, 0, r + .05, .012, '#9cc4ff', GLOW, 1.8, n=48, m=4, rot=(rx, 0, rx * 1.4))
    [m.cyl(math.cos(a) * 1.1, .75, math.sin(a) * 1.1, .16, .1, 1.2, '#6a6e96', 6, bev=0) or m.cyl(math.cos(a) * 1.1, 1.55, math.sin(a) * 1.1, .1, 0, .4, '#7fb4ff', 6, GLOW, 1.5, bev=0) for a in [i * T / 6 for i in range(6)]]
    m = new('w20'); m.cyl(0, .08, 0, 1.6, 1.4, .16, '#4f6a34', 24); tree(m, 4.2, 3.6, '#4a8536', 8, '#7fb84a', .1); [m.ball(m.r.uniform(-1.3, 1.3), 1.2 + m.r.random() * 2.4, m.r.uniform(-1.3, 1.3), .12, .12, .12, '#c8ff8a', GLOW, 1.8, n=6) for _ in range(12)]; [m.box(math.cos(a) * 1.3, .3, math.sin(a) * 1.3, .2, .5, .14, STONE, bev=.15, rot=(0, -a, 0)) for a in [i * T / 9 for i in range(9)]]
    m = new('w47'); pad(m, 1.5, WHITE, 32, .14); m.cyl(0, .55, 0, 1.05, .95, .7, '#efe2ea', 28, WALL, bev=0) # choir: a hall of pipes
    for i in range(21): a = i / 21 * T; h = 1.6 + 1.5 * abs(math.cos(a * 1.5)) ** 1.5; m.cyl(math.cos(a) * .82, .9 + h / 2, math.sin(a) * .82, .1, .1, h, '#e0a8c6' if i % 2 else GOLD, 10, bev=.1); m.box(math.cos(a) * .93, 1.12, math.sin(a) * .93, .02, .12, .1, '#5a2a44', bev=0, rot=(0, -a, 0))
    m.dome(0, .9, 0, .7, '#d98ab4', 2.1, n=24); m.ball(0, 2.75, 0, .4, .4, .4, '#ffc4e2', GLOW, 1.7, n=14); m.ring(0, 2.75, 0, .7, .03, '#ffc4e2', GLOW, 1.4, n=40, m=5)
    m = new('w29') # altar: stepped sun temple with a halo
    for i in range(6): m.box(0, .14 + i * .26, 0, 3 - i * .4, .27, 3 - i * .4, '#e0cf9e' if i % 2 else '#cfb87e', bev=.06)
    [m.box(math.sin(a) * 1.1, .8, math.cos(a) * 1.1, .5, .12, 2, '#efe5c8', bev=0, rot=(.9 if a == 0 else 0, a if a else 0, 0)) for a in (0,)]; m.box(0, 1.75, 0, .7, .4, .7, WHITE, bev=.06); m.cyl(0, 2.6, 0, .26, .02, 1.4, GOLD, 4, bev=0, rot=(0, .785, 0)); m.ring(0, 2.9, 0, .85, .06, GOLD, n=48, m=6, rot=(P2, 0, 0)); m.ring(0, 2.9, 0, .74, .03, '#ffe9a8', GLOW, 1.8, n=48, m=5, rot=(P2, 0, 0)); [m.box(math.cos(a) * 1.05, 2.9 + math.sin(a) * 1.05, 0, .3, .05, .05, GOLD, bev=0, top=(1, 1), rot=(0, 0, a)) for a in [i * T / 16 for i in range(16)]]; [torch(m, x, .27, z, s=2) for x in (-1.3, 1.3) for z in (-1.3, 1.3)]
    m = new('w33'); pad(m, 1.4, '#4a4458', 9, .14) # veil: a gate that stands open
    for q in (-1, 1): m.box(q * .75, 1.5, 0, .42, 2.8, .5, '#3a3448', bev=.08, top=(.75, .8)); m.box(q * .75, 3.1, 0, .3, .5, .36, '#4a4458', bev=.1, top=(.1, .1)); m.box(q * 1.12, .7, 0, .3, 1.2, .3, '#3a3448', bev=.08, top=(.5, .6), rot=(0, 0, q * .12))
    m.box(0, 2.72, 0, 1.6, .34, .42, '#4a4458', bev=.1); m.box(0, 1.35, 0, 1.12, 2.4, .05, '#b890ff', GLOW, .9, bev=0); m.box(0, 1.35, 0, .6, 1.7, .08, '#ecdcff', GLOW, 1.3, bev=0); m.ball(0, 3.05, 0, .26, .26, .26, '#d9b8ff', GLOW, 1.6, n=10); [m.box(math.cos(a) * 1.2, .5 + (i % 3) * .5, math.sin(a) * 1.2, .16, .3, .1, '#5a5270', bev=.2, rot=(.3 * i, a, .4)) for i, a in enumerate([k * T / 8 for k in range(8)]) if abs(math.sin(a)) > .3]
    m = new('w38'); m.box(0, .1, 0, 2.6, .2, 2.6, '#2c3138', bev=.1) # circuit: a stacked mind
    for i in range(6): s = 1.7 - i * .17; m.box(0, .5 + i * .5, 0, s, .4, s, '#39414c' if i % 2 else '#2b323c', bev=.06, rot=(0, i * .16, 0)); m.box(0, .74 + i * .5, 0, s * .9, .06, s * .9, '#6ff2e6', GLOW, 1.3, bev=0, rot=(0, i * .16, 0))
    m.cyl(0, 3.9, 0, .06, .02, 1.2, STEEL, 8, bev=0); m.ball(0, 3.6, 0, .36, .36, .36, '#a8fff4', GLOW, 1.7, n=12); [m.box(x, .7, z, .34, 1.1, .34, '#39414c', bev=.08) or m.box(x, 1.27, z, .24, .04, .24, '#6ff2e6', GLOW, 1.4, bev=0) for x in (-1.05, 1.05) for z in (-1.05, 1.05)]; [m.box(x, .22, 0, .05, .03, 2.4, '#6ff2e6', GLOW, 1, bev=0) for x in (-1.2, -.95, .95, 1.2)]
    m = new('w27'); pad(m, 1.3, '#8d98a6', 24, .16) # chrome: a colossus
    for q in (-1, 1): m.box(q * .28, .3, .08, .34, .2, .6, '#6d7682', bev=.15); m.box(q * .27, .8, 0, .28, .9, .32, HULL, bev=.15, top=(.85, .85)); m.ball(q * .27, 1.24, .04, .32, .28, .34, DK, n=12); m.box(q * .24, 1.62, 0, .34, .8, .38, HULL, bev=.15, top=(1.1, 1.05)); m.ball(q * .72, 3.0, 0, .56, .5, .54, HULL, n=14); m.box(q * .82, 2.45, .02, .22, .8, .26, DK, bev=.2, rot=(0, 0, q * .12)); m.box(q * .88, 1.88, .1, .28, .7, .32, HULL, bev=.15, rot=(-.2, 0, 0)); m.box(q * .88, 1.44, .18, .2, .24, .24, DK, bev=.2)
    m.box(0, 2.08, 0, .72, .3, .42, DK, bev=.15); m.box(0, 2.62, 0, 1.0, .9, .56, HULL, bev=.12, top=(1.2, 1.1)); m.box(0, 2.72, .32, .5, .4, .06, '#888', TINT, bev=.1); m.cyl(0, 2.72, .37, .13, .13, .04, '#8feaff', 16, GLOW, 1.8, bev=0, rot=(P2, 0, 0)); m.cyl(0, 3.2, 0, .14, .13, .2, DK, 12, bev=0); m.box(0, 3.48, .02, .36, .42, .4, HULL, bev=.15, top=(.8, .85)); m.box(0, 3.5, .215, .28, .07, .03, '#8feaff', GLOW, 1.8, bev=0); m.box(0, 3.74, -.02, .06, .16, .4, '#888', TINT, bev=0)
    m = new('w43'); pad(m, 1.5, '#7f98a4', 28, .14); m.cyl(0, .2, 0, 1.3, 1.3, .06, '#4fb8d8', 28, GLOW, .5, bev=0) # tide: a lighthouse on a spiral shell
    for i in range(26): t = i / 26; a = t * T * 2.2; r = .95 * (1 - t * .6); m.box(math.cos(a) * r, .35 + t * 1.7, math.sin(a) * r, .42 * (1 - t * .4), .4 * (1 - t * .3), .42 * (1 - t * .4), '#d9e6ea' if i % 2 else '#a8c6d0', bev=.2, rot=(0, -a, 0))
    m.cyl(0, 1.9, 0, .5, .26, 3.4, WHITE, 18, WALL, bev=0); m.cyl(0, 3.64, 0, .42, .4, .1, STEEL, 18); m.cyl(0, 3.92, 0, .22, .22, .46, '#d8fbff', 14, GLOW, 2, bev=0); m.dome(0, 4.16, 0, .32, '#3f8fa6', .9, n=16, tip=GOLD); [m.cyl(math.cos(a) * .3, 3.92, math.sin(a) * .3, .015, .015, .5, STEEL, 5, bev=0) for a in [i * T / 8 for i in range(8)]]
    m = new('w50'); pad(m, 1.3, '#93a2b4', 24, .14) # gale: a sail spire
    m.cyl(0, 2.1, 0, .2, .08, 4, WHITE, 12, bev=0)
    for k in range(3):
        a0 = k * T / 3
        for i in range(9): t = i / 9; a = a0 + t * 1.5; r = .95 * math.sin((t * .85 + .12) * math.pi) + .12; m.box(math.cos(a) * r * .5, .6 + t * 3.2, math.sin(a) * r * .5, r, .4, .035, '#e8f1f8' if i % 2 else '#c4d8e8', bev=0, rot=(0, -a, .12))
    m.ring(0, 4.15, 0, .42, .03, GOLD, n=32, m=5); m.ball(0, 4.3, 0, .2, .2, .2, '#dff4ff', GLOW, 1.8, n=10); [m.cyl(math.cos(a) * 1.05, .7, math.sin(a) * 1.05, .05, .03, 1.1, STEEL, 8, bev=0) or m.box(math.cos(a) * 1.05, 1.25, math.sin(a) * 1.05, .5, .1, .02, WHITE, bev=0, rot=(0, a, .7)) or m.box(math.cos(a) * 1.05, 1.25, math.sin(a) * 1.05, .5, .1, .02, WHITE, bev=0, rot=(0, a, 2.3)) for a in [i * T / 5 for i in range(5)]]
    m = new('w53'); m.box(0, .12, 0, 2.6, .24, 2, WHITE, bev=.06); m.box(0, .34, 0, 2.2, .2, 1.6, '#d9cdb0', bev=.06); m.box(0, 1.1, 0, 1.6, 1.3, 1.1, '#e3d3a4', WALL, bev=.02); m.columns([(x, z) for x in (-.9, -.54, -.18, .18, .54, .9) for z in (-.68, .68)], .44, 1.3, .075); m.box(0, 1.82, 0, 2.1, .16, 1.6, WHITE, bev=.08); m.cyl(0, 2.2, 0, .5, .46, .6, WHITE, 24, WALL, bev=0); m.dome(0, 2.5, 0, .5, GOLD, 1.05, n=26); m.cyl(0, 3.3, 0, .34, .34, .07, GOLD, 26, rot=(P2, .4, 0)); m.ring(0, 3.3, 0, .34, .035, '#ffe9a8', GLOW, 1, n=28, m=5, rot=(P2, .4, 0)); [m.cyl(1.05 + (i % 3) * .1 - .1, .5 + i // 3 * .06, .85 + (i % 2) * .1, .12, .12, .05, GOLD, 12, bev=0) for i in range(12)] # fortune: the great exchange
    m = new('w56'); pad(m, 1.4, '#6a6478', 24, .14) # hours: an hourglass between two worlds
    for s, y in ((-1, 1.35), (1, 2.45)): m.cyl(0, y, 0, .62 if s < 0 else .1, .1 if s < 0 else .62, 1.1, '#b9a0e6', 20, GLOW, .55, bev=0)
    for y in (.72, 3.08): m.cyl(0, y, 0, .86, .86, .16, GOLD, 24)
    m.cyl(0, .4, 0, .5, .8, .5, '#4a4466', 16); m.cyl(0, 1.05, 0, .46, .02, .5, '#ffe9a8', 16, GLOW, 1.6, bev=0); [m.cyl(math.cos(a) * .74, 1.9, math.sin(a) * .74, .045, .045, 2.3, GOLD, 8, bev=0) for a in [i * T / 6 for i in range(6)]]; m.ring(0, 1.9, 0, 1.3, .06, '#6a5a9a', n=52, m=6, rot=(.35, 0, .3)); m.ring(0, 1.9, 0, 1.22, .015, '#d9c4ff', GLOW, 1.8, n=52, m=4, rot=(.35, 0, .3)); m.dome(0, 3.16, 0, .5, '#4a4466', .7, n=18, tip=GOLD)
    return H
def tree_dead(m, x, y, z): m.cyl(x, y + .35, z, .05, .03, .8, '#3f382f', 6, bev=0, rot=(0, 0, .15)); [m.cyl(x - .1 + math.cos(a) * .14, y + .75 + a * .03, z + math.sin(a) * .14, .022, .008, .42, '#3f382f', 5, bev=0, rot=(math.sin(a) * .9, 0, -math.cos(a) * .9)) for a in (0, 1.6, 3.2, 4.8)]
def hullboat(m, x, y, z, w, l, c='#7a4c30', h=.24): # a rounded wooden or steel hull, bow towards +z
    b = bmesh.new(); L = []
    for t, k, up in ((-.5, .62, .1), (-.36, .9, .03), (0, 1, 0), (.25, .86, .02), (.42, .45, .08), (.52, .06, .16)): W = w / 2 * k; L.append([b.verts.new(p) for p in ((-W, h + up * l * .4, t * l), (-W * .8, h * .3, t * l), (0, 0 + up * .4, t * l * .94), (W * .8, h * .3, t * l), (W, h + up * l * .4, t * l), (W * .8, h * .8 + up * l * .4, t * l), (-W * .8, h * .8 + up * l * .4, t * l))])
    for A, B in zip(L, L[1:]): [b.faces.new((A[i], A[(i + 1) % 7], B[(i + 1) % 7], B[i])) for i in range(7)]
    b.faces.new(L[0]); b.faces.new(L[-1]); bmesh.ops.recalc_face_normals(b, faces=b.faces); m.done(b, m.at(x, y, z), c, NONE, 1); m.box(x, y + h * .82, z - l * .02, w * .74, .02, l * .8, '#b48a5a' if c != HULL else '#6d7682', bev=0)
def people():
    H = {}; P2 = math.pi / 2; new = lambda k: H.setdefault(k, M(hash_(k))); SKIN = '#b98a68'
    def limb(m, P, r, c, f=NONE, n=8): tube(m, [(*p, q, q) for p, q in zip(P, r)], c, f, n=n)
    def soldier(m, x=0, y=0, z=0, cloth='#888', legs='#5a4a3c', boots='#2b241f', stride=.14, aim=False, seat=False, f=TINT, arm=None, coat=0):
        A, g = (arm, NONE) if arm else (cloth, f)
        for q in (-1, 1):
            hx = x + q * .052; s = q * stride
            if seat: limb(m, [(x + q * .06, y + .22, z), (x + q * .13, y + .16, z + .12), (x + q * .13, y - .02, z + .1)], (.05, .042, .032), legs); foot = (x + q * .13, y - .05, z + .13)
            else: limb(m, [(hx, y + .34, z), (hx + q * .008, y + .2, z + s * .55 + .025), (hx + q * .01, y + .05, z + s * .8 - .015)], (.055, .042, .03), legs); foot = (hx + q * .01, y + .03, z + s * .8 + .02)
            tube(m, [(foot[0], foot[1] + .07, foot[2] - .03, .036, .036), (foot[0], foot[1] + .01, foot[2] - .03, .036, .04), (foot[0], foot[1] - .005, foot[2] + .05, .032, .026), (foot[0], foot[1] - .012, foot[2] + .08, .02, .012)], boots, n=8)
        tube(m, [(x, y + (.2 if coat else .31), z, .115 + coat * .03, .09 + coat * .02), (x, y + .37, z, .095, .068), (x, y + .46, z, .112, .076), (x, y + .545, z, .13, .074), (x, y + .585, z, .09, .056), (x, y + .605, z, .04, .04)], cloth, f, n=12); m.cyl(x, y + .368, z, .1, .1, .035, '#3f2f24', 12, bev=0, sq=(1, .74)); m.box(x, y + .368, z + .075, .035, .035, .01, GOLD, bev=0)
        m.cyl(x, y + .61, z, .033, .033, .06, SKIN, 8, bev=0); m.ball(x, y + .685, z + .008, .122, .155, .138, SKIN, n=12); m.box(x, y + .678, z + .078, .02, .035, .025, SKIN, bev=0, top=(.6, .3)); [m.ball(x + q * .028, y + .697, z + .07, .018, .016, .012, '#1c1512', n=5) for q in (-1, 1)]
        for q in (-1, 1):
            s = (x + q * .125, y + .55, z)
            if aim: e = (x + q * .155, y + .43, z + (.06 if q > 0 else .1)); h = (x + (.055 if q > 0 else .045), y + .47, z + (.14 if q > 0 else .3))
            else: e = (x + q * .175, y + .42, z - q * .02); h = (x + q * .185, y + .33, z + .08 + q * .02)
            limb(m, [s, e, h], (.043, .036, .026), A, g); m.ball(*h, .05, .05, .055, SKIN, n=7); m.ball(*s, .1, .1, .1, A, g, n=8)
    def helm(m, y, c, x=0, z=0, n=14): m.ball(x, y, z, .165, .17, .18, c, n=n, cut=0)
    def rifle(m, y, l, c=DARK, stock=WOOD, z=0): m.box(.05, y - .02, .06 + z, .026, .07, .16, stock, bev=.1, rot=(.12, 0, 0)); m.box(.05, y, .2 + z, .028, .04, .2, stock, bev=.1); m.cyl(.05, y + .02, .1 + l / 2 + z, .011, .01, l, c, 7, bev=0, rot=(P2, 0, 0)); m.box(.05, y - .035, .15 + z, .012, .03, .04, c, bev=0)
    m = new('u00'); soldier(m, legs='#8a6a4a'); m.ball(0, .7, 0, .16, .13, .17, '#5a4030', n=10, cut=0); m.cyl(.2, .5, .1, .014, .014, 1.05, WOOD, 6, bev=0); m.cyl(.2, 1.08, .1, .035, 0, .15, STEEL, 6, bev=0); m.cyl(-.2, .42, .13, .17, .17, .03, '#8a5a34', 18, bev=.2, rot=(P2, 0, 0)); m.cyl(-.2, .42, .15, .05, .03, .04, GOLD, 10, bev=0, rot=(P2, 0, 0)); m.ring(-.2, .42, .14, .16, .012, GOLD, n=20, m=4, rot=(P2, 0, 0))
    m = new('u01'); soldier(m, legs='#e3dccb', aim=True, coat=1); m.cyl(0, .77, 0, .13, .13, .02, '#23222a', 14, bev=0); m.box(0, .81, 0, .15, .08, .14, '#23222a', bev=.2, top=(.8, .8)); m.box(0, .8, .075, .04, .07, .01, GOLD, bev=0); m.box(0, .44, .08, .035, .3, .01, '#efe9dc', bev=0, rot=(0, 0, .6)); rifle(m, .47, .55, '#5a5f68'); m.cyl(.05, .485, .78, .006, .002, .18, STEEL, 5, bev=0, rot=(P2, 0, 0))
    m = new('u02'); G_ = '#566046'; soldier(m, legs=G_, aim=True, arm=G_); helm(m, .7, G_); m.cyl(0, .705, .01, .11, .1, .02, G_, 14, bev=0); m.box(0, .46, -.12, .2, .24, .1, '#49523b', bev=.2); m.box(0, .36, .09, .22, .07, .04, '#6b6a48', bev=.2); rifle(m, .47, .34, DARK, DARK); m.box(.05, .42, .16, .03, .09, .05, DARK, bev=0)
    m = new('u03'); A_ = '#d9dee4'; soldier(m, legs=DK, boots=A_, aim=True, arm=A_); m.ball(0, .69, .01, .19, .2, .2, A_, n=14); m.box(0, .69, .09, .14, .05, .05, CYAN, GLOW, 1.4, bev=0); [m.ball(q * .155, .56, 0, .14, .12, .15, A_, n=10) or m.box(q * .065, .3, q * .06, .1, .1, .12, A_, bev=.25) for q in (-1, 1)]; m.box(0, .5, -.13, .2, .26, .12, A_, bev=.2); [m.cyl(q * .05, .34, -.13, .03, .035, .06, CYAN, 8, GLOW, 1.2, bev=0) for q in (-1, 1)]; m.box(.05, .47, .26, .06, .09, .44, A_, bev=.2); m.box(.05, .48, .5, .03, .04, .05, CYAN, GLOW, 1.6, bev=0)
    def horse(m, c, mane, hoof='#1d1613'):
        tube(m, [(0, .55, -.36, .05, .06), (0, .55, -.31, .1, .13), (0, .53, -.18, .125, .15), (0, .5, 0, .12, .14), (0, .52, .16, .115, .15), (0, .55, .28, .09, .13), (0, .58, .34, .05, .08)], c, n=12)
        tube(m, [(0, .56, .24, .08, .12), (0, .7, .34, .06, .095), (0, .83, .42, .045, .07), (0, .88, .45, .04, .055)], c, n=10); tube(m, [(0, .9, .4, .035, .035), (0, .89, .46, .05, .06), (0, .83, .56, .038, .045), (0, .77, .65, .03, .034), (0, .755, .675, .022, .022)], c, n=9); [m.cyl(q * .03, .97, .415, .018, .003, .08, c, 5, bev=0) or m.ball(q * .044, .895, .49, .018, .018, .02, '#120c0a', n=5) for q in (-1, 1)]
        [m.box(0, .965 - i * .055, .39 - i * .032, .026, .075, .055, mane, bev=0, rot=(-.5, 0, 0)) for i in range(6)]; tube(m, [(0, .6, -.36, .025, .025), (0, .55, -.43, .04, .035), (0, .36, -.47, .035, .03), (0, .22, -.45, .008, .008)], mane, n=7)
        for x, z, a, fr in ((-.065, .23, .5, 1), (.065, .24, -.3, 1), (-.07, -.25, -.35, 0), (.07, -.24, .3, 0)):
            k = (x, .3, z + a * .1 + (0 if fr else -.02)); e = (x, .07, z + a * (.02 if a > 0 and fr else .3)); tube(m, [(x, .5, z, .055, .08 if not fr else .06), (*k, .033, .035), (x, .17, (k[2] + e[2]) / 2, .02, .022), (*e, .022, .022)], c, n=8); m.cyl(e[0], .03, e[2] + .01, .034, .026, .055, hoof, 8, bev=0)
    m = new('u10'); horse(m, '#8a5a3a', '#2e1f16'); m.box(0, .63, -.02, .22, .03, .24, '#888', TINT, bev=0); soldier(m, y=.42, seat=True, legs='#8a6a4a'); m.ball(0, 1.12, 0, .16, .13, .17, '#5a4030', n=10, cut=0); m.cyl(.2, .92, .25, .014, .01, 1.3, WOOD, 6, bev=0, rot=(1.25, 0, 0)); m.cyl(.2, 1.14, .9, .03, 0, .14, STEEL, 6, bev=0, rot=(1.25, 0, 0))
    m = new('u11'); horse(m, '#4a3a34', '#1d1613'); m.box(0, .52, 0, .24, .26, .4, '#888', TINT, bev=.1); m.box(0, .55, .3, .24, .26, .16, STEEL, bev=.2); soldier(m, y=.42, seat=True, legs=STEEL, boots=STEEL, arm=STEEL); helm(m, 1.1, STEEL); m.box(0, 1.1, .08, .12, .1, .03, '#5a6068', bev=.1); m.box(0, 1.24, -.03, .02, .1, .16, '#c8402f', bev=0); m.box(.2, 1.02, .16, .025, .5, .05, '#cfd6de', bev=0, rot=(.7, 0, 0), top=(.4, .4))
    m = new('u12'); O_ = '#5f6a4a'; m.box(0, .24, 0, .44, .2, .95, O_, bev=.15, top=(.95, .8)); m.box(0, .3, .4, .5, .06, .22, O_, bev=0, rot=(.5, 0, 0))
    for q in (-1, 1):
        m.box(q * .29, .16, 0, .15, .24, 1.02, '#2e3029', bev=.35); m.box(q * .29, .3, 0, .17, .03, 1.0, O_, bev=0); [m.cyl(q * .37, .13, z, .075, .075, .02, '#4b5240', 12, bev=0, rot=(0, 0, P2)) for z in (-.38, -.19, 0, .19, .38)]; pass
    m.box(0, .44, -.06, .4, .19, .48, O_, bev=.18, top=(.82, .8)); m.box(0, .45, -.06, .41, .05, .3, '#888', TINT, bev=0); m.cyl(-.08, .56, -.12, .09, .09, .04, O_, 14); m.cyl(0, .45, .55, .03, .026, .75, '#4b5240', 10, bev=0, rot=(P2, 0, 0)); m.cyl(0, .45, .92, .04, .04, .08, DARK, 10, bev=0, rot=(P2, 0, 0)); m.cyl(.14, .72, -.22, .005, .003, .4, DARK, 4, bev=0); m.box(0, .3, -.5, .36, .12, .08, '#4b5240', bev=.1); [m.box(q * .15, .33, .455, .05, .04, .02, GLASS, GLOW, 1, bev=0) for q in (-1, 1)]
    m = new('u13'); m.box(0, .95, 0, .42, .26, .66, HULL, bev=.2, top=(.75, .8)); m.box(0, .8, 0, .3, .12, .5, DK, bev=.15); m.box(0, 1.1, -.04, .28, .1, .34, '#888', TINT, bev=.2); m.box(0, .97, .31, .26, .05, .06, '#ff6a4a', GLOW, 1.8, bev=0); m.cyl(.2, .92, .42, .035, .03, .56, DARK, 8, bev=0, rot=(P2, 0, 0)); m.cyl(-.2, .92, .42, .035, .03, .56, DARK, 8, bev=0, rot=(P2, 0, 0)); m.box(0, 1.2, -.2, .3, .08, .14, HULL, bev=.15)
    for x in (-1, 1):
        for z in (-1, 1): m.ball(x * .22, .84, z * .26, .16, .16, .16, DK, n=10); m.box(x * .34, .68, z * .33, .09, .42, .12, HULL, bev=.2, rot=(z * -.2, 0, x * .55)); m.ball(x * .45, .5, z * .37, .11, .11, .11, DK, n=8); m.box(x * .48, .26, z * .4, .075, .5, .09, HULL, bev=.2, top=(1.3, 1.3), rot=(0, 0, x * -.1)); m.box(x * .5, .03, z * .41, .15, .06, .18, DK, bev=.2)
    def wheel(m, x, y, z, r, c=WOOD): m.ring(x, y, z, r, r * .1, c, n=20, m=5, rot=(0, 0, P2)); m.cyl(x, y, z, r * .16, r * .16, r * .3, c, 8, bev=0, rot=(0, 0, P2)); [m.box(x, y, z, r * .08, r * 1.9, r * .1, c, bev=0, rot=(a, 0, 0)) for a in (0, .785, 1.57, 2.356)]
    m = new('u20'); [m.box(q * .17, .2, 0, .06, .08, .85, WOOD, bev=.1) for q in (-1, 1)]; [m.box(0, .2, z, .38, .07, .07, WOOD, bev=.1) for z in (-.38, 0, .38)]; [wheel(m, q * .25, .16, z, .15) for q in (-1, 1) for z in (-.28, .28)]; [m.box(q * .17, .46, .06, .06, .5, .06, WOOD, bev=0) or m.box(q * .17, .4, -.12, .04, .46, .04, WOOD, bev=0, rot=(.7, 0, 0)) for q in (-1, 1)]; m.cyl(0, .7, .06, .04, .04, .42, WOOD, 8, bev=0, rot=(0, 0, P2)); m.cyl(0, .62, -.2, .028, .02, .95, WOOD, 7, bev=0, rot=(-1.05, 0, 0)); m.ball(0, .9, -.6, .18, .18, .18, STONE, n=8); m.box(0, .28, .2, .22, .1, .14, '#888', TINT, bev=.1)
    m = new('u21'); wheel(m, -.2, .23, 0, .22); wheel(m, .2, .23, 0, .22); m.cyl(0, .34, .14, .085, .06, .8, '#a8844a', 14, bev=0, rot=(P2 - .16, 0, 0)); [m.ring(0, .34 + z * .16, .14 + z, .078, .012, '#8a6a34', n=14, m=4, rot=(P2 - .16, 0, 0)) for z in (-.32, 0, .34)]; m.ball(0, .27, -.28, .1, .1, .1, '#a8844a', n=8); [m.box(q * .07, .2, -.28, .05, .1, .7, WOOD, bev=.1, rot=(-.22, 0, 0)) for q in (-1, 1)]; m.box(0, .36, -.05, .3, .08, .1, '#888', TINT, bev=.1); [m.ball(.36 + (i % 2) * .08, .05 + (i // 4) * .07, -.2 + (i % 4) * .07, .085, .085, .085, DARK, n=6) for i in range(6)]
    m = new('u22'); m.box(0, .2, -.05, .42, .16, .8, O_, bev=.15); [m.box(q * .25, .14, -.05, .12, .2, .84, '#2e3029', bev=.35) for q in (-1, 1)]; m.box(0, .36, -.2, .4, .2, .4, O_, bev=.12, top=(.85, .8)); m.box(0, .37, -.2, .41, .05, .24, '#888', TINT, bev=0); m.cyl(0, .68, .28, .05, .04, 1.2, '#4b5240', 12, bev=0, rot=(P2 - .55, 0, 0)); m.box(0, .97, .76, .1, .1, .12, DARK, bev=.2, rot=(-.55, 0, 0)); m.box(0, .13, -.52, .5, .2, .06, O_, bev=0, rot=(-.4, 0, 0))
    m = new('u23'); m.cyl(0, .22, 0, .46, .38, .14, HULL, 20); m.ring(0, .14, 0, .38, .03, CYAN, GLOW, 1.6, n=28, m=5); m.box(0, .36, -.08, .4, .2, .46, HULL, bev=.2, top=(.8, .8)); m.box(0, .37, -.08, .41, .06, .3, '#888', TINT, bev=0); [m.box(q * .09, .48, .36, .05, .1, .95, DK, bev=.15) for q in (-1, 1)]; [m.box(0, .48, -.04 + i * .2, .13, .05, .05, '#c9a0ff', GLOW, 1.6, bev=0) for i in range(5)]; m.ball(0, .48, .84, .12, .12, .12, '#e2c8ff', GLOW, 1.8, n=8)
    # light foot: hoods, feathers, long guns
    def cloak(m, c, x=0, y=0, z=0, h=.46, w=1, f=NONE): tube(m, [(x, y + .1, z - .1, .15 * w, .035), (x, y + .1 + h * .5, z - .1, .13 * w, .04), (x, y + .12 + h, z - .055, .1 * w, .045), (x, y + .15 + h, z - .03, .05, .03)], c, f, n=12)
    def hood(m, c, x=0, y=0, z=0, f=NONE): m.ball(x, y + .7, z - .012, .165, .19, .18, c, f, n=12, cut=None); m.ball(x, y + .685, z + .045, .1, .125, .11, '#17110f', n=9)
    def eyes(m, c, x=0, y=0, z=0): [m.ball(x + q * .024, y + .695, z + .1, .02, .014, .012, c, GLOW, 1.8, n=5) for q in (-1, 1)]
    def spear(m, x, y, z, l, c=WOOD, tip=STEEL, r=.013, rx=0): m.cyl(x, y, z, r, r, l, c, 7, bev=0, rot=(rx, 0, 0)); m.cyl(x, y + (l / 2 + .07) * math.cos(rx), z + (l / 2 + .07) * math.sin(rx), .032, 0, .16, tip, 6, bev=0, rot=(rx, 0, 0))
    def bow(m, x, y, z, r=.27): [m.cyl(x, y + math.sin(a) * r, z + .06 + math.cos(a) * r * .45, .011, .011, r * .37, WOOD, 6, bev=0, rot=(-a * .82, 0, 0)) for a in (-1.25, -.9, -.55, -.18, .18, .55, .9, 1.25)]; m.cyl(x, y, z + .09, .003, .003, r * 1.92, '#efe6d0', 4, bev=0)
    m = new('u80'); soldier(m, legs='#6b5a3c', aim=True); hood(m, '#5c6b3a'); cloak(m, '#5c6b3a', h=.4); bow(m, .06, .47, .24); m.cyl(-.1, .52, -.14, .035, .03, .34, '#6e4a2c', 9, bev=0, rot=(0, 0, .4)); [m.cyl(-.17 + i * .02, .7, -.15, .008, .008, .1, WHITE, 4, bev=0, rot=(0, 0, .4)) for i in range(3)]
    m = new('u81'); soldier(m, legs='#4d5a3a', aim=True); m.cyl(0, .775, 0, .17, .17, .022, '#3a2a1c', 14, bev=0, sq=(1, .8)); m.ball(0, .8, 0, .16, .12, .16, '#3a2a1c', n=10, cut=0); m.box(-.08, .87, -.05, .02, .17, .07, '#c8402f', bev=0, rot=(-.5, 0, .2)); rifle(m, .47, .72, '#5a5f68'); m.box(.0, .46, .085, .04, .3, .012, '#6e4a2c', bev=0, rot=(0, 0, -.6)); m.box(-.13, .34, -.03, .08, .1, .1, '#6e4a2c', bev=.2)
    m = new('u82'); K_ = '#6f6a48'; soldier(m, legs=K_, aim=True, arm=K_); m.ball(.02, .765, 0, .19, .08, .19, '#5a2430', n=12); m.box(.04, .77, .07, .03, .04, .012, GOLD, bev=0); rifle(m, .47, .2, DARK, DARK); m.cyl(.05, .545, .16, .022, .022, .14, DARK, 9, bev=0, rot=(P2, 0, 0)); m.box(0, .47, -.12, .16, .2, .08, '#5a5538', bev=.25); [m.ball(-.09 + i * .06, .38, .08, .045, .06, .045, '#5a5538', n=6) for i in range(4)]
    m = new('u83'); S_ = '#2c3440'; soldier(m, legs=S_, boots='#10141a', aim=True, arm=S_); hood(m, S_); m.box(0, .69, .1, .1, .022, .02, '#7fe8ff', GLOW, 1.8, bev=0); cloak(m, S_, h=.42); m.cyl(.05, .48, .4, .018, .014, .7, '#454f5e', 8, bev=0, rot=(P2, 0, 0)); m.box(.05, .46, .14, .04, .08, .24, '#454f5e', bev=.2); m.cyl(.05, .48, .76, .02, .02, .04, '#7fe8ff', 8, GLOW, 1.8, bev=0, rot=(P2, 0, 0))
    # the men who stop horses, then tanks
    def tower(m, c='#888', f=TINT, z=.2, x=-.1, rim=GOLD): m.box(x, .4, z, .34, .58, .035, c, f, bev=.4); m.box(x, .4, z + .012, .36, .03, .03, rim, bev=0); m.cyl(x, .4, z + .03, .05, .03, .04, rim, 10, bev=0, rot=(P2, 0, 0)); [m.box(x + q * .17, .4, z, .018, .59, .045, rim, bev=0) for q in (-1, 1)]
    m = new('u90'); soldier(m, legs='#7a5a3c'); helm(m, .705, '#a8844a'); m.cyl(0, .8, 0, .014, .01, .06, GOLD, 6, bev=0); tower(m); spear(m, .2, .72, .1, 1.45)
    m = new('u91'); soldier(m, legs='#8a3a34', boots='#3a2a20', aim=True, arm='#cfc4a8'); m.ball(0, .47, .02, .25, .27, .2, STEEL, n=12); m.ball(0, .72, 0, .17, .17, .18, STEEL, n=12, cut=0); m.cyl(0, .725, 0, .16, .15, .015, STEEL, 14, bev=0, sq=(.75, 1.2)); m.box(0, .82, -.01, .012, .08, .18, STEEL, bev=0); spear(m, .05, .62, .55, 2.1, rx=1.15)
    m = new('u92'); soldier(m, legs=G_, aim=True, arm=G_); helm(m, .7, G_); m.cyl(.1, .6, .12, .045, .045, .95, '#454d38', 12, bev=0, rot=(P2, 0, 0)); m.cyl(.1, .6, -.38, .075, .045, .1, '#454d38', 12, bev=0, rot=(P2, 0, 0)); m.cyl(.1, .6, .68, .045, .01, .18, '#7a6a3a', 10, bev=0, rot=(P2, 0, 0)); m.box(.1, .7, .16, .02, .1, .05, DARK, bev=0); m.box(0, .44, -.12, .2, .2, .1, '#49523b', bev=.2); [m.cyl(q * .05, .62, -.13, .022, .022, .22, '#7a6a3a', 8, bev=0) for q in (-1, 0, 1)]
    m = new('u93'); soldier(m, legs=DK, boots=A_, aim=True, arm=A_); m.ball(0, .69, .01, .2, .2, .22, A_, n=14); m.box(0, .69, .1, .03, .12, .03, '#ffb45c', GLOW, 1.6, bev=0); [m.ball(q * .17, .57, 0, .19, .17, .2, A_, n=10) for q in (-1, 1)]; m.box(0, .46, .06, .25, .24, .12, A_, bev=.3); m.box(0, .5, -.15, .24, .3, .14, DK, bev=.2); m.cyl(.07, .5, .62, .03, .02, 1.3, '#59626e', 9, bev=0, rot=(P2, 0, 0)); [m.ring(.07, .5, .35 + i * .22, .05, .01, '#ffb45c', GLOW, 1.6, n=14, m=4) for i in range(4)]; m.cyl(.07, .5, 1.32, .02, 0, .14, '#ffd9a0', 6, GLOW, 1.8, bev=0, rot=(P2, 0, 0))
    # the ones who walk in first
    m = new('u100'); soldier(m, legs='#5a3a2a', arm=SKIN); helm(m, .705, GOLD); [m.box(0, .83 + .01 * i, .06 - i * .04, .03, .13, .05, '#c8402f', bev=0, rot=(-.15 * i, 0, 0)) for i in range(5)]; cloak(m, '#888', h=.44, w=1.1, f=TINT); m.ball(0, .48, .02, .24, .25, .19, '#a8844a', n=12); m.cyl(.2, .56, .12, .016, .016, 1, WOOD, 7, bev=0, rot=(.15, 0, 0)); [m.box(.2 + q * .08, .98, .18, .12, .2, .02, STEEL, bev=0, top=(.6, 1.0), rot=(.15, 0, q * -1.45)) for q in (-1, 1)]
    m = new('u101'); soldier(m, legs=WHITE, boots='#15130f', arm='#888', coat=1); tube(m, [(0, .73, 0, .085, .09), (0, .8, 0, .105, .11), (0, .92, -.005, .1, .105), (0, 1.0, -.01, .05, .05)], '#1a1615', n=14); m.box(.09, .86, 0, .03, .2, .05, '#c8402f', bev=.3); m.ball(0, .47, .02, .245, .26, .19, STEEL, n=12); m.ball(0, .48, .105, .06, .06, .03, GOLD, n=8); m.cyl(.2, .62, .12, .015, .015, 1.25, WOOD, 7, bev=0); m.box(.2, 1.3, .12, .012, .26, .05, STEEL, bev=0, top=(.3, .2)); m.box(.2, 1.14, .16, .014, .13, .16, STEEL, bev=0, top=(1, .5)); [m.box(q * .15, .575, 0, .1, .025, .12, GOLD, bev=.3) for q in (-1, 1)]
    m = new('u102'); B_ = '#3d4238'; soldier(m, legs=B_, aim=True, arm=B_, boots=DARK); helm(m, .7, B_); m.box(0, .67, .085, .13, .1, .03, '#1a2024', bev=.2); m.box(0, .47, .03, .27, .28, .2, B_, bev=.25); m.box(0, .5, .13, .2, .08, .03, '#888', TINT, bev=.1); [m.box(q * .165, .56, 0, .1, .1, .16, B_, bev=.3) or m.box(q * .062, .2, .05 * q + .06, .09, .13, .05, B_, bev=.3) for q in (-1, 1)]; m.box(-.12, .42, .3, .32, .56, .03, '#272d2a', bev=.2, rot=(-.08, 0, 0)); m.box(-.12, .56, .318, .2, .07, .012, '#8fb4c4', bev=0, rot=(-.08, 0, 0)); rifle(m, .5, .26, DARK, DARK); m.cyl(.05, .44, .2, .035, .035, .05, DARK, 10, bev=0)
    m = new('u103'); I_ = '#e9e2cf'; soldier(m, legs=I_, boots=GOLD, arm=I_); m.ball(0, .7, .01, .2, .22, .22, I_, n=14); m.box(0, .7, .1, .15, .03, .04, '#ff7a5c', GLOW, 1.8, bev=0); m.box(0, .84, -.03, .02, .1, .2, GOLD, bev=0, top=(1, .4)); m.box(0, .47, .03, .28, .28, .2, I_, bev=.3); m.ball(0, .5, .14, .07, .07, .03, '#ff7a5c', GLOW, 1.6, n=9); [m.ball(q * .175, .58, 0, .2, .18, .2, GOLD, n=12) for q in (-1, 1)]; cloak(m, '#888', h=.46, w=1.25, f=TINT); m.cyl(.2, .42, .12, .02, .02, .18, DK, 8, bev=0, rot=(.5, 0, 0)); m.box(.2, .82, .34, .035, .66, .02, '#ffb09c', GLOW, 1.8, bev=0, rot=(.5, 0, 0), top=(.3, 1)); m.ring(-.2, .44, .16, .17, .014, CYAN, GLOW, 1.8, n=26, m=5, rot=(P2, 0, 0)); m.ball(-.2, .44, .16, .07, .07, .05, I_, n=9)
    # guns that look up
    m = new('u112'); m.cyl(0, .08, 0, .3, .26, .1, O_, 16); [m.box(math.cos(a) * .32, .05, math.sin(a) * .32, .1, .05, .4, O_, bev=.1, rot=(0, P2 - a, 0)) for a in (.78, 2.36, 3.93, 5.5)]; m.box(0, .28, -.02, .3, .3, .26, O_, bev=.15); m.box(0, .34, .12, .52, .34, .03, O_, bev=.1, rot=(-.25, 0, 0)); [m.cyl(x * .07, .62 + y * .09, .32 - y * .06, .02, .014, .95, DARK, 8, bev=0, rot=(P2 - .85, 0, 0)) for x in (-1.5, 1.5) for y in (0, 1)]; m.box(0, .34, .14, .2, .1, .03, '#888', TINT, bev=0, rot=(-.25, 0, 0)); soldier(m, x=-.3, z=-.26, legs=G_, arm=G_); helm(m, .7, G_, x=-.3, z=-.26)
    m = new('u113'); m.cyl(0, .14, 0, .34, .26, .2, HULL, 18); m.ring(0, .06, 0, .32, .025, CYAN, GLOW, 1.6, n=28, m=5); m.cyl(0, .4, 0, .1, .16, .34, DK, 12); m.box(0, .52, 0, .34, .1, .3, '#888', TINT, bev=.2); [m.ring(0, .8 + i * .13, .1 + i * .09, .3 - i * .085, .02, '#9fe4ff', GLOW, 1.7, n=30, m=5, rot=(.6, 0, 0)) for i in range(3)]; m.cyl(0, .82, .1, .03, .015, .6, HULL, 8, bev=0, rot=(.6, 0, 0)); [m.box(math.cos(a) * .3, .72, math.sin(a) * .3 + .06, .03, .3, .05, HULL, bev=.1, rot=(.3 * math.sin(a), 0, -.3 * math.cos(a))) for a in (.5, 2.6, 4.7)]
    # ---- one legend for each path ----
    m = new('c0'); I0 = '#4a4644'; HOT = '#ff8a3a'  # walking anvil
    for q in (-1, 1): m.box(q * .2, .1, .06 * q, .24, .18, .36, I0, bev=.2); m.cyl(q * .2, .32, .03 * q, .1, .12, .34, '#38332f', 10); m.ball(q * .48, .98, 0, .4, .38, .4, I0, n=14); limb(m, [(q * .5, .95, 0), (q * .62, .66, .1), (q * .56, .42, .26)], (.1, .11, .13), I0); m.ring(q * .59, .62, .12, .13, .022, '#8a6a34', n=16, m=5, rot=(.4, 0, 0))
    tube(m, [(0, .5, 0, .22, .18), (0, .72, .01, .34, .26), (0, .98, 0, .42, .3), (0, 1.16, -.03, .24, .2)], I0, n=16); m.ball(0, .84, .22, .32, .34, .2, HOT, GLOW, 1.9, n=12); [m.box(x * .075, .84, .315, .025, .34, .03, '#2b2725', bev=0) for x in (-2, -1, 0, 1, 2)]; m.ball(0, 1.24, .06, .22, .22, .24, I0, n=12); [m.box(q * .045, 1.25, .17, .045, .018, .03, HOT, GLOW, 2, bev=0) for q in (-1, 1)]; [m.cyl(q * .17, 1.28, -.2, .05, .06, .4, '#38332f', 10, bev=0) or m.cyl(q * .17, 1.49, -.2, .04, .04, .02, HOT, 10, GLOW, 1.7, bev=0) for q in (-1, 1)]; m.cyl(.56, .62, .34, .035, .035, 1.0, WOOD, 8, bev=0, rot=(.25, 0, 0)); m.box(.56, 1.14, .47, .22, .24, .46, '#5e5a57', bev=.15, rot=(.25, 0, 0)); m.box(0, .58, .16, .3, .1, .06, '#888', TINT, bev=.1)
    def robed(m, x, z, c, f=NONE, s=1, trim=GOLD, y=0):
        tube(m, [(x, y, z, .17 * s, .16 * s), (x, y + .2 * s, z, .125 * s, .11 * s), (x, y + .42 * s, z, .1 * s, .08 * s), (x, y + .55 * s, z, .125 * s, .08 * s), (x, y + .62 * s, z, .05 * s, .05 * s)], c, f, n=14); m.ring(x, y + .03 * s, z, .165 * s, .012, trim, n=20, m=4)
        for q in (-1, 1): limb(m, [(x + q * .115 * s, y + .55 * s, z), (x + q * .17 * s, y + .43 * s, z + .1 * s), (x + q * .09 * s, y + .45 * s, z + .22 * s)], (.05 * s, .055 * s, .06 * s), c, f)
    m = new('c1')
    for i, (x, z) in enumerate(((0, .34), (-.36, -.18), (.36, -.18))): robed(m, x, z, '#888' if i == 0 else '#4a3f7a', TINT if i == 0 else NONE); hood(m, '#3a3164', x, 0, z); eyes(m, '#b8a6ff', x, 0, z); m.cyl(x + .2, .55, z + .12, .014, .011, 1.1, WOOD, 6, bev=0); m.ball(x + .2, 1.14, z + .12, .09, .11, .09, '#a78bff', GLOW, 2, n=8); m.ring(x + .2, 1.14, z + .12, .09, .01, GOLD, n=16, m=4, rot=(.5, 0, .3))
    m.ring(0, .02, 0, .62, .012, '#a78bff', GLOW, 1.8, n=40, m=4); m.ring(0, .02, 0, .5, .007, '#d8ccff', GLOW, 1.6, n=40, m=4); m.ball(0, .95, 0, .16, .16, .16, '#d8ccff', GLOW, 2, n=12); [m.ring(0, .95, 0, .16 + i * .04, .006, '#a78bff', GLOW, 1.8, n=26, m=4, rot=(i * 1.1, 0, .6 + i)) for i in range(3)]
    m = new('c2'); F0, F1 = '#5a4430', '#3c2d20'  # war beast
    tube(m, [(0, .62, -.58, .12, .14), (0, .66, -.42, .25, .28), (0, .7, -.1, .28, .32), (0, .8, .22, .3, .36), (0, .82, .42, .2, .24)], F0, n=16); tube(m, [(0, .86, .36, .2, .24), (0, .88, .58, .17, .17), (0, .8, .76, .1, .11), (0, .75, .9, .075, .07)], F0, n=14); m.ball(0, .765, .93, .07, .05, .05, '#1a1210', n=7)
    for q in (-1, 1): [limb(m, [(q * .17, .62, z), (q * .2, .34, z + b), (q * .2, .08, z + .03)], (.13, .085, .075), F1, n=9) or m.ball(q * .2, .05, z + .07, .17, .1, .22, F1, n=8) for z, b in ((.26, .05), (-.38, -.08))]; m.ball(q * .075, .93, .68, .03, .03, .03, '#9dff8a', GLOW, 2, n=6); m.ball(q * .13, 1.03, .52, .08, .1, .05, F1, n=7); limb(m, [(q * .08, 1.0, .56), (q * .22, 1.18, .5), (q * .34, 1.38, .54), (q * .32, 1.56, .6)], (.03, .026, .018, .006), '#c9b48a', n=6); limb(m, [(q * .22, 1.18, .5), (q * .3, 1.24, .66), (q * .29, 1.36, .74)], (.02, .014, .005), '#c9b48a', n=5); limb(m, [(q * .3, 1.32, .52), (q * .44, 1.44, .5)], (.015, .005), '#c9b48a', n=5); m.cyl(q * .06, .72, .88, .018, .002, .12, '#efe6d0', 6, bev=0, rot=(.4, 0, 0))
    [m.ball(m.r.uniform(-.2, .2), .98 + m.r.uniform(-.04, .06), -.4 + i * .075, .16, .09, .15, m.r.choice(['#4f7a34', '#6b9440', '#3f6630']), n=7) for i in range(11)]; m.box(0, 1.0, -.02, .4, .06, .3, '#888', TINT, bev=.2); [m.ball(.12 * math.cos(i * 2.1), 1.07, -.3 + i * .1, .05, .04, .05, '#ffd2e6', n=6) for i in range(5)]
    m = new('c3')  # dread choir
    for x, z, h in ((0, .1, .16), (-.34, -.16, .06), (.34, -.16, .06)): robed(m, x, z, '#2a2430', y=h, s=1.12, trim='#7a6a90'); m.ball(x, h + .79, z - .012, .19, .23, .2, '#2a2430', n=12); m.ball(x, h + .765, z + .06, .11, .16, .1, '#e8e0d8', n=10); m.ball(x, h + .735, z + .105, .045, .085, .03, '#ff5cc0', GLOW, 1.9, n=8); [m.ball(x + q * .025, h + .8, z + .102, .024, .03, .02, '#140d16', n=6) for q in (-1, 1)]
    m.cyl(0, .06, .1, .1, .2, .05, '#ff5cc0', 14, GLOW, .9, bev=0); [m.ring(0, .95 + i * .02, .36 + i * .15, .09 + i * .075, .009, '#ff8ad0', GLOW, 1.7 - i * .3, n=26, m=4, rot=(P2, 0, 0)) for i in range(3)]; m.cyl(0, .85, -.42, .02, .02, 1.7, WOOD, 7, bev=0); m.box(0, 1.6, -.42, .5, .05, .05, WOOD, bev=0); [m.cyl(q * .19, 1.42, -.42, .1, .05, .18, '#a8844a', 12, bev=0) for q in (-1, 1)]; m.box(0, 1.34, -.41, .16, .42, .015, '#888', TINT, bev=0)
    m = new('c4')  # living saint
    robed(m, 0, 0, '#f3ead2', y=.26, s=1.3); m.box(0, .78, .115, .13, .5, .02, '#888', TINT, bev=0); m.ball(0, 1.17, .01, .15, .19, .17, SKIN, n=12); tube(m, [(0, 1.28, -.01, .06, .06), (0, 1.22, -.03, .1, .1), (0, 1.05, -.08, .1, .05), (0, .86, -.11, .07, .03)], '#d9a94a', n=10); m.ring(0, 1.22, -.09, .21, .014, '#ffe08a', GLOW, 2, n=32, m=5, rot=(P2, 0, 0)); [m.cyl(math.cos(a) * .27, 1.22 + math.sin(a) * .27, -.09, .01, 0, .1, '#ffe08a', 4, GLOW, 1.9, bev=0, rot=(0, 0, a - P2)) for a in [i * math.tau / 12 for i in range(12)]]
    for q in (-1, 1): [m.box(q * (.16 + i * .085), .98 + i * .055 - (i > 5) * (i - 5) * .05, -.17, .075, .62 - i * .035, .014, WHITE, bev=0, rot=(0, q * -.2, q * (.35 + i * .07)), top=(1.3, 1)) for i in range(8)]
    m.cyl(.3, .85, .26, .014, .014, 1.7, GOLD, 7, bev=0); m.box(.3, 1.5, .26, .26, .03, .03, GOLD, bev=0); m.box(.3, 1.24, .27, .24, .44, .012, '#888', TINT, bev=0); m.ball(-.13, .86, .34, .1, .12, .1, '#ffe6a8', GLOW, 2, n=9); m.cyl(0, .1, 0, .34, .06, .03, '#ffe08a', 24, GLOW, .8, bev=0)
    m = new('c5'); BO = '#d9d2bc'  # night host: what is left of three soldiers
    for x, z, ry in ((0, .24, 0), (-.32, -.12, .3), (.32, -.12, -.3)):
        for q in (-1, 1): limb(m, [(x + q * .05, .36, z), (x + q * .06, .2, z + .03 + q * .03), (x + q * .06, .03, z + q * .06)], (.02, .017, .016), BO, n=6); m.ball(x + q * .06, .025, z + q * .06 + .03, .05, .035, .1, BO, n=6); limb(m, [(x + q * .13, .57, z), (x + q * .17, .43, z + .05), (x + q * .13, .4, z + .19)], (.02, .016, .014), BO, n=6)
        m.cyl(x, .46, z - .02, .018, .02, .24, BO, 6, bev=0); m.ball(x, .36, z, .14, .07, .09, BO, n=8); [m.ring(x, .46 + i * .045, z, .085 + (i == 1) * .012, .009, BO, n=16, m=4, flat=1) for i in range(3)]; m.box(x, .585, z, .26, .025, .03, BO, bev=.2); m.ball(x, .7, z, .12, .14, .14, BO, n=10); m.box(x, .635, z + .04, .075, .04, .06, BO, bev=.2); [m.ball(x + q * .026, .71, z + .062, .03, .032, .02, '#7dffb0', GLOW, 2, n=6) for q in (-1, 1)]; m.box(x + .13, .56, z + .26, .02, .62, .05, '#7d8474', bev=0, rot=(.5, 0, 0), top=(1, .3)); m.ball(x, .74, z - .01, .16, .12, .17, '#5b6157', n=9, cut=0)
    cloak(m, '#888', 0, 0, .24, .44, 1, TINT); m.cyl(0, .02, 0, .5, .5, .02, '#7dffb0', 26, GLOW, .5, bev=0); m.cyl(-.13, .8, .3, .012, .012, 1.3, WOOD, 6, bev=0); m.box(.0, 1.3, .3, .26, .3, .012, '#26302a', bev=0)
    m = new('c6')  # oracle engine
    m.ball(0, 1.02, 0, .56, .56, .56, HULL, n=22); m.ball(0, 1.02, .16, .4, .4, .34, DK, n=18); m.ball(0, 1.02, .27, .24, .24, .2, '#ffcf5a', GLOW, 2, n=16); m.ball(0, 1.02, .36, .09, .15, .04, '#2a1a08', n=10); [m.ring(0, 1.02, 0, .36 + i * .07, .014, (CYAN, GOLD, CYAN)[i], (GLOW, NONE, GLOW)[i], 1.6, n=44, m=5, rot=((.4, 1.2, -.7)[i], 0, (.3, -.5, 1.1)[i])) for i in range(3)]; m.box(0, 1.33, -.02, .3, .07, .26, '#888', TINT, bev=.3)
    for i in range(3): a = .52 + i * math.tau / 3; k = (math.cos(a) * .5, .86, math.sin(a) * .5); limb(m, [(math.cos(a) * .2, .84, math.sin(a) * .2), k, (math.cos(a) * .56, .42, math.sin(a) * .56), (math.cos(a) * .66, .02, math.sin(a) * .66)], (.045, .055, .04, .02), STEEL); m.ball(*k, .13, .13, .13, DK, n=9); m.ring(k[0] * 1.1, .5, k[2] * 1.1, .05, .012, CYAN, GLOW, 1.6, n=12, m=4)
    m = new('c7'); T_ = '#c9ced6'  # titan frame
    for q in (-1, 1): m.box(q * .19, .06, .1 * q + .03, .2, .1, .38, DK, bev=.2); m.box(q * .19, .28, .08 * q, .15, .34, .18, T_, bev=.25, top=(1.15, 1.2)); m.ball(q * .19, .48, .06 * q + .03, .16, .16, .17, DK, n=10); m.box(q * .18, .66, .02 * q, .17, .3, .2, T_, bev=.25); m.ball(q * .42, 1.22, 0, .34, .3, .34, '#888', TINT, n=14); m.box(q * .47, .98, .02, .13, .3, .14, DK, bev=.2); m.box(q * .5, .76, .16, .17, .19, .4, T_, bev=.25); m.cyl(q * .5, .78, .44, .045, .04, .26, DARK, 10, bev=0, rot=(P2, 0, 0)); m.cyl(q * .5, .78, .58, .032, .032, .015, '#ff7ab8', 10, GLOW, 2, bev=0, rot=(P2, 0, 0)); m.cyl(q * .14, 1.34, -.24, .05, .06, .2, DK, 10, rot=(-.5, 0, 0)); m.ball(q * .03, 1.445, .11, .02, .02, .02, '#ff7ab8', GLOW, 2, n=6)
    m.box(0, .84, 0, .34, .16, .24, DK, bev=.2); tube(m, [(0, .9, 0, .17, .13), (0, 1.05, .01, .27, .18), (0, 1.24, 0, .31, .19), (0, 1.36, -.02, .16, .12)], T_, n=16); m.ball(0, 1.14, .15, .18, .2, .1, '#ff7ab8', GLOW, 1.7, n=11); m.ball(0, 1.45, .02, .16, .19, .19, T_, n=12); m.ball(0, 1.42, .075, .11, .12, .08, SKIN, n=9); [m.cyl(x * .06, .74, -.12, .014, .014, .34, '#7a2c4c', 5, bev=0, rot=(.3, 0, 0)) for x in (-1, 0, 1)]
    m = new('c8'); C8, C9 = '#c8604a', '#e8a07a'  # reef lord on a war crab
    m.ball(0, .42, 0, .95, .42, .66, C8, n=20); m.ball(0, .36, .02, .8, .3, .58, C9, n=16); [m.ball(m.r.uniform(-.34, .34), .6, m.r.uniform(-.2, .18), .1, .06, .1, C9, n=6) for _ in range(9)]; [m.cyl(m.r.uniform(-.38, .38), .62, -.18 - i * .02, .03, .004, .16, '#f2c9b0', 6, bev=0, rot=(-.4, 0, m.r.uniform(-.4, .4))) for i in range(6)]
    for q in (-1, 1):
        for z in (-.24, -.06, .12): limb(m, [(q * .36, .36, z), (q * .66, .5, z * 1.7), (q * .84, .02, z * 2.2)], (.06, .05, .012), C8, n=7)
        limb(m, [(q * .36, .4, .24), (q * .56, .44, .5), (q * .42, .46, .7)], (.07, .075, .08), C8); m.ball(q * .38, .48, .82, .26, .2, .34, C8, n=11); m.box(q * .3, .5, 1.04, .05, .09, .28, C9, bev=.3, rot=(0, q * -.25, 0), top=(.4, 1)); m.box(q * .46, .48, 1.02, .06, .11, .26, C8, bev=.3, rot=(0, q * -.15, 0)); m.cyl(q * .1, .64, .3, .014, .014, .16, C8, 6, bev=0); m.ball(q * .1, .73, .3, .06, .06, .06, '#0f1d22', n=8)
    soldier(m, y=.46, z=-.06, seat=True, legs='#2f6a74', boots='#1d444c', arm='#3f8a94'); m.ball(0, 1.17, -.06, .18, .19, .19, '#5fb0a8', n=11, cut=0); [m.box(q * .07, 1.27, -.1, .012, .15, .14, '#5fd0c0', bev=0, rot=(-.3, 0, q * -.4), top=(1, .4)) for q in (-1, 0, 1)]; m.cyl(.22, 1.05, .12, .014, .014, 1.3, GOLD, 7, bev=0, rot=(.3, 0, 0)); [m.cyl(.22 + q * .06, 1.76, .34, .012, .002, .2, GOLD, 5, bev=0, rot=(.3, 0, 0)) for q in (-1, 0, 1)]; m.box(.22, 1.66, .305, .15, .02, .02, GOLD, bev=0, rot=(.3, 0, 0))
    m = new('c9'); W9, W8 = '#d8c4a0', '#8a6a4a'  # sky rider, wings out, a little off the ground
    tube(m, [(0, .86, -.66, .03, .03), (0, .84, -.42, .11, .12), (0, .86, -.1, .16, .17), (0, .92, .2, .15, .17), (0, 1.04, .4, .09, .1), (0, 1.14, .5, .08, .09)], W9, n=14); m.ball(0, 1.18, .55, .17, .17, .2, WHITE, n=12); m.cyl(0, 1.14, .69, .045, .005, .15, '#e0a83a', 7, bev=0, rot=(P2 + .4, 0, 0)); [m.ball(q * .07, 1.21, .6, .03, .03, .03, '#140d08', n=6) for q in (-1, 1)]
    for q in (-1, 1):
        limb(m, [(q * .12, .98, .14), (q * .5, 1.24, .16), (q * .95, 1.2, .06), (q * 1.3, 1.04, -.1)], (.05, .045, .032, .012), W8, n=7)
        for i in range(12): k = i / 11; x = .2 + k * 1.08; y = 1.0 + math.sin(min(1, k * 1.5) * P2) * .24 - max(0, k - .6) * .5; m.box(q * x, y - .03, .02 - (.24 + .1 * math.sin(k * 3)) + k * .02, .115, .012, .5 - k * .12, WHITE if i % 3 else W8, bev=0, rot=(-.1, q * (-.15 - k * .55), q * (.18 - k * .5)), top=(1, 1))
        [m.box(q * .06 * i, .85, -.8, .06, .012, .36, WHITE, bev=0, rot=(0, q * i * -.18, 0)) for i in (0, 1, 2)]; limb(m, [(q * .08, .76, .06), (q * .1, .56, .0), (q * .1, .46, .1)], (.05, .028, .012), '#e0a83a', n=6)
    soldier(m, y=.76, z=-.02, seat=True, legs='#6a5038'); m.ball(0, 1.48, -.02, .15, .12, .16, '#6a4a30', n=9, cut=0); [m.ball(q * .035, 1.46, .055, .045, .04, .03, '#9fe4ff', n=6) for q in (-1, 1)]; m.box(0, 1.33, -.22, .1, .05, .36, '#888', TINT, bev=.2, rot=(.2, 0, 0)); m.cyl(.2, 1.3, .3, .013, .01, 1.5, WOOD, 6, bev=0, rot=(1.25, 0, 0)); m.cyl(.2, 1.55, 1.05, .03, 0, .16, STEEL, 6, bev=0, rot=(1.25, 0, 0))
    m = new('c10')  # free company
    for x, z, cl, f in ((0, .22, '#888', TINT), (-.34, -.12, '#c8923a', NONE), (.34, -.12, '#7a2c3a', NONE)): soldier(m, x=x, z=z, cloth=cl, f=f, legs=('#efe6d0', '#7a2c3a', '#c8923a')[int(x * 3) % 3], arm='#efe6d0'); [m.ball(x + q * .14, .55, z, .16, .14, .14, cl, f, n=9) for q in (-1, 1)]; m.cyl(x, .77, z, .19, .19, .02, '#2a1c1a', 16, bev=0, sq=(1, .85)); m.ball(x, .79, z, .17, .13, .17, '#2a1c1a', n=10, cut=0); limb(m, [(x - .08, .82, z), (x - .16, .95, z - .08), (x - .2, .92, z - .18)], (.03, .035, .008), '#efe6d0' if x else '#c8402f', n=6)
    m.cyl(.2, .8, .34, .016, .016, 1.6, WOOD, 7, bev=0); m.box(.2, 1.55, .34, .34, .03, .03, GOLD, bev=0); m.box(.2, 1.3, .345, .32, .44, .012, GOLD, bev=0); m.box(.2, 1.3, .354, .2, .26, .008, '#888', TINT, bev=0); [m.box(x, .58, z + .2, .02, .72, .04, STEEL, bev=0, rot=(.6, 0, 0), top=(1, .3)) for x, z in ((-.2, -.02), (.48, -.02))]; m.box(-.02, .1, -.36, .36, .2, .24, '#6e4a2c', bev=.1); m.box(-.02, .1, -.36, .37, .04, .25, GOLD, bev=0); [m.cyl(-.02 + m.r.uniform(-.14, .14), .22 + m.r.uniform(0, .05), -.36 + m.r.uniform(-.09, .09), .035, .035, .012, GOLD, 10, bev=0, rot=(m.r.uniform(-.5, .5), 0, m.r.uniform(-.5, .5))) for _ in range(22)]
    m = new('c11')  # second dawn: the same soldier twice, and the hour that did it
    soldier(m, z=.12, legs='#2a3a5a', boots=GOLD, arm='#2a3a5a'); helm(m, .705, GOLD, z=.12); m.box(0, .47, .17, .22, .24, .1, GOLD, bev=.3); m.box(.2, .7, .36, .022, .66, .045, '#ffe9b0', GLOW, 1.7, bev=0, rot=(.45, 0, 0), top=(1, .3))
    for x, z, g in ((-.3, -.12, .75), (.3, -.12, .75)): soldier(m, x=x, z=z, cloth='#9fc4ff', legs='#7fa8f0', boots='#7fa8f0', f=NONE, arm='#8fb8ff'); m.ball(x, .7, z, .17, .18, .18, '#bcd8ff', GLOW, g, n=10)
    R0 = (0, .86, -.3); m.ring(*R0, .58, .03, GOLD, n=48, m=6, rot=(P2, 0, 0)); m.ring(*R0, .5, .01, '#ffd98a', GLOW, 1.8, n=48, m=4, rot=(P2, 0, 0)); [m.box(math.cos(a) * .53, R0[1] + math.sin(a) * .53, R0[2], .1 if i % 3 == 0 else .05, .022, .03, '#ffe9b0', GLOW, 1.7, bev=0, rot=(0, 0, a)) for i, a in enumerate([k * math.tau / 12 for k in range(12)])]; m.box(.0, R0[1] + .17, R0[2] + .02, .03, .36, .02, GOLD, bev=0, rot=(0, 0, 0)); m.box(.11, R0[1] + .04, R0[2] + .02, .025, .26, .02, GOLD, bev=0, rot=(0, 0, -1.2)); m.ball(*R0, .08, .08, .06, GOLD, n=9); [m.cyl(q * .3, .16, -.3, .03, .04, .34, GOLD, 8, bev=0, rot=(0, 0, q * .5)) for q in (-1, 1)]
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

# ---------------- the named wonders of the twelve paths, by their place in WONDERS ----------------
def marvels():
    H = {}; P2 = math.pi / 2; T = 6.2832; new = lambda k: H.setdefault(k, soft(hash_(k)))
    def pad(m, r, c=STONE, n=28, h=.1): m.cyl(0, h / 2, 0, r, r * .97, h, c, n); m.cyl(0, h * 1.4, 0, r * .9, r * .88, h * .8, c, n); return h * 1.8
    def plinth(m, w, d, c=STONE, n=3, h=.09): [m.box(0, h * (i + .5), 0, w - i * .2, h, d - i * .2, c, bev=.1) for i in range(n)]; return n * h
    def around(n, r, o=0): return [(math.cos(i / n * T + o) * r, math.sin(i / n * T + o) * r, i / n * T + o) for i in range(n)]
    def hammer(m, x, y, z, s, a=0): m.cyl(x + math.sin(a) * s * .5, y + math.cos(a) * s * .5, z, .05 * s, .04 * s, s, WOOD, 8, bev=0, rot=(0, 0, -a)); m.box(x + math.sin(a) * s, y + math.cos(a) * s, z, .62 * s, .3 * s, .3 * s, STEEL, bev=.15, rot=(0, 0, -a)); [m.box(x + math.sin(a) * s + q * .3 * s * math.cos(a), y + math.cos(a) * s - q * .3 * s * math.sin(a), z, .05 * s, .34 * s, .34 * s, GOLD, bev=0, rot=(0, 0, -a)) for q in (-1, 1)]
    def person(m, x, y, z, s, c, ry=0, arms=0): # a statue
        for q in (-1, 1): tube(m, [(x + q * .1 * s, y, z, .07 * s, .08 * s), (x + q * .09 * s, y + .45 * s, z, .09 * s, .1 * s)], c, n=9)
        tube(m, [(x, y + .05 * s, z, .2 * s, .16 * s), (x, y + .5 * s, z, .17 * s, .14 * s), (x, y + .85 * s, z, .22 * s, .14 * s), (x, y + 1.0 * s, z, .2 * s, .12 * s), (x, y + 1.06 * s, z, .06 * s, .06 * s)], c, n=14); m.ball(x, y + 1.22 * s, z, .2 * s, .26 * s, .23 * s, c, n=14)
        [tube(m, [(x + q * .21 * s, y + .98 * s, z, .07 * s, .07 * s), (x + q * (.33 if not arms else .42) * s, y + (.72 if not arms else 1.15) * s, z + .05 * s, .055 * s, .055 * s), (x + q * (.18 if not arms else .5) * s, y + (.62 if not arms else 1.5) * s, z + .2 * s, .045 * s, .045 * s)], c, n=8) for q in (-1, 1)]
    def ship(m, x, y, z, w, l, c='#7a4c30'): hullboat(m, x, y, z, w, l, c); m.cyl(x, y + .55, z, .02, .014, .8, WOOD, 6, bev=0); m.box(x, y + .62, z + .04, w * 1.5, .42, .015, WHITE, bev=0, rot=(.1, 0, 0))
    def gearw(m, x, y, z, r, c, n=14, rot=(P2, 0, 0)):
        M_ = Euler(rot).to_matrix(); m.ring(x, y, z, r, r * .12, c, n=36, m=6, rot=rot); m.cyl(x, y, z, r * .2, r * .2, r * .3, c, 12, rot=rot)
        for i in range(n): a = i / n * T; o = M_ @ V((math.cos(a) * r * 1.14, 0, math.sin(a) * r * 1.14)); m.ball(x + o.x, y + o.y, z + o.z, r * .2, r * .2, r * .2, c, n=6)
        for i in range(3): a = i / 3 * math.pi; o = M_ @ V((math.cos(a), 0, math.sin(a))); e = o.to_track_quat('Y', 'Z').to_euler(); m.box(x, y, z, r * .1, r * 1.9, r * .1, c, bev=0, rot=tuple(e))
    # Forge
    m = new('w12'); y = plinth(m, 2.8, 2.2, '#7d746c'); m.box(0, y + .6, 0, 2, 1.2, 1.3, '#8a7466', bev=.02); m.gable(0, y + 1.2, 0, 1.3, .7, 2, '#4b525e', .12, ry=P2, wall='#8a7466'); [m.box(x, y + .65, q * .68, .16, 1.3, .14, '#6d5a4e', bev=.08) for x in (-.9, -.45, 0, .45, .9) for q in (-1, 1)]; [m.box(x, y + .6, .665, .22, .7, .02, '#ff9a3c', GLOW, 1.3, bev=0) for x in (-.68, -.22, .22, .68)]; hammer(m, -.42, y + 1.85, .0, 1.1, .5); hammer(m, .42, y + 1.85, .1, 1.1, -.5); [torch(m, x, .1, 1.15, s=2) for x in (-1.2, 1.2)]
    m = new('w13'); y = plinth(m, 3, 2.4, '#5d5f63', 2); [m.box(-.95 + i * .62, y + .45, -.2, .6, .9, 1.5, BRICK_, WALL, bev=0) or m.box(-.95 + i * .62, y + 1.0, -.2, .6, .34, 1.5, '#4a4f58', bev=0, top=(.1, 1)) or m.box(-.8 + i * .62, y + 1.0, -.2, .03, .26, 1.36, GLASS, GLOW, 1, bev=0, rot=(0, 0, .62)) for i in range(4)]; [m.cyl(-1.1 + i * .55, y + 1.5, -1.0, .15, .1, 2.6 + (i % 2) * .4, '#8a5444', 16, bev=0) or m.ring(-1.1 + i * .55, y + 2.75 + (i % 2) * .4, -1.0, .11, .03, '#ff9a3c', GLOW, 1.6, n=16, m=4) for i in range(5)]; [m.cyl(x, y + .35, .85, .24, .2, .7, '#5b4a44', 16, bev=0) or m.cyl(x, y + .71, .85, .17, .17, .03, '#ff8a2c', 14, GLOW, 2, bev=0) for x in (-.9, -.3)]; m.box(.5, y + .12, .85, 1.1, .05, .1, '#ff8a2c', GLOW, 1.8, bev=0); [m.box(.2 + i * .28, y + .1, 1.02, .2, .1, .14, STEEL, bev=.1) for i in range(4)]
    m = new('w14'); pad(m, 1.4, '#6d7682', 8, .12); m.cyl(0, .7, 0, .5, .36, 1.1, '#4b525e', 14, bev=0); stone(m, 0, 2.4, 0, 2.1, 2.0, 2.1, '#a8a49e', 9, .12, 4); [tube(m, [(math.cos(a) * 1.2, .1, math.sin(a) * 1.2, .09, .09), (math.cos(a) * 1.42, 1.5, math.sin(a) * 1.42, .07, .07), (math.cos(a) * 1.02, 2.5, math.sin(a) * 1.02, .06, .06)], STEEL, n=8) for a in (.5, 2.07, 3.64, 5.2)]; m.cyl(0, 1.32, 0, .44, .52, .2, '#ff8a2c', 18, GLOW, 1.8, bev=0); m.ring(0, 2.4, 0, 1.14, .05, STEEL, n=48, m=6); m.ring(0, 2.4, 0, 1.18, .02, '#ff9a3c', GLOW, 1.7, n=48, m=4)
    # Arcana
    m = new('w15'); y = plinth(m, 2.0, 2.0, '#6a6e8c'); m.box(0, y + 1.7, 0, .62, 3.2, .62, '#3e4468', bev=.04, top=(.62, .62)); m.box(0, y + 3.5, 0, .4, .42, .4, GOLD, bev=0, top=(.02, .02)); [side(m, math.sin(a) * (.3 - k * .012), y + .5 + k * .32, math.cos(a) * (.3 - k * .012), a, .1 + (k * 7 % 3) * .06, .1, .02, '#9cc8ff', GLOW, 1.7, .0) for a in (0, P2, math.pi, -P2) for k in range(8)]; [m.box(x, y + .3, z, .24, .6, .24, '#565c84', bev=.05, top=(.7, .7)) or m.ball(x, y + .72, z, .16, .16, .16, '#9cc8ff', GLOW, 1.5, n=10) for x in (-.75, .75) for z in (-.75, .75)]
    m = new('w16'); pad(m, 1.4, '#565c84'); [m.box(x * .9, .7, z * .9, .14, 1.2, .14, '#6a6e8c', bev=.1, rot=(-z * .3, 0, x * .3)) for x, z, a in around(5, 1)]; m.cyl(0, 1.3, 0, .06, .3, 1.4, '#565c84', 10, bev=0); m.cyl(0, 2.6, 0, .34, .62, 1.3, '#6f77a6', 10, WALL, bev=0); m.cyl(0, 3.32, 0, .8, .8, .16, '#8a92c0', 10); [m.box(x * .78, 3.48, z * .78, .14, .18, .14, '#8a92c0', bev=0, rot=(0, -a, 0)) for x, z, a in around(10, 1)]; m.cyl(0, .5, 0, .16, .005, .5, '#3e4a78', 10, bev=0, rot=(math.pi, 0, 0)); [m.ring(0, h, 0, r, .02, '#9cc8ff', GLOW, 1.6, n=36, m=4) for h, r in ((.45, .5), (1.0, .7), (1.7, .55))]; [stone(m, x * 1.15, 1.6 + i * .28, z * 1.15, .3, .24, .26, '#6a6e8c', i + 2) for i, (x, z, a) in enumerate(around(5, 1, .4))]
    m = new('w18'); pad(m, 1.2, '#7d7a92'); [m.ring(0, .25 + i * .22, 0, .9 - i * .16, .02, '#9cc8ff', GLOW, 1.5, n=36, m=4) for i in range(4)]; b0 = 1.9; tube(m, [(0, .95, 0, .02, .02), (.05, 1.25, 0, .4, .38), (0, 1.6, 0, .85, .8), (0, 1.86, 0, 1.15, 1.1), (0, b0, 0, 1.12, 1.08)], '#75695f', n=16); m.cyl(0, b0 + .02, 0, 1.12, 1.1, .06, '#5f8a48', 22, bev=0)
    m.box(0, b0 + .35, 0, .9, .6, .55, '#d9cdbb', WALL, bev=0); m.gable(0, b0 + .65, 0, .55, .34, .9, '#4f6aa6', .06, ry=P2, wall='#d9cdbb'); [m.cyl(x, b0 + .6, z, .15, .13, 1.1, '#d9cdbb', 12, WALL, bev=0) or m.cyl(x, b0 + 1.4, z, .2, .005, .5, '#4f6aa6', 12, bev=0) for x, z in ((-.55, .3), (.55, .3), (.5, -.35))]; m.cyl(-.1, b0 + 1.1, -.05, .16, .14, .8, '#d9cdbb', 12, WALL, bev=0); m.dome(-.1, b0 + 1.5, -.05, .17, '#4f6aa6', 1.2, n=14, tip=GOLD); [leafy(m, x, b0 + .24, z, .3, .3, '#4a7a30', i, 26, .3) for i, (x, z) in enumerate(((-.85, -.2), (.1, .75), (.85, -.05), (-.5, -.65)))]
    # Verdance
    m = new('w19'); y = plinth(m, 2.8, 2.8, '#c8b48c', 1)
    for i in range(4): s = 2.4 - i * .55; yy = y + i * .72; m.box(0, yy + .06, 0, s, .12, s, '#d9c69a', bev=.05); m.columns([(a * s * .42, b * s * .42) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b], yy + .1, .5, .06, '#d9c69a'); m.box(0, yy + .66, 0, s, .12, s, '#d9c69a', bev=.05); [leafy(m, math.cos(a) * s * .46, yy + .82, math.sin(a) * s * .46, .42, .3, ['#4a7a30', '#5f9038', '#6fa04a'][int(a * 2) % 3], int(a * 9) + i, 22, .32) or tube(m, [(math.cos(a) * s * .52, yy + .75, math.sin(a) * s * .52, .05, .03), (math.cos(a) * s * .54, yy + .35, math.sin(a) * s * .54, .02, .02)], '#5a8a3c', n=5) for a in [k * .785 + .39 for k in range(8)]]
    m.box(0, 1.2, 1.28, .22, 2.2, .04, '#bfe6f6', bev=0, rot=(-.38, 0, 0))
    m = new('w21'); y = plinth(m, 3, 2, WHITE, 2); G2 = '#bfe0d6'
    m.box(0, y + .5, 0, 2.4, 1, 1.1, G2, bev=0); m.cyl(0, y + 1, 0, .55, .55, 2.4, G2, 20, bev=0, rot=(0, 0, P2)); m.cyl(0, y + .7, .1, .75, .75, 1.4, G2, 24, bev=0); m.dome(0, y + 1.4, .1, .75, G2, 1, n=24, tip=GOLD); [m.box(-1.2 + i * .3, y + .5, q * .555, .035, 1, .03, '#f6faf6', bev=0) for i in range(9) for q in (-1, 1)]; [m.ring(-1.2 + i * .3, y + 1, 0, .56, .018, '#f6faf6', n=28, m=4, rot=(0, 0, P2)) for i in range(9) if abs(i - 4) > 2]; [m.ring(0, y + h, .1, .76 * k, .018, '#f6faf6', n=32, m=4) for h, k in ((.4, 1), (.9, 1), (1.4, 1), (1.78, .87), (2.02, .56))]; [m.ring(0, y + 1.4, .1, .76, .016, '#f6faf6', n=40, m=4, rot=(P2, a, 0)) for a in (0, .785, 1.57, 2.356)]; [leafy(m, x, y + .2, z, .4, .4, '#4a7a30', i, 26, .3) for i, (x, z) in enumerate(((-1.35, .75), (1.35, .75), (-.95, .8), (.95, .8)))]
    m = new('w22'); m.cyl(0, .06, 0, 1.3, 1.2, .12, '#4f6a34', 20, bev=0)
    for k in range(3): tube(m, [(math.cos(k * 2.094 + i * .55) * (.34 - i * .012), i * .42, math.sin(k * 2.094 + i * .55) * (.34 - i * .012), .15 - i * .006, .15 - i * .006) for i in range(16)], ['#5a9a3c', '#4a8436', '#6fae48'][k], n=8)
    for i in range(20): a = i * 2.4; y = .4 + i * .29; b = bmesh.new(); vs = [b.verts.new(p) for p in ((.2, 0, 0), (.6, .14, -.26), (1.05, -.02, 0), (.6, .14, .26))]; b.faces.new((vs[0], vs[3], vs[2], vs[1])); m.done(b, m.at(0, y, 0, 0, a), '#6fae48' if i % 2 else '#4a8a3c', NONE, 1)
    [m.ball(x, y, z, w, w * .5, w, '#f4f8fc', n=12) for x, y, z, w in ((0, 6.3, 0, 1.5), (.7, 6.2, .3, 1), (-.7, 6.25, -.2, 1.1), (.1, 6.2, -.7, .9))]; m.box(0, 6.8, 0, .4, .4, .4, '#e4dac6', bev=0); m.hip(0, 7, 0, .4, .3, .4, GOLD)
    # Choir
    m = new('w23'); pad(m, 1.5, WHITE); m.cyl(0, .7, 0, 1.2, 1.15, 1.1, '#efdfe8', 30, bev=0); [m.box(x * 1.19, .65, z * 1.19, .05, .7, .26, '#5a3a4c', bev=0, rot=(0, -a, 0)) or m.ball(x * 1.2, 1.0, z * 1.2, .06, .26, .26, '#5a3a4c', n=8) for x, z, a in around(14, 1)]; m.ring(0, 1.28, 0, 1.18, .07, WHITE, n=40, m=6); m.dome(0, 1.3, 0, 1.1, '#e0a8c6', .72, n=30); [tube(m, [(math.cos(a) * 1.115 * math.cos(b), 1.3 + 1.115 * .72 * math.sin(b), math.sin(a) * 1.115 * math.cos(b), .025, .02) for b in [k * .22 for k in range(7)]], WHITE, n=5) for a in [k * T / 12 for k in range(12)]]; m.cyl(0, 2.2, 0, .26, .24, .3, WHITE, 16, bev=0); m.dome(0, 2.35, 0, .26, '#ffc4e2', 1, GLOW, n=14)
    m = new('w24'); y = plinth(m, 2.2, 2.2, WHITE)
    for i in range(5): s = 1.5 - i * .24; yy = y + i * .72; [m.box(a * s / 2, yy + .32, b * s / 2, .11, .64, .11, '#c98aa8', bev=0) for a in (-1, 1) for b in (-1, 1)]; m.box(0, yy + .67, 0, s + .34, .07, s + .34, '#7a3a56', bev=0, top=(.8, .8)); n = max(1, 3 - i // 2); [m.cyl(-s * .3 + j * s * .6 / max(1, n - 1) if n > 1 else 0, yy + .38, z, .11, .05, .2, GOLD, 12, bev=0) or m.ball(-s * .3 + j * s * .6 / max(1, n - 1) if n > 1 else 0, yy + .27, z, .06, .06, .06, GOLD, n=6) for j in range(n) for z in (-s * .36, s * .36)]
    m.hip(0, y + 3.6, 0, .6, .5, .6, '#7a3a56'); m.ball(0, y + 4.15, 0, .16, .16, .16, '#ffc4e2', GLOW, 1.7, n=10)
    m = new('w25'); y = plinth(m, 3, 2.2, WHITE, 2)
    for i, (x, s) in enumerate(((-.75, 1), (-.15, 1.45), (.5, 1.15), (1.0, .75))): # shells
        b = bmesh.new(); L = []
        for j in range(8): t = j / 7; L.append([b.verts.new((x + (.25 - t * .75) * s * .8 + .12 * s * math.sin(t * 3), y + math.sin(a) * s * (1 - (1 - t) ** 2) * 1.15 + .01, math.cos(a) * s * .62 * t ** .6)) for a in [k * math.pi / 12 for k in range(13)]])
        for A, B in zip(L, L[1:]): [b.faces.new((A[k], A[k + 1], B[k + 1], B[k])) for k in range(12)]
        g = bmesh.ops.solidify(b, geom=b.faces[:], thickness=.05); bmesh.ops.recalc_face_normals(b, faces=b.faces); m.done(b, Matrix.Identity(4), '#fff2f8', NONE, 1)
    m.box(-.1, y + .15, 0, 2.6, .3, 1.5, '#e0a8c6', bev=.05); m.box(-1.32, y + .18, 0, .02, .2, 1.2, GLASS, GLOW, 1.3, bev=0)
    m = new('w26'); y = pad(m, 1.4, '#e6d3e0'); m.cyl(0, y + .5, 0, .9, .8, 1, '#efdfe8', 24, WALL, bev=0); m.cyl(0, y + 1.05, 0, .96, .96, .1, WHITE, 24, bev=0); [m.ball(math.cos(i * 2.4) * (.62 - i * .045), y + 1.5 + i * .26, math.sin(i * 2.4) * (.62 - i * .045), .5 - i * .02, .5 - i * .02, .5 - i * .02, ['#ffc4e2', '#e2c8ff', '#fff0f8'][i % 3], GLOW if i % 3 == 0 else NONE, .9, n=14) for i in range(10)]; tube(m, [(0, y + 1, 0, .1, .1), (.1, y + 2.5, 0, .07, .07), (0, y + 4.2, 0, .02, .02)], WHITE, n=8)
    # Altar
    m = new('w28'); y = plinth(m, 1.9, 3, '#e6d9b8', 2); C_ = '#efe5c8'; m.box(0, y + .7, .1, .9, 1.4, 2.4, C_, WALL, bev=0); m.gable(0, y + 1.4, .1, .9, .6, 2.4, GOLD, .06, wall=C_); m.box(0, y + .7, .3, 1.8, 1.4, .7, C_, WALL, bev=0); m.gable(0, y + 1.4, .3, .7, .55, 1.8, GOLD, .05, ry=P2, wall=C_); m.cyl(0, y + 2.2, .3, .4, .38, .5, C_, 16, WALL, bev=0); m.dome(0, y + 2.45, .3, .42, GOLD, 1.25, n=22, tip='#ffe9a8'); [m.box(x, y + 1.1, -1.1, .4, 2.2, .4, C_, bev=.03) or m.dome(x, y + 2.2, -1.1, .22, GOLD, 1.5, n=14, tip='#ffe9a8') for x in (-.5, .5)]; m.cyl(0, y + 1.35, -1.12, .2, .2, .04, '#ffe08a', 18, GLOW, 1.2, bev=0, rot=(P2, 0, 0)); m.box(0, y + .35, -1.12, .26, .6, .05, '#7a4a2a', bev=0)
    m = new('w30'); y = pad(m, 1.3, '#d9cdb0'); m.cyl(0, 1.0, 0, .3, .14, 1.8, WHITE, 14, bev=0); m.ground = True; m.cyl(0, 2.1, 0, .5, .9, .4, STEEL, 24); m.cyl(0, 2.36, 0, .95, .95, .12, WHITE, 28); m.columns([(x, z) for x, z, a in around(12, .78)], 2.42, .6, .05); m.ring(0, 3.08, 0, .8, .07, WHITE, n=36, m=6); m.dome(0, 3.08, 0, .8, GOLD, .9, n=26, tip='#ffe9a8'); m.ring(0, 2.36, 0, 1.4, .06, GOLD, n=52, m=6); m.ring(0, 2.36, 0, 1.47, .02, '#ffe9a8', GLOW, 1.8, n=52, m=4); [m.box(x * 1.17, 2.36, z * 1.17, .46, .05, .07, GOLD, bev=0, rot=(0, -a, 0)) for x, z, a in around(8, 1)]; [m.box(x * 1.6, 2.36, z * 1.6, .3, .02, .34, '#2f4f8f', bev=0, rot=(0, -a, 0)) for x, z, a in around(4, 1)]
    # Veil
    m = new('w31'); pad(m, 1.6, '#4a4458', 12); r = random.Random(4)
    for i in range(26): a = i * 2.4; d = .25 + i * .048; h = (1.7 - d) * r.uniform(.5, .95) + .3; s = r.uniform(.24, .4); m.box(math.cos(a) * d, .15 + h / 2, math.sin(a) * d, s, h, s, r.choice(['#5a5270', '#6b6284', '#4a4260']), WALL if h > .6 else NONE, bev=0, rot=(0, r.random(), 0)); m.gable(math.cos(a) * d, .15 + h, math.sin(a) * d, s, .14, s, '#3a3448', .02) if i % 2 else m.dome(math.cos(a) * d, .15 + h, math.sin(a) * d, s * .42, '#3a3448', .9, n=8)
    m.box(0, 1.5, 0, .34, 2.6, .34, '#6b6284', WALL, bev=0); m.hip(0, 2.8, 0, .34, .7, .34, '#3a3448'); m.ball(0, 3.65, 0, .16, .16, .16, '#c9a0ff', GLOW, 1.8, n=10); [m.box(x * 1.45, .4, z * 1.45, .12, .6, .3, '#4a4260', bev=.1, rot=(0, -a, 0)) for x, z, a in around(12, 1)]
    m = new('w32'); y = plinth(m, 2.6, 2, '#3a3448'); m.box(0, y + .8, 0, 2, 1.6, 1.3, '#4a4260', bev=.02); [m.box(x, y + .8, q * .68, .16, 1.6, .12, '#5a5270', bev=.05) for x in (-.95, -.57, -.19, .19, .57, .95) for q in (-1, 1)]; [m.box(x, y + .9, .66, .2, 1.0, .02, '#b890ff', GLOW, .9, bev=0) for x in (-.76, -.38, .38, .76)]; m.box(0, y + .4, .69, .3, .8, .04, '#1a1424', bev=0); m.box(0, y + 1.66, 0, 2.2, .14, 1.5, '#5a5270', bev=.1); [m.box(0, y + 1.8 + i * .2, 0, 1.5 - i * .26, .18, .95 - i * .15, ['#3a2f5a', '#5a2f3a', '#2f4a4a', '#5a4a2f'][i % 4], bev=.06, rot=(0, i * .13, 0)) or m.box(0, y + 1.8 + i * .2, 0, 1.46 - i * .26, .12, .99 - i * .15, '#e6dccb', bev=0, rot=(0, i * .13, 0)) for i in range(5)]; tube(m, [(0, y + 2.8, 0, .06, .06), (0, y + 2.95, 0, .09, .09), (0, y + 3.25, 0, .005, .005)], '#c9a0ff', GLOW, 2, n=8)
    m = new('w34'); y = pad(m, 1.3, '#4a4458', 12); [m.box(x * 1.05, .9, z * 1.05, .2, 1.6, .2, '#5a5270', bev=.06, top=(.6, .6), rot=(0, -a, 0)) for x, z, a in around(6, 1)]; stone(m, 0, 2.3, 0, 1.9, 1.9, 1.9, '#8a8496', 14, .1, 4); m.ring(0, 2.3, 0, 1.02, .08, '#3a3448', n=48, m=6); [m.box(math.cos(a) * 1.0, 2.3, math.sin(a) * 1.0, .1, .3, .14, '#c9a0ff', GLOW, 1.2, bev=0, rot=(0, -a, 0)) for a in [i * T / 10 for i in range(10)]]; m.box(0, 3.35, 0, .5, .4, .4, '#5a5270', bev=.03); m.gable(0, 3.55, 0, .4, .24, .5, '#3a3448', .04, ry=P2)
    # Circuit
    m = new('w35'); y = plinth(m, 2.4, 1.8, '#4b525e', 2); [m.box(q * 1.0, y + 1.1, 0, .18, 2.2, .9, '#56606d', bev=.06) for q in (-1, 1)]; m.box(0, y + 2.25, 0, 2.3, .16, 1.0, '#56606d', bev=.08); [gearw(m, x, yy + y, z, r, c, n) for x, yy, z, r, c, n in ((-.35, 1.1, .2, .62, '#b8863c', 18), (.52, .72, .2, .32, '#8d98a6', 12), (.42, 1.55, .2, .4, '#c9a04a', 14), (-.3, 1.2, -.25, .7, '#8a6a34', 18), (.55, 1.1, -.25, .4, '#b8863c', 12))]; [m.box(-.9 + i * .3, y + 2.4, 0, .2, .16, .7, CYAN if i % 2 else '#39414c', GLOW if i % 2 else NONE, 1.2, bev=.05) for i in range(7)]; m.cyl(0, y + 2.75, 0, .06, .02, .8, STEEL, 8, bev=0)
    m = new('w36'); y = plinth(m, 1.9, 1.9, '#8a8f98'); m.box(0, y + 1.0, 0, 1.0, 2, 1.0, '#a9a093', WALL, bev=.02); m.box(0, y + 2.6, 0, 1.24, 1.2, 1.24, '#c3b59c', bev=.03)
    for a in range(4): q = a * P2; x, z = math.sin(q), math.cos(q); R_ = (P2, 0, 0) if a % 2 == 0 else (0, 0, P2); m.cyl(x * .63, y + 2.6, z * .63, .48, .48, .04, '#fff1d0', 30, GLOW, .8, bev=0, rot=R_); m.ring(x * .65, y + 2.6, z * .65, .49, .045, GOLD, n=36, m=6, rot=R_); [m.box(x * .67 + z * math.cos(h * T / 12) * .4, y + 2.6 + math.sin(h * T / 12) * .4, z * .67 - x * math.cos(h * T / 12) * .4, .03, .08, .03, DARK, bev=0) for h in range(12)]; side(m, x * .67, y + 2.72, z * .67, q, .04, .32, .02, DARK); side(m, x * .67 + z * .1, y + 2.6, z * .67 - x * .1, q, .22, .04, .02, DARK); m.cyl((x + z) * .6, y + 3.4, (z - x) * .6, .12, .004, .5, '#4f6a7a', 8, bev=0)
    m.hip(0, y + 3.2, 0, 1.2, 1.2, 1.2, '#4f6a7a'); m.ball(0, y + 4.5, 0, .16, .16, .16, GOLD, n=10); [flag(m, x * .95, 0, z * .95, 1.3, .3) for x, z, a in around(8, 1.25, .39)]
    m = new('w37'); y = plinth(m, 2.8, 1.7, '#8d98a6', 2); m.box(0, y + .12, 0, 2.4, .24, 1.2, '#6e4c30', bev=.05); [m.cyl(-1.05 + i * .3, y + .95, z, .1, .1, 1.3, '#c9a04a', 14, bev=0) or [m.cyl(-1.05 + i * .3, y + .4 + k * .2, z, .125, .125, .1, '#e0c078' if (i + k) % 2 else '#b8863c', 14, bev=0) for k in range(6)] for i in range(8) for z in (-.35, 0, .35)]; m.box(0, y + 1.7, 0, 2.4, .12, 1.1, '#6e4c30', bev=.1); [m.box(a * 1.16, y + .95, b * .5, .08, 1.5, .08, '#6e4c30', bev=0) for a in (-1, 1) for b in (-1, 1)]; gearw(m, 1.36, y + .9, 0, .4, '#8d98a6', 14, (0, 0, P2)); m.box(0, y + 1.82, 0, 1.6, .1, .3, CYAN, GLOW, 1, bev=0)
    # Chrome
    m = new('w39'); y = plinth(m, 2.8, 2.1, '#dfe5ea', 2); m.box(0, y + .7, -.2, 2.2, 1.4, .8, WHITE, WALL, bev=.02); [m.box(q * .95, y + .5, .4, .5, 1, .8, WHITE, WALL, bev=.02) for q in (-1, 1)]; m.box(0, y + 1.45, -.2, 2.3, .1, .9, '#aeb6c2', bev=.1); m.cyl(0, y + 1.9, -.2, .4, .36, .9, WHITE, 22, WALL, bev=0); m.dome(0, y + 2.34, -.2, .4, '#9fc3cf', .8, n=20); [side(m, 0, y + 1.9, .24, 0, w, h, .05, '#e0483a', GLOW, 1.3) for w, h in ((.13, .44), (.44, .13))]; m.box(0, y + .3, .6, .8, .05, .6, '#aeb6c2', bev=0); [leafy(m, x, y + .2, .8, .3, .34, '#4a7a30', int(x * 9), 24, .3) for x in (-.5, .5)]; m.cyl(.8, y + 1.52, -.2, .28, .28, .04, '#5b6068', 20, bev=0); [m.box(.8 + o, y + 1.55, -.2, w, .01, d, WHITE, bev=0) for o, w, d in ((-.08, .04, .24), (.08, .04, .24), (0, .16, .04))]
    m = new('w40'); m.cyl(0, .08, 0, 1.7, 1.7, .16, '#aeb6c2', 36, bev=0, sq=(1, .82))
    for i in range(36): # seating ring with arches
        a = i / 36 * T; c, s = math.cos(a), math.sin(a)
        for k, (r, h) in enumerate(((1.5, 1.3), (1.28, .95), (1.06, .6))): m.box(c * r, .16 + h / 2, s * r * .82, .22, h, .28 * r / 1.5, '#dfe5ea' if (i + k) % 2 else '#c4ccd6', bev=0, rot=(0, -a, 0))
        for h in (.4, .85): m.box(c * 1.62, .16 + h, s * 1.62 * .82, .02, .24, .14, '#2a3440', bev=0, rot=(0, -a, 0))
        if i % 3 == 0: m.cyl(c * 1.52, 1.75, s * 1.52 * .82, .018, .012, .6, STEEL, 5, bev=0); m.box(c * 1.48, 2.0, s * 1.48 * .82, .06, .1, .16, '#e8f6ff', GLOW, 1.7, bev=0, rot=(0, -a, 0))
    m.cyl(0, .18, 0, .95, .95, .04, '#cdb98a', 30, bev=0, sq=(1, .8)); person(m, 0, .2, 0, .5, STEEL, arms=1)
    m = new('w41'); y = plinth(m, 2.4, 2.4, '#8d98a6', 2); m.box(0, y + .5, 0, 1.7, 1, 1.7, '#c4ccd6', WALL, bev=.02); m.box(0, y + 1.05, 0, 1.8, .1, 1.8, STEEL, bev=.1); tube(m, [(0, y + 1.1, 0, .3, .3), (0, y + 1.7, 0, .24, .24), (0, y + 2.1, 0, .2, .2)], HULL, n=14); m.ring(0, y + 1.6, 0, .28, .03, CYAN, GLOW, 1.4, n=24, m=5); m.box(0, y + 2.4, 0, .56, .6, .24, HULL, bev=.15) # an open metal hand
    for i, (x, l, a) in enumerate(((-.21, .5, .1), (-.07, .58, .03), (.07, .55, -.04), (.21, .46, -.12))): [m.box(x - math.sin(a) * (k * l * .36), y + 2.8 + k * l * .36, .02 + k * k * .03, .11, l * .32, .13, HULL, bev=.2, rot=(k * .16, 0, a)) or m.ball(x - math.sin(a) * (k * l * .36 - .1), y + 2.7 + k * l * .36, .02, .1, .1, .1, DK, n=7) for k in range(3)]
    [m.box(.36 + k * .1, y + 2.35 + k * .16, .06, .13, .22, .13, HULL, bev=.2, rot=(0, 0, -.7)) for k in range(3)]; m.ball(0, y + 2.4, .14, .22, .22, .06, CYAN, GLOW, 1.7, n=12)
    m = new('w42'); y = pad(m, 1.5, '#aeb6c2', 6, .14); m.cyl(0, y + 1.4, 0, .4, .36, 2.8, '#6d7682', 6, bev=0)
    for k in range(4):
        for x, z, a in around(6, .78, (k % 2) * .52): yy = y + .42 + k * .66; m.cyl(x, yy, z, .2, .2, .46, '#a6e4ee', 12, GLOW, .5, bev=0); [m.cyl(x, yy + q * .26, z, .23, .23, .08, STEEL, 12, bev=0) for q in (-1, 1)]; m.box(x * .72, yy, z * .72, .3, .08, .1, STEEL, bev=0, rot=(0, -a, 0)); tube(m, [(x, yy - .18, z, .05, .04), (x, yy + .02, z, .075, .05), (x, yy + .1, z, .03, .03), (x, yy + .16, z, .045, .045)], '#c98a68', n=6)
    m.cyl(0, y + 2.95, 0, .9, .8, .16, STEEL, 6); m.dome(0, y + 3.03, 0, .5, '#dfe5ea', .8, n=18); m.ball(0, y + 3.5, 0, .14, .14, .14, '#e0483a', GLOW, 1.6, n=8)
    # Tide
    WATER = '#3f9fc0'
    m = new('w44'); m.cyl(0, .03, 0, 1.6, 1.6, .06, WATER, 32, bev=0); [m.box(math.cos(a) * 1.4, .16, math.sin(a) * 1.4, .32, .3, .52, STONE, bev=.05, rot=(0, -a, 0)) for a in [i * .3 + .75 for i in range(17)]]; [m.cyl(x, .75, z, .2, .17, 1.2, STONE, 12, bev=0) or m.cyl(x, 1.5, z, .26, .005, .4, '#3f7f92', 12, bev=0) for x, z in ((math.cos(.68) * 1.4, math.sin(.68) * 1.4), (math.cos(5.65) * 1.4, math.sin(5.65) * 1.4))]; person(m, -1.1, .3, 0, 1.3, '#c9a86a', arms=1); m.box(-1.1, .2, 0, .6, .3, .6, STONE, bev=.08); [ship(m, x, .05, z, .22, .62) for x, z in ((.2, .1), (-.2, -.7), (.3, .8))]; [m.box(-.2 - i * .0, .16, z, .9, .05, .12, WOOD, bev=0) for i, z in enumerate((-.4, .42))]
    m = new('w45'); m.box(0, .1, 0, 3, .2, 2, '#b3a68b', bev=.05); m.box(0, .22, 0, 3, .06, .62, WATER, bev=0); [m.box(0, .3, q * .42, 3, .3, .2, STONE, bev=.05) for q in (-1, 1)]; [m.box(x, .42, q * .17, .06, .5, .32, '#5b6470', bev=.05, rot=(0, q * .35, 0)) for x in (-.95, .15, 1.2) for q in (-1, 1)]; [m.box(x, .75, q * .5, .26, .66, .26, '#e3d0ac', WALL, bev=0) or m.hip(x, 1.08, q * .5, .26, .2, .26, '#3f7f92') for x in (-.95, 1.2) for q in (-1, 1)]; m.box(-.4, .4, 0, .8, .2, .3, '#8a4a36', bev=.2); [m.box(-.62 + i * .16, .56, 0, .14, .13, .24, ['#b8483a', '#3f7a6a', '#d8a13f', '#4f6a92'][i], bev=0) for i in range(4)]; m.box(-.12, .6, 0, .1, .26, .24, WHITE, bev=.05); m.box(.6, 1.0, 0, .12, .08, 1.5, STEEL, bev=0); [m.box(.6, .6, q * .7, .12, .8, .1, STEEL, bev=0) for q in (-1, 1)]; [leafy(m, x, .36, z, .34, .32, '#4a7a30', i, 24, .3) for i, (x, z) in enumerate(((-1.3, .8), (-.5, .82), (.9, .85), (-1.2, -.8), (0, -.84), (1.3, -.78)))]
    m = new('w46'); m.cyl(0, .06, 0, 1.5, 1.4, .12, '#5f7f8c', 26); m.cyl(0, .13, 0, 1.3, 1.3, .03, WATER, 26, GLOW, .35, bev=0)
    for x, z, r, h in ((0, 0, .62, .9), (.85, .3, .36, .3), (-.8, .4, .4, .4), (.2, -.9, .38, .25), (-.55, -.65, .28, .2)): m.cyl(x, .15 + h / 2, z, r * .5, r * .42, h, STEEL, 14, bev=0); m.ball(x, .2 + h + r * .8, z, r * 2, r * 2, r * 2, '#9fe0ea', n=20); [m.ring(x, .2 + h + r * .8, z, r * 1.01, .016, WHITE, n=32, m=4, rot=R_) for R_ in ((0, 0, 0), (P2, 0, 0), (0, 0, P2))]; m.cyl(x, .2 + h + r * .12, z, r * .8, r * .7, .08, WHITE, 16, bev=0)
    [m.cyl(x * .5, .7, z * .5, .07, .07, .7, WHITE, 8, bev=0, rot=(z * 1.5, 0, -x * 1.5)) for x, z in ((.85, .3), (-.8, .4), (.2, -.9))]; [tube(m, [(math.cos(a) * 1.35, .12, math.sin(a) * 1.35, .05, .05), (math.cos(a + .1) * 1.4, .5, math.sin(a + .1) * 1.4, .035, .035), (math.cos(a) * 1.3, .85, math.sin(a) * 1.3, .01, .01)], '#e07a6a' if i % 2 else '#4aa08a', n=6) for i, a in enumerate([k * .62 for k in range(10)])]
    # Gale
    m = new('w48'); pad(m, 1.1, '#93a2b4'); [m.ball(x, y, z, w, w * .42, w * .85, '#f0f5fa', n=16) for x, y, z, w in ((0, 1.6, 0, 2.0), (.8, 1.5, .35, 1.3), (-.8, 1.55, -.2, 1.4), (.1, 1.45, .8, 1.1), (-.3, 1.4, -.8, 1.2))]; m.cyl(0, .8, 0, .05, .05, 1.4, STEEL, 6, bev=0)
    for i in range(4): s = 1.0 - i * .2; m.box(0, 2.1 + i * .42, 0, s * .8, .34, s * .8, '#d8c8b4', WALL, bev=0); m.box(0, 2.31 + i * .42, 0, s * 1.35, .1, s * 1.35, '#5f86a8', bev=0, top=(.62, .62)); [m.ball(a * s * .66, 2.33 + i * .42, b * s * .66, .08, .12, .08, GOLD, n=6) for a in (-1, 1) for b in (-1, 1)]
    m.cyl(0, 3.95, 0, .05, .005, .6, GOLD, 8, bev=0); [m.cyl(x, 2.0, z, .012, .012, .9, WOOD, 4, bev=0) or [m.box(x * (1 - k * .1), 2.42 - k * .03, z * (1 - k * .1), .09, .1, .01, ['#d8543c', '#e0b23a', '#4f8aa6', WHITE][k % 4], bev=0) for k in range(5)] for x, z, a in around(4, .95, .6)]
    m = new('w49'); m.cyl(0, .05, 0, 1.6, 1.55, .1, '#7f8a96', 28); m.box(0, .115, 0, 3, .03, .4, '#4b525e', bev=0); [m.box(-1.2 + i * .34, .135, 0, .16, .01, .04, WHITE, bev=0) for i in range(8)]; m.cyl(0, .7, -.85, .2, .16, 1.2, WHITE, 14, bev=0); m.cyl(0, 1.4, -.85, .3, .36, .22, '#2a4356', 14, bev=0); m.cyl(0, 1.54, -.85, .4, .3, .1, WHITE, 14, bev=0); tube(m, [(-1.2, 2.3, .1, .02, .02), (-.9, 2.3, .1, .26, .26), (-.2, 2.3, .1, .42, .42), (.5, 2.3, .1, .36, .36), (1.0, 2.3, .1, .16, .16), (1.25, 2.3, .1, .02, .02)], '#dfe9f2', n=18); m.ring(-.2, 2.3, .1, .425, .02, '#888', TINT, n=30, m=4, rot=(0, 0, P2)); m.box(-.1, 1.82, .1, .6, .16, .2, '#a8744a', bev=.2); [m.box(1.02, 2.3 + a * .24, .1 + b * .24, .3, .34 if a else .02, .34 if b else .02, '#888', TINT, bev=0) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]; [m.box(x, .3, .85, .5, .36, .5, '#c4ccd6', bev=0) or m.cyl(x, .48, .85, .25, .25, .5, '#8f98a4', 16, bev=0, rot=(P2, 0, 0)) for x in (-.8, 0, .8)]
    m = new('w51'); y = pad(m, 1.6, '#d9cdb0'); [m.cyl(x, y + .35, z, .035, .035, .7, WOOD, 6, bev=0) for x, z, a in around(10, 1.25)]; [m.cyl(x, y + .84, z, .34, .01, .34, [GOLD, '#c8543a', '#f0e2c4', '#3f7a6a'][i % 4], 10, bev=0) or m.box(x, y + .16, z, .34, .2, .24, WOOD, bev=.05, rot=(0, -a, 0)) for i, (x, z, a) in enumerate(around(10, 1.22))]; m.cyl(0, y + .6, 0, .62, .6, 1.2, '#efe0b8', 8, WALL, bev=0); m.cyl(0, y + 1.25, 0, .72, .72, .1, WHITE, 8, bev=0); m.dome(0, y + 1.3, 0, .62, GOLD, 1.1, n=24, tip='#ffe9a8'); [m.cyl(x, y + 1.0, z, .08, .07, 2, '#efe0b8', 10, bev=0) or m.dome(x, y + 2, z, .1, GOLD, 1.5, n=10) for x, z, a in around(4, .78, .785)]
    # Coin
    m = new('w52'); y = plinth(m, 1.9, 2.8, WHITE, 2); C_ = '#e8dcc0'; m.box(0, y + .8, .2, .9, 1.6, 2, C_, WALL, bev=0); m.gable(0, y + 1.6, .2, .9, .6, 2, '#4f6a5a', .06, wall=C_); [m.cyl(q * .42, y + 1.3, -.95, .26, .24, 2.6, C_, 16, WALL, bev=0) or [m.cyl(q * .42, y + 2.66 + i * .09, -.95, .3, .3, .07, GOLD, 18, bev=.1) for i in range(5)] for q in (-1, 1)]; m.cyl(0, y + 1.7, -.98, .3, .3, .06, GOLD, 26, rot=(P2, 0, 0)); m.ring(0, y + 1.7, -1.0, .24, .02, '#8a6a24', n=24, m=4, rot=(P2, 0, 0)); [m.box(q * .62, y + .5, z, .3, 1, .12, C_, bev=.05, top=(.4, 1)) for q in (-1, 1) for z in (-.4, .1, .6, 1.0)]; m.box(0, y + .4, -.82, .3, .8, .05, '#6a4a24', bev=0)
    m = new('w54'); y = plinth(m, 2.6, 2.6, '#8d98a6', 2); m.box(0, y + .8, 0, 2, 1.6, 2, '#6d7682', bev=.05); [m.box(a * 1.0, y + .8, b * 1.0, .2, 1.7, .2, STEEL, bev=.1) for a in (-1, 1) for b in (-1, 1)]; m.cyl(0, y + .85, 1.06, .68, .68, .2, STEEL, 32, rot=(P2, 0, 0)); m.ring(0, y + .85, 1.17, .56, .04, GOLD, n=36, m=6, rot=(P2, 0, 0)); [m.cyl(math.cos(a) * .56, y + .85 + math.sin(a) * .56, 1.18, .05, .05, .08, GOLD, 8, bev=0, rot=(P2, 0, 0)) for a in [i * .785 for i in range(8)]]; m.ring(0, y + .85, 1.28, .26, .03, GOLD, n=24, m=5, rot=(P2, 0, 0)); [m.box(0, y + .85, 1.26, .6, .05, .05, GOLD, bev=0, rot=(0, 0, a)) for a in (0, 1.047, 2.094)]; m.box(0, y + 1.7, 0, 1.6, .2, 1.6, STEEL, bev=.1); [m.box(m.r.uniform(-.5, .5), y + 1.86 + (i // 12) * .1, m.r.uniform(-.5, .5), .26, .1, .14, GOLD, bev=.15, rot=(0, m.r.random() * 3, 0)) for i in range(24)]
    # Hour
    m = new('w55'); y = pad(m, 1.6, '#b9ad9c', 36); m.cyl(0, y + .05, 0, 1.4, 1.4, .1, '#cdbfa8', 36, bev=0); [m.ring(0, y + .11, 0, r, .025, '#8a7a92', n=48, m=4) for r in (.5, .85, 1.2)]; [m.box(x, y + .115, z, .12, .03, .08, '#b9a2e8' if i % 2 else '#7a6a8a', bev=0, rot=(0, -a, 0)) for i, (x, z, a) in enumerate(around(20, 1.03) + around(12, .68))]; [m.box(x, y + .45, z, .2, .8, .28, STONE, bev=.12, rot=(0, -a, 0)) for x, z, a in around(12, 1.42)]; m.cyl(0, y + .75, 0, .3, .24, 1.3, STONE, 8, bev=0); m.cyl(0, y + 1.75, 0, .72, .72, .16, '#cdbfa8', 30, rot=(P2, 0, 0)); m.ball(0, y + 1.75, .06, .34, .4, .14, '#e0d2b8', n=12); [m.box(math.cos(a) * .54, y + 1.75 + math.sin(a) * .54, .09, .12, .06, .04, '#b9a2e8', GLOW, 1.2, bev=0, rot=(0, 0, a)) for a in [i * T / 16 for i in range(16)]]
    m = new('w57'); y = pad(m, 1.4, '#a8a0b8'); m.box(0, y + .02, 0, .06, .04, 2.7, '#d9c4ff', GLOW, 1.8, bev=0); m.box(0, y + .55, -.35, 1.3, 1.1, .8, '#d8bd97', WALL, bev=0); m.box(0, y + 1.12, -.35, 1.4, .08, .9, WHITE, bev=0); [m.cyl(q * .5, y + 1.3, -.35, .2, .18, .3, WHITE, 12, bev=0) or m.dome(q * .5, y + 1.45, -.35, .2, '#6a5a9a', 1.1, n=14) for q in (-1, 1)]; m.cyl(0, y + 1.75, -.35, .03, .02, 1.2, STEEL, 6, bev=0); m.ball(0, y + 2.2, -.35, .3, .3, .3, '#d8543c', n=14); m.ring(0, y + .9, .75, .62, .045, GOLD, n=44, m=6, rot=(P2, 0, 0)); m.ring(0, y + .9, .75, .56, .035, GOLD, n=44, m=6, rot=(0, 0, P2)); m.ring(0, y + .9, .75, .58, .03, GOLD, n=44, m=6, rot=(.4, 0, .2)); m.ball(0, y + .9, .75, .4, .4, .4, '#4f8ab0', n=16); m.cyl(0, y + .14, .75, .22, .06, .28, GOLD, 12, bev=0)
    m = new('w58'); y = pad(m, 1.5, '#8a8496', 24); m.cyl(0, y + .02, 0, 1.25, 1.25, .04, '#5f8a48', 24, bev=0); [m.box(x, y + 1.0, z, .1, 2, .1, '#6a5a9a', bev=0, rot=(z * -.0, 0, 0)) for x, z, a in around(6, 1.15)]; m.ring(0, y + 2, 0, 1.15, .06, '#6a5a9a', n=44, m=6); m.ring(0, y + 2, 0, 1.05, .02, '#d9c4ff', GLOW, 1.8, n=44, m=4); [m.ring(0, y + 2, 0, 1.15, .035, '#8a7ab8', n=48, m=5, rot=(P2, a, 0)) for a in (.0, 1.047, 2.094)]; m.cyl(0, y + .4, 0, .02, .02, .6, '#4c8a3a', 6, bev=0); m.ball(0, y + 1.15, 0, .7, .9, .7, '#cbb8f0', GLOW, .35, n=18); tube(m, [(0, y + .9, 0, .05, .05), (0, y + 1.1, 0, .13, .13), (0, y + 1.3, 0, .16, .16), (0, y + 1.42, 0, .02, .02)], '#ff9fc0', GLOW, 1.4, n=10); [leafy(m, x, y + .22, z, .36, .34, ['#4a7a30', '#a05a8a', '#6fa04a'][i % 3], i, 26, .3) for i, (x, z, a) in enumerate(around(7, .8, .3))]; [m.ball(x, y + .9 + (i % 3) * .35, z, .05, .05, .05, '#d9c4ff', GLOW, 1.8, n=5) for i, (x, z, a) in enumerate(around(9, .65))]
    return H

# ---------------- skylines ----------------
def cities(): # a town seen from high above: small pale houses strung along a few crooked streets, taller towards the middle, so the outline is never a circle
    C = {}
    for e in range(4):
        m = C[f'city{e}'] = M(70 + e); r = m.r; pts = []; way = ((0, 1.25), (2.9, 1.1), (1.25, .62), (4.4, .55), (5.5, .8)) # streets: heading and reach; the long ones lie along x, the shore
        for n in range((20, 30, 32, 28)[e] * 40):
            if len(pts) >= (20, 30, 32, 28)[e]: break
            a, l = r.choice(way); t = r.random() ** 1.25 * l; bend = a + .5 * math.sin(t * 2.6 + a); x, z = math.cos(bend) * t + r.gauss(0, .1), math.sin(bend) * t * .85 + r.gauss(0, .1)
            if all((x - p[0]) ** 2 + (z - p[1]) ** 2 > .034 for p in pts): pts.append((x, z, bend))
        for x, z, ry in pts:
            d = math.hypot(x, z); q = max(0, 1 - d / .75) ** 1.5; w = r.uniform(.14, .19); ry = -ry + r.choice((0, 0, 1.57)); lamp = r.random() < .4
            if e == 0: m.cyl(x, .05, z, w * .62, w * .6, .1, r.choice(('#dccba8', '#cbb48c')), 7, bev=0); m.cyl(x, .165, z, w * .85, 0, .14, r.choice(('#b79a62', '#a58952')), 7, bev=0)
            elif e == 1: h = r.uniform(.09, .15) + q * .12; m.box(x, h / 2, z, w, h, w * 1.5, r.choice(('#efe7d6', '#e2d8c4', '#d8cebc')), bev=0, rot=(0, ry, 0)); m.box(x, h + .035, z, w * 1.1, .07, w * 1.58, r.choice(('#b08672', '#a57c68', '#ad957f')), bev=0, top=(.1, .85), rot=(0, ry, 0))
            else:
                h = r.uniform(.12, .2) + q * r.uniform(.2, .5 if e == 2 else .8); c = r.choice(('#f1ece1', '#e4ded2', '#d9d6cf') if e == 2 else ('#f8f7f2', '#e6ebed', '#d3e0e5')); m.box(x, h / 2, z, w, h, w * r.uniform(1, 1.5), c, WALL if h > .3 else NONE, bev=0, top=(1, 1) if e == 2 or h < .25 else (.75, .75), rot=(0, ry, 0))
                if e == 2 and d > .45: m.box(x, h + .025, z, w * 1.06, .05, w * 1.3, r.choice(('#b59686', '#b3aa9c')), bev=0, top=(.15, .8), rot=(0, ry, 0))
            if lamp: m.box(x + w * .75, .02, z + w * .4, .035, .03, .035, '#ffc070', GLOW, .95, bev=0)
        if e == 0: m.box(0, .12, 0, .26, .2, .18, '#d6bf94', bev=0); m.box(0, .3, 0, .32, .18, .24, '#a58952', bev=0, top=(.5, .06))
        if e == 1:
            for a, l in way: m.cyl(math.cos(a) * l * 1.02, .13, math.sin(a) * l * .88, .05, .046, .26, '#d8cfbe', 8, bev=0); m.cyl(math.cos(a) * l * 1.02, .3, math.sin(a) * l * .88, .066, 0, .1, '#74818f', 8, bev=0)
            m.box(0, .2, 0, .16, .4, .34, '#f4ecdc', WALL, bev=0); m.box(0, .47, 0, .18, .14, .36, '#7b8794', bev=0, top=(.08, 1)); m.box(0, .36, .2, .13, .72, .13, '#f4ecdc', bev=0); m.cyl(0, .88, .2, .1, 0, .32, '#6b7a8a', 8, bev=0)
        if e == 2:
            for x, z, h in ((0, 0, 1.0), (.17, .1, .74), (-.16, .07, .62)): m.box(x, h * .36, z, .13, h * .72, .13, '#f4eee2', WALL, bev=0); m.box(x, h * .82, z, .085, h * .2, .085, '#ece4d6', bev=0); m.cyl(x, h, z, .03, 0, h * .2, '#cfd4d8', 6, bev=0)
            m.cyl(-.3, .1, -.16, .11, .11, .2, '#f0eadd', 12, bev=0); m.dome(-.3, .2, -.16, .105, '#93b0a4', 1, n=10)
        if e == 3:
            for x, z, h in ((0, 0, 1.5), (.17, .1, 1.05), (-.17, .09, .85), (.3, -.12, .7)): m.cyl(x, h * .42, z, .085, .04, h * .84, '#fdfcf7', 10, WALL, bev=0); m.cyl(x, h * .93, z, .04, 0, h * .24, '#d9cba6', 8, bev=0)
            m.dome(-.42, 0, -.2, .12, '#cfe2e8', .9, n=10)
    return C

# ---------------- shading and packing ----------------
def pack(m, few=False, rays=40): # few: cottage windows, not office blocks
    b = m.bm; b.normal_update(); hi = V((max(v.co.x for v in b.verts), max(v.co.y for v in b.verts), max(v.co.z for v in b.verts))); lo = V((min(v.co.x for v in b.verts), min(v.co.y for v in b.verts), min(v.co.z for v in b.verts))); size = (hi - lo).length
    long = [e for e in b.edges if e.calc_length() > size * .3 and len(e.link_faces) == 2]
    if len(b.faces) < 900 and long: bmesh.ops.subdivide_edges(b, edges=long, cuts=2, use_grid_fill=True)
    bmesh.ops.triangulate(b, faces=b.faces); b.normal_update(); b.verts.ensure_lookup_table(); tree = BVHTree.FromBMesh(b)
    reach = min(size * .35, 1.4); D = []; g = math.pi * (3 - math.sqrt(5))
    for i in range(rays): z = math.sqrt(1 - (i + .5) / rays); r = math.sqrt(1 - z * z); D.append(V((math.cos(g * i) * r, math.sin(g * i) * r, z)))
    layer = b.verts.layers.float_vector.get('n'); cache = {}; verts = {}; out = []; idx = []; top = max(abs(x) for x in (*hi, *lo)); K = 32000 / top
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
            n = V(v[layer]) if layer else V((0, 0, 0))
            for x in v.link_faces if n.length < .1 else ():
                if x.normal.dot(f.normal) > .72: n += x.normal * max(1e-6, x.calc_area())
            n = n.normalized() if n.length > 1e-9 else f.normal; a = 1 if fl == GLOW else .42 + .58 * max(0, ao(v, n)) ** 1.1; col = tuple(int(round(255 * math.sqrt(a * (1 if fl == TINT else x ** 2.2)))) for x in c)
            q = (*(int(round(x * K)) for x in v.co), *(int(round(x * 127)) for x in n), *col, fl | (min(63, int(g_ * (32 if few and fl == WALL else 16))) << 2)); i = verts.get(q)
            if i is None: i = verts[q] = len(out); out.append(q)
            idx.append(i)
    data = struct.pack('<IIf', len(out), len(idx), top / 32000) + b''.join(struct.pack('<3h', *q[:3]) for q in out) + b''.join(struct.pack('<3b', *q[3:6]) for q in out) + b''.join(struct.pack('<4B', *q[6:]) for q in out)
    return data + bytes(-len(data) % 2) + struct.pack(f'<{len(idx)}H', *idx) if len(out) < 65536 else sys.exit('too many vertices'), len(idx) // 3
FEW = {'h00', 'h01', 'h02', 'h03', 'h10', 'h11', 'h12', 'h13', 'shop0', 'shop1', 'fort0', 'fort1', 'fort2', 'temple2', 'field0', 'pier0', 'rig0', 'w3', 'w4', 'barracks0', 'dock0', 'crypt0', 'b1'}
GROUPS = {'ships': ships, 'houses': houses, 'trees': trees, 'works': works, 'halls2': halls2, 'people': people, 'props': props, 'marvels': marvels, 'cities': cities}
def make(group): return {k: pack(m, k in FEW) for k, m in GROUPS[group]().items()}

# ---------------- squeezing ----------------
# All models share one deflated block, one stream per kind of number (like sits with like), each written as the step from the vertex before. Three triangle corners
# are kept as the distance from the newest vertex, 0 for a new one. Positions keep 1/500 of the model's size, normals fold into two numbers, colours keep 32 levels.
def zig(v): return v * 2 if v >= 0 else -v * 2 - 1
def zag(v): return v >> 1 if not v & 1 else -(v + 1 >> 1)
def oct_(n): t = sum(map(abs, n)) or 1; x, y = n[0] / t, n[1] / t; x, y = (x, y) if n[2] >= 0 else ((1 - abs(y)) * (1 if x >= 0 else -1), (1 - abs(x)) * (1 if y >= 0 else -1)); return round((x + 1) * 31.5), round((y + 1) * 31.5)
def squeeze(R):
    out = [bytearray() for _ in range(9)]; head = [] # x y z low and high bytes, normal, colour, mark, corner low and high
    for k, raw in sorted(R.items()):
        n, m, scale = struct.unpack_from('<IIf', raw); p = struct.unpack_from(f'<{n * 3}h', raw, 12); q = struct.unpack_from(f'<{n * 3}b', raw, 12 + n * 6); c = raw[12 + n * 9:12 + n * 13]; at = 12 + n * 13; ix = struct.unpack_from(f'<{m}H', raw, at + at % 2)
        seen = {}; V_ = []; codes = []
        for t in range(0, m, 3):
            tri = [(*(round(x / 64) for x in p[i * 3:i * 3 + 3]), *oct_(q[i * 3:i * 3 + 3]), *(x >> 3 for x in c[i * 4:i * 4 + 3]), c[i * 4 + 3]) for i in ix[t:t + 3]]
            if len({v[:3] for v in tri}) < 3: continue
            for v in tri:
                if v not in seen: seen[v] = len(V_); V_.append(v); codes.append(0)
                else: codes.append(len(V_) - seen[v])
        last = [0] * 9
        for v in V_:
            for d in range(9):
                z = zig(v[d] - last[d]) if d < 8 else v[8]; last[d] = v[d]
                if d < 3: out[0].append(z & 255); out[1].append(z >> 8)
                elif d < 5: out[2].append(z)
                elif d < 8: out[3].append(z)
                else: out[4].append(z)
        for z in codes: out[5].append(z & 255); out[6].append(z >> 8)
        head.append([k, len(V_), len(codes), float(f'{scale * 64:.6g}')])
    z = zlib.compressobj(9, zlib.DEFLATED, -15, 9); body = z.compress(b''.join(out)) + z.flush(); return head, body
def unsqueeze(text):
    head, body = json.loads(text.split('{k: ', 1)[1].split(', d: ', 1)[0]), base64.b64decode(text.split("d: '", 1)[1].split("'", 1)[0]); d = zlib.decompress(body, -15); N = sum(h[1] for h in head); M_ = sum(h[2] for h in head); R = {}; a = b = 0
    at = [0, N * 3, N * 6, N * 8, N * 11, N * 12, N * 12 + M_]
    for k, n, m, scale in head:
        L = [0] * 9; P, Q, C, I = [], [], [], []
        for i in range(a, a + n):
            for j in range(3): L[j] += zag(d[at[0] + i * 3 + j] | d[at[1] + i * 3 + j] << 8)
            for j in range(2): L[3 + j] += zag(d[at[2] + i * 2 + j])
            for j in range(3): L[5 + j] += zag(d[at[3] + i * 3 + j])
            x, y = L[3] / 31.5 - 1, L[4] / 31.5 - 1; z = 1 - abs(x) - abs(y); x, y = (x, y) if z >= 0 else ((1 - abs(y)) * (1 if x >= 0 else -1), (1 - abs(x)) * (1 if y >= 0 else -1)); l = math.sqrt(x * x + y * y + z * z) or 1
            P += [v * 64 for v in L[:3]]; Q += [round(v / l * 127) for v in (x, y, z)]; C += [v * 8 + 4 for v in L[5:8]] + [d[at[4] + i]]
        top = 0
        for i in range(b, b + m): z = d[at[5] + i] | d[at[6] + i] << 8; I.append(top - z if z else top); top += not z
        raw = struct.pack('<IIf', n, m, scale / 64) + struct.pack(f'<{n * 3}h', *P) + struct.pack(f'<{n * 3}b', *Q) + bytes(C); R[k] = (raw + bytes(-len(raw) % 2) + struct.pack(f'<{m}H', *I), 0); a += n; b += m
    return R

if __name__ == '__main__':
    R = {}; only = sys.argv[1:] # names of groups to remake; the rest is kept from the last run
    if only: R = unsqueeze(open(HERE + '/../models.js').read())
    with Pool(2 if only else 4) as p:
        for r in p.imap_unordered(make, only or GROUPS): R.update(r); print({k: v[1] for k, v in r.items()} if only else '')
    head, body = squeeze({k: v[0] for k, v in R.items()}); print(len(R), 'models', sum(h[2] for h in head) // 3, 'triangles', len(body) // 1024, 'KB')
    with open(HERE + '/../models.js', 'w') as f: f.write("// Made by tools/models.py with Blender. Do not edit by hand. k: name, vertices, corners, scale. d: the deflated block (see squeeze there).\nconst MODELS = {k: " + json.dumps(head, separators=(',', ':')) + ", d: '" + base64.b64encode(body).decode() + "'};\n")
