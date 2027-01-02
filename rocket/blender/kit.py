"""Blender asset kit: build from code, wear it down, bake, export one .glb.
Run with Blender's Python module:  pip install bpy ; python buggy.py
Units are metres. Model facing -Y (glTF turns that into +Z forward), Z up."""
import bpy, bmesh, math, os, random, sys, time
from mathutils import Vector, Matrix, Euler, noise
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
R = random.Random(7)
GROUPS, MATS = {}, {}
_group = 'body'

def reset(seed=7):
    bpy.ops.wm.read_factory_settings(use_empty=True); GROUPS.clear(); MATS.clear(); R.seed(seed)

def group(name, origin=(0, 0, 0)):
    """Everything made after this belongs to one moving part, turning about `origin`."""
    global _group; _group = name; GROUPS.setdefault(name, dict(origin=Vector(origin), obs=[]))

# ---------- materials ----------
def mat(name, color, wear='#8d8a84', rough=.5, metal=0., worn=.5, rust=.3, dust=.5, grime=.6, bump=.25, scale=1., under=None, glow=0., paint=0):
    """Paint over metal. worn: chipped edges, rust: streaks and patches, dust: settles on top, grime: collects in hollows.
    paint: 1 main colour, 2 second colour, 3 accent. The game can respray those; chips, rust and dust stay (baked into the red channel of the ORM map)."""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; N.clear()
    out = N.new('ShaderNodeOutputMaterial')
    if glow:
        e = N.new('ShaderNodeBsdfPrincipled'); e.inputs['Base Color'].default_value = (0, 0, 0, 1); e.inputs['Emission Color'].default_value = hexc(color); e.inputs['Emission Strength'].default_value = glow
        L.new(e.outputs[0], out.inputs[0]); MATS[name] = m; m['glow'] = glow; return m
    def n(t, **k):
        x = N.new('ShaderNode' + t)
        for a, v in k.items():
            if a in x.inputs: x.inputs[a].default_value = v
            else: setattr(x, a, v)
        return x
    def math_(op, a, b=None, clamp=True):
        x = n('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: L.new(v, x.inputs[i])
        return x.outputs[0]
    def mix(f, a, b):
        x = n('Mix', data_type='RGBA')
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            elif isinstance(v, tuple): x.inputs[i].default_value = v
            else: L.new(v, x.inputs[i])
        return x.outputs[2]
    def ramp(v, a, b):
        x = n('MapRange', interpolation_type='SMOOTHSTEP'); L.new(v, x.inputs[0]); x.inputs[1].default_value = a; x.inputs[2].default_value = b; return x.outputs[0]
    co = n('TexCoord').outputs['Object']
    def nz(s, d=6, r=.6, stretch=None):
        x = n('TexNoise'); x.inputs['Scale'].default_value = s * scale; x.inputs['Detail'].default_value = d; x.inputs['Roughness'].default_value = r; src = co
        if stretch: q = n('Mapping'); q.inputs['Scale'].default_value = stretch; L.new(co, q.inputs[0]); src = q.outputs[0]
        L.new(src, x.inputs['Vector']); return x.outputs[0]
    fine, mid, big, streak = nz(38), nz(9), nz(2.2), nz(7, stretch=(1, 1, .12))
    geo = n('NewGeometry'); bev = n('Bevel', samples=6); bev.inputs['Radius'].default_value = .018
    dot = n('VectorMath', operation='DOT_PRODUCT'); L.new(bev.outputs[0], dot.inputs[0]); L.new(geo.outputs['Normal'], dot.inputs[1])
    edge = ramp(dot.outputs['Value'], .995, .9)
    ao = n('AmbientOcclusion', samples=8); ao.inputs['Distance'].default_value = .18; hollow = math_('SUBTRACT', 1., ao.outputs['AO'])
    sep = n('SeparateXYZ'); L.new(geo.outputs['Normal'], sep.inputs[0]); up = sep.outputs[2]
    chip = math_('MULTIPLY', ramp(math_('ADD', math_('MULTIPLY', edge, .55), math_('MULTIPLY', mid, .75)), .74 - .36 * worn, .78 - .36 * worn), min(1, worn * 2))
    scr = math_('MULTIPLY', ramp(fine, .64, .69), worn * .9); bare = math_('MAXIMUM', chip, scr)
    rmask = math_('MULTIPLY', ramp(math_('ADD', math_('ADD', math_('MULTIPLY', big, .5), math_('MULTIPLY', streak, .45)), math_('ADD', math_('MULTIPLY', hollow, .35), math_('MULTIPLY', bare, .16))), .67 - .34 * rust, .78 - .34 * rust), min(1, rust * 3))
    paint = mix(math_('MULTIPLY', big, .5), hexc(color), tuple(c * .62 for c in hexc(color)[:3]) + (1,)); paint = mix(math_('MULTIPLY', fine, .16), paint, (.9, .85, .75, 1))
    metalc = mix(fine, hexc(wear), tuple(c * .5 for c in hexc(wear)[:3]) + (1,)); primer = hexc(under or '#4a2a20')
    c = mix(ramp(chip, .05, .5), paint, primer); c = mix(ramp(bare, .55, .9), c, metalc)
    rc = mix(mid, hexc('#3a160a'), hexc('#9a4718')); rc = mix(ramp(fine, .5, .72), rc, hexc('#c0692a')); c = mix(rmask, c, rc)
    c = mix(math_('MULTIPLY', ramp(hollow, .15, .75), grime), c, hexc('#120c08'))
    dm = math_('MULTIPLY', ramp(math_('ADD', math_('MULTIPLY', up, .6), math_('ADD', math_('MULTIPLY', big, .55), math_('MULTIPLY', hollow, .3))), .5, 1.05), dust); c = mix(dm, c, hexc('#b98a5c'))
    ro = math_('ADD', rough - .1, math_('MULTIPLY', mid, .2)); ro = mixf(nt, rmask, ro, .88); ro = mixf(nt, dm, ro, .95)
    me = math_('MAXIMUM', math_('MULTIPLY', ramp(bare, .55, .9), .9), metal); me = math_('MULTIPLY', me, math_('SUBTRACT', 1., math_('MAXIMUM', rmask, dm)))
    h = math_('ADD', math_('MULTIPLY', fine, .35), math_('SUBTRACT', math_('MULTIPLY', rmask, .5), math_('MULTIPLY', chip, .6), False), False)
    bp = n('Bump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .008; L.new(h, bp.inputs['Height']); L.new(bev.outputs[0], bp.inputs['Normal'])
    b = n('BsdfPrincipled'); L.new(c, b.inputs['Base Color']); L.new(ro, b.inputs['Roughness']); L.new(me, b.inputs['Metallic']); L.new(bp.outputs[0], b.inputs['Normal']); L.new(b.outputs[0], out.inputs[0])
    shade = math_('ADD', .35, math_('MULTIPLY', ao.outputs['AO'], .65)); cs = n('VectorMath', operation='SCALE'); L.new(c, cs.inputs[0]); L.new(shade, cs.inputs['Scale'])
    m['paint'] = paint; m['hex'] = color if isinstance(color, str) else ''
    keep = math_('SUBTRACT', 1., math_('MAXIMUM', math_('MAXIMUM', ramp(chip, .05, .5), rmask), math_('MULTIPLY', dm, .85)))
    # 0 is bare; each paint slot owns a third of the range: slot 1 = .05 to .33, slot 2 = .38 to .66, slot 3 = .71 to 1
    cover = math_('ADD', .05 + (paint - 1) * .33, math_('MULTIPLY', keep, .28)) if paint else None
    orm = n('CombineXYZ')
    if paint: L.new(cover, orm.inputs[0])
    else: orm.inputs[0].default_value = 0.
    L.new(ro, orm.inputs[1]); L.new(me, orm.inputs[2])
    ec = n('Emission', name='BAKE_C'); L.new(cs.outputs[0], ec.inputs[0]); eo = n('Emission', name='BAKE_O'); L.new(orm.outputs[0], eo.inputs[0]); b.name = 'BSDF'; out.name = 'OUT'
    MATS[name] = m; return m

def mixf(nt, f, a, b):
    x = nt.nodes.new('ShaderNodeMix')
    for i, v in ((0, f), (2, a), (3, b)):
        if isinstance(v, (int, float)): x.inputs[i].default_value = v
        else: nt.links.new(v, x.inputs[i])
    return x.outputs[0]

def hexc(h):
    if isinstance(h, tuple): return h
    f = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5)) + (1.,)

# ---------- shapes ----------
def add(bm, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0., seg=2, smooth=True, name='o', mirror=False):
    me = bpy.data.meshes.new(name); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    for p in me.polygons: p.use_smooth = smooth
    o.matrix_world = Matrix.LocRotScale(Vector(loc), Euler(rot), None)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = .6; b.harden_normals = False
    GROUPS[_group]['obs'].append(o)
    if mirror:
        q = o.copy(); q.data = me.copy(); q.matrix_world = Matrix.Scale(-1, 4, (1, 0, 0)) @ o.matrix_world; bpy.context.scene.collection.objects.link(q); GROUPS[_group]['obs'].append(q)
    return o

def box(size, loc, m, rot=(0, 0, 0), bevel=.01, taper=None, **k):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        t = taper if taper and v.co.z > 0 else (1, 1); v.co = Vector((v.co.x * size[0] * t[0], v.co.y * size[1] * t[1], v.co.z * size[2]))
    return add(bm, m, loc, rot, bevel, **k)

def cyl(r, h, loc, m, rot=(0, 0, 0), r2=None, n=24, bevel=.004, **k):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h); return add(bm, m, loc, rot, bevel, **k)

def sphere(r, loc, m, scale=(1, 1, 1), rot=(0, 0, 0), n=20, **k):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=n // 2, radius=r)
    for v in bm.verts: v.co = Vector(a * b for a, b in zip(v.co, scale))
    return add(bm, m, loc, rot, **k)

def lathe(profile, loc, m, rot=(0, 0, 0), n=32, bevel=0., **k):
    """profile: [(radius, height)...] spun about Z."""
    bm = bmesh.new(); rings = []
    for r, z in profile: rings.append([bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)) for a in (i / n * math.tau for i in range(n))] if r > 1e-5 else [bm.verts.new((0, 0, z))])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n; q = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]; q = list(dict.fromkeys(q))
            if len(q) > 2: bm.faces.new(q)
    return add(bm, m, loc, rot, bevel, **k)

def smoothpath(pts, res=6):
    pts = [Vector(p) for p in pts]; out = []
    if len(pts) < 3 or res < 2: return pts
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        for s in range(res): t = s / res; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [pts[-1]]

def tube(pts, r, m, n=10, res=1, caps=True, **k):
    """Pipe through points. res 1 keeps sharp corners (mitred), more makes a smooth curve. r may be a function of 0..1."""
    P = smoothpath(pts, res); bm = bmesh.new(); rings = []; side = None
    for i, p in enumerate(P):
        d = ((P[min(i + 1, len(P) - 1)] - p).normalized() + (p - P[max(0, i - 1)]).normalized()).normalized()
        if side is None: side = d.orthogonal().normalized()
        side = (side - d * side.dot(d)).normalized(); up = d.cross(side); q = r(i / (len(P) - 1)) if callable(r) else r
        rings.append([bm.verts.new(p + (side * math.cos(a) + up * math.sin(a)) * q) for a in (j / n * math.tau for j in range(n))])
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if caps: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    return add(bm, m, **k)

def plate(outline, t, loc, m, rot=(0, 0, 0), bevel=.004, dent=0., cuts=6, **k):
    """Flat sheet from a 2D outline in its own XY plane, thickness t, optionally beaten out of true."""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, 0)) for x, y in outline])
    if dent:
        bmesh.ops.triangulate(bm, faces=[f]); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
        s = R.random() * 50
        for v in bm.verts: v.co.z += (noise.noise(Vector((v.co.x * 3 + s, v.co.y * 3, 0))) + .5 * noise.noise(Vector((v.co.x * 9 + s, v.co.y * 9, 3)))) * dent
    g = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:]); [setattr(v, 'co', v.co + Vector((0, 0, t))) for v in g['geom'] if isinstance(v, bmesh.types.BMVert)]
    return add(bm, m, loc, rot, 0 if dent else bevel, **k)

def bolts(points, m, r=.012, h=.008, rot=(0, 0, 0), mirror=False):
    for p in points: cyl(r, h, p, m, rot, n=6, bevel=.0015, mirror=mirror)

def dirt_rough(o, k, s=3.): # knock a mesh about
    for v in o.data.vertices: v.co += v.normal * noise.noise(v.co * s) * k

# ---------- bake and export ----------
def finish(name, size=2048, samples=12, preview=None):
    t0 = time.time(); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = False
    dg = bpy.context.evaluated_depsgraph_get(); baked, glow = [], []
    for g, d in GROUPS.items():
        if not d['obs']: continue
        for kind in ('solid', 'glow'):
            obs = [o for o in d['obs'] if bool(o.data.materials[0].get('glow')) == (kind == 'glow')]
            if not obs: continue
            bm = bmesh.new(); mats = []
            for o in obs:
                e = o.evaluated_get(dg).to_mesh(); tmp = bpy.data.meshes.new('t'); tmp = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); tmp.transform(Matrix.Translation(-d['origin']) @ o.matrix_world)
                if o.matrix_world.determinant() < 0: tmp.flip_normals()
                m = o.data.materials[0]; 
                if m not in mats: mats.append(m)
                k = mats.index(m); [setattr(p, 'material_index', k) for p in tmp.polygons]; bm.from_mesh(tmp)
            me = bpy.data.meshes.new(g); bm.to_mesh(me); bm.free(); [me.materials.append(m) for m in mats]; q = bpy.data.objects.new(g if kind == 'solid' else g + '_glow', me); q.location = d['origin']; sc.collection.objects.link(q); (baked if kind == 'solid' else glow).append(q)
    for d in GROUPS.values():
        for o in d['obs']: bpy.data.objects.remove(o)
    tris = sum(len(p.vertices) - 2 for q in baked + glow for p in q.data.polygons)
    bpy.ops.object.select_all(action='DESELECT'); [q.select_set(True) for q in baked]; bpy.context.view_layer.objects.active = baked[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0015, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0015, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
    used = {m for q in baked for m in q.data.materials}; im = {}
    def bake(key, kind, data):
        i = im[key] = bpy.data.images.new(f'{name}_{key}', size, size, float_buffer=False); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
        for m in used:
            nt = m.node_tree; t = nt.nodes.get('TGT') or nt.nodes.new('ShaderNodeTexImage'); t.name = 'TGT'; t.image = i; nt.nodes.active = t
            src = {'c': 'BAKE_C', 'o': 'BAKE_O', 'n': 'BSDF'}[key]; nt.links.new(nt.nodes[src].outputs[0], nt.nodes['OUT'].inputs[0])
        bpy.ops.object.bake(type=kind, margin=6, use_clear=True)
    # parts bake one by one so hidden neighbours (a wheel inside an arch) still shade each other
    for key, kind, data in (('c', 'EMIT', 0), ('o', 'EMIT', 1), ('n', 'NORMAL', 1)): bake(key, kind, data)
    f = bpy.data.materials.new(name); f.use_nodes = True
    for m in used:
        if m.get('paint'): f[f"paint{m['paint']}"] = m['hex']
    f.use_nodes = True; nt = f.node_tree; b = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); T = {}
    for k in im: im[k].pack(); T[k] = nt.nodes.new('ShaderNodeTexImage'); T[k].image = im[k]
    nt.links.new(T['c'].outputs[0], b.inputs['Base Color']); s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(T['o'].outputs[0], s.inputs[0]); nt.links.new(s.outputs[1], b.inputs['Roughness']); nt.links.new(s.outputs[2], b.inputs['Metallic'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(T['n'].outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    for q in baked: q.data.materials.clear(); q.data.materials.append(f); [setattr(p, 'material_index', 0) for p in q.data.polygons]
    bpy.ops.object.select_all(action='SELECT'); os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_yup=True, export_apply=True, export_tangents=False, export_extras=True, use_selection=True)
    print(f'ASSET {name}: {tris} tris, {os.path.getsize(path) / 1e6:.2f} MB, {time.time() - t0:.0f}s', flush=True)
