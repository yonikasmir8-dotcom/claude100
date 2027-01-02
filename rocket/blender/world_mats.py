"""Materials and building helpers for the wasteland props. Same bake node names as kit.mat, so kit.finish bakes them."""
import bpy, bmesh, math, json, os, struct, sys
def _kit(): # kit.mat() reuses its `paint` argument as a local name; rename the local in memory until kit.py is fixed
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py'); t = open(p).read()
    if '    paint = mix(' in t: t = t.replace("    paint = mix(math_('MULTIPLY', big", "    coat = mix(math_('MULTIPLY', big").replace("paint = mix(math_('MULTIPLY', fine, .16), paint,", "coat = mix(math_('MULTIPLY', fine, .16), coat,").replace("ramp(chip, .05, .5), paint, primer", "ramp(chip, .05, .5), coat, primer")
    m = type(sys)('kit'); m.__file__ = p; sys.modules['kit'] = m; exec(compile(t, p, 'exec'), m.__dict__)
_kit()
import kit
from kit import *
SAND = (.56, .31, .145, 1)

def pm(name, color, f=1., **k):
    """kit.mat (painted metal) for things f times bigger than a car: wear features grow with them."""
    if name in kit.MATS: return kit.MATS[name]
    m = kit.mat(name, color, scale=1 / f, **k)
    for n in m.node_tree.nodes:
        if n.type == 'BEVEL': n.inputs['Radius'].default_value = .018 * f
        elif n.type == 'AMBIENT_OCCLUSION': n.inputs['Distance'].default_value = .18 * f
        elif n.type == 'BUMP': n.inputs['Distance'].default_value = .008 * f
    return m

def raw(name, a, b, f=1., rough=.9, metal=0., crack=0., streak=.4, dust=.6, grime=.6, bump=.5, edge=None, glow=None, bevel=.03, patch=None):
    """Concrete, rock, bone, glass, sand. a and b: the two mixed colours; crack: dark split lines; edge: colour of broken edges;
    patch: (colour, amount) blotches; glow: (colour, strength) is for crystals only and is baked as colour."""
    if name in kit.MATS: return kit.MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; N.clear(); out = N.new('ShaderNodeOutputMaterial'); out.name = 'OUT'
    def n(t, **k):
        x = N.new('ShaderNode' + t)
        for q, v in k.items(): setattr(x, q, v)
        return x
    def M(op, p, q=None, clamp=True):
        x = n('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((p, q)):
            if v is None: continue
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: L.new(v, x.inputs[i])
        return x.outputs[0]
    def mix(t, p, q):
        x = n('Mix', data_type='RGBA')
        for i, v in ((0, t), (6, p), (7, q)):
            if isinstance(v, (int, float, tuple)): x.inputs[i].default_value = v
            else: L.new(v, x.inputs[i])
        return x.outputs[2]
    def ramp(v, p, q): x = n('MapRange', interpolation_type='SMOOTHSTEP'); L.new(v, x.inputs[0]); x.inputs[1].default_value = p; x.inputs[2].default_value = q; return x.outputs[0]
    co = n('TexCoord').outputs['Object']
    def nz(s, st=None):
        x = n('TexNoise'); x.inputs['Scale'].default_value = s / f; x.inputs['Detail'].default_value = 7; x.inputs['Roughness'].default_value = .62; src = co
        if st: q = n('Mapping'); q.inputs['Scale'].default_value = st; L.new(co, q.inputs[0]); src = q.outputs[0]
        L.new(src, x.inputs['Vector']); return x.outputs[0]
    fine, mid, big, run = nz(30), nz(6), nz(1.4), nz(4, (1, 1, .08)); geo = n('NewGeometry'); bev = n('Bevel', samples=6); bev.inputs['Radius'].default_value = bevel * f
    dot = n('VectorMath', operation='DOT_PRODUCT'); L.new(bev.outputs[0], dot.inputs[0]); L.new(geo.outputs['Normal'], dot.inputs[1]); ed = ramp(dot.outputs['Value'], .99, .86)
    ao = n('AmbientOcclusion', samples=8); ao.inputs['Distance'].default_value = .3 * f; hol = M('SUBTRACT', 1., ao.outputs['AO']); sep = n('SeparateXYZ'); L.new(geo.outputs['Normal'], sep.inputs[0])
    c = mix(ramp(M('ADD', M('MULTIPLY', big, .6), M('MULTIPLY', mid, .4)), .38, .62), hexc(a), hexc(b)); c = mix(M('MULTIPLY', ramp(fine, .45, .7), .3), c, tuple(v * .55 for v in hexc(a)[:3]) + (1,)); cm = 0.
    if patch: c = mix(M('MULTIPLY', ramp(M('ADD', M('MULTIPLY', mid, .6), M('MULTIPLY', big, .4)), .56, .6), patch[1]), c, hexc(patch[0]))
    if streak: c = mix(M('MULTIPLY', ramp(run, .5, .72), streak), c, tuple(v * .32 for v in hexc(a)[:3]) + (1,))
    if edge: c = mix(M('MULTIPLY', ed, ramp(mid, .35, .6)), c, hexc(edge))
    h = M('ADD', M('MULTIPLY', fine, .4), M('MULTIPLY', mid, .6))
    if crack:
        w = n('TexVoronoi', feature='DISTANCE_TO_EDGE'); w.inputs['Scale'].default_value = .9 / f; wb = n('VectorMath', operation='ADD'); L.new(co, wb.inputs[0]); nc = n('TexNoise'); nc.inputs['Scale'].default_value = 3 / f; sc = n('VectorMath', operation='SCALE'); sc.inputs['Scale'].default_value = .5 * f; L.new(co, nc.inputs[0]); L.new(nc.outputs['Color'], sc.inputs[0]); L.new(sc.outputs[0], wb.inputs[1]); L.new(wb.outputs[0], w.inputs['Vector'])
        cm = M('MULTIPLY', M('MULTIPLY', ramp(w.outputs['Distance'], .03, .0), ramp(big, .42, .55)), crack); c = mix(cm, c, (.012, .009, .007, 1)); h = M('SUBTRACT', h, cm)
    c = mix(M('MULTIPLY', ramp(hol, .15, .8), grime), c, (.02, .013, .009, 1)); dm = M('MULTIPLY', ramp(M('ADD', M('MULTIPLY', sep.outputs[2], .6), M('ADD', M('MULTIPLY', big, .55), M('MULTIPLY', hol, .3))), .5, 1.0), dust); c = mix(dm, c, SAND)
    ro = M('MAXIMUM', M('ADD', rough - .08, M('MULTIPLY', mid, .16)), M('MULTIPLY', dm, .95)); me = M('MULTIPLY', M('SUBTRACT', 1., dm), metal)
    bp = n('Bump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02 * f; L.new(h, bp.inputs['Height']); L.new(bev.outputs[0], bp.inputs['Normal'])
    bs = n('BsdfPrincipled'); bs.name = 'BSDF'; L.new(c, bs.inputs['Base Color']); L.new(ro, bs.inputs['Roughness']); L.new(me, bs.inputs['Metallic']); L.new(bp.outputs[0], bs.inputs['Normal']); L.new(bs.outputs[0], out.inputs[0])
    cs = n('VectorMath', operation='SCALE'); L.new(c, cs.inputs[0]); L.new(M('ADD', .4, M('MULTIPLY', ao.outputs['AO'], .6)), cs.inputs['Scale']); om = n('CombineXYZ'); L.new(ao.outputs['AO'], om.inputs[0]); L.new(ro, om.inputs[1]); L.new(me, om.inputs[2])
    ec = n('Emission'); ec.name = 'BAKE_C'; L.new(cs.outputs[0], ec.inputs[0]); eo = n('Emission'); eo.name = 'BAKE_O'; L.new(om.outputs[0], eo.inputs[0]); kit.MATS[name] = m; return m

def concrete(f=1., name='concrete'): return raw(name, '#8f8474', '#a89a86', f, crack=.8, streak=.55, edge='#c2b49d', bump=.6)
def sandm(f=1.): return raw('sand', '#c69260', '#d3a271', f, rough=.96, streak=0, dust=0, grime=.1, bump=.35)
def glass(f=1.): return raw('glass', '#0d1a1c', '#1a2a2a', f, rough=.14, streak=.3, dust=.55, grime=.2, bump=.05, bevel=.004)
def rope(): return raw('rope', '#8a6a42', '#a5834f', .25, rough=.95, streak=0, dust=.5, bump=.9)
def bone(f=1.): return raw('bone', '#c9b795', '#e0d2b4', f, rough=.72, crack=.6, streak=.3, dust=.5, edge='#efe6d0', bump=.5)
def rockm(f=1., name='rock', a='#6b3a22', b='#a05f38', **k): return raw(name, a, b, f, streak=.35, edge='#c08a5c', bump=.9, crack=.6, **k)
def rebarm(f=1.): return raw('rebar', '#4a2413', '#7a3c1c', .5 * f, rough=.9, metal=.15, streak=0, dust=.35, bump=.6)

# ---------- helpers ----------
def V(*a): return Vector(a)
def aim(a, b): d = V(*b) - V(*a); return tuple((V(*a) + V(*b)) / 2), tuple(d.to_track_quat('Z', 'Y').to_euler()), d.length
def beam(a, b, w, h, m, **k): c, r, l = aim(a, b); return box((w, h, l), c, m, rot=r, **{'bevel': min(w, h) * .12, 'seg': 1, **k})
def girder(a, b, s, m, t=None): # I section
    c, r, l = aim(a, b); t = t or s * .1; q = Euler(r).to_matrix()
    box((t, s, l), c, m, rot=r, bevel=0); [box((s * .8, t, l), tuple(V(*c) + q @ V(0, e * s / 2, 0)), m, rot=r, bevel=0) for e in (-1, 1)]
def pipe(a, b, r, m, n=8): return tube([a, b], r, m, n=n)
def truss(a, b, w, steps, m, w2=None, r=.05, brace=.6, n=5, sides=4):
    """Lattice mast from a to b, w wide at the foot and w2 at the head."""
    c, ro, l = aim(a, b); q = Euler(ro).to_matrix(); w2 = w if w2 is None else w2
    P = lambda t, k: V(*a) + q @ V(math.cos((k + .5) / sides * math.tau) * (w + (w2 - w) * t) * .707, math.sin((k + .5) / sides * math.tau) * (w + (w2 - w) * t) * .707, t * l)
    for k in range(sides): tube([P(0, k), P(1, k)], r, m, n=n)
    for i in range(steps):
        t0, t1 = i / steps, (i + 1) / steps
        for k in range(sides): tube([P(t0, k), P(t1, (k + 1) % sides)] if (i + k) % 2 else [P(t0, (k + 1) % sides), P(t1, k)], r * brace, m, n=4, caps=False); tube([P(t1, k), P(t1, (k + 1) % sides)], r * brace, m, n=4, caps=False)
def jag(a, b, n, d):
    """Broken edge from a to b in 2D, without the end point."""
    a, b = Vector(a), Vector(b); s = (b - a).orthogonal().normalized(); return [tuple(a)] + [tuple(a + (b - a) * ((i + R.uniform(-.3, .3)) / n) + s * R.uniform(-d, d)) for i in range(1, n)]
def slab(pts, t, loc, m, rot=(0, 0, 0), rough=0, **k): return plate(pts, t, loc, m, rot=rot, bevel=0, smooth=False, **k)
def rebars(pts, d, m, l=.8, r=.012):
    for p in pts: p = V(*p); q = V(*d) * l * R.uniform(.4, 1.1); j = V(R.uniform(-.3, .3), R.uniform(-.3, .3), R.uniform(-.5, .15)) * l; tube([p - V(*d) * .1, p + q * .5, p + q + j], r, m, n=4, res=2)
def drift(rx, ry, h, loc=(0, 0, 0), m=None, seed=None, n=18):
    """Wind-piled sand: soft mound that fades into the ground."""
    bm = bmesh.new(); s = R.random() * 90; rings = [[bm.verts.new((0, 0, 1))]]
    for i in range(1, 7): t = i / 6; rings.append([bm.verts.new((math.cos(a) * t, math.sin(a) * t, (1 - t * t) ** 1.6)) for a in (j / n * math.tau for j in range(n))])
    for v in bm.verts: k = .75 + .5 * noise.noise(V(v.co.x * 1.6 + s, v.co.y * 1.6, 0)); v.co = V(v.co.x * rx * (.85 + .3 * noise.noise(V(v.co.y * 2, s, v.co.x * 2))), v.co.y * ry, v.co.z * h * k - .04)
    for a, b in zip(rings, rings[1:]):
        for j in range(n): q = list(dict.fromkeys([a[j % len(a)], b[j], b[(j + 1) % n], a[(j + 1) % len(a)]])); bm.faces.new(q)
    return add(bm, m or sandm(), loc)
def stone(r, loc, m, scale=(1, 1, 1), k=.45, s=1.1, sub=3, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); o = R.random() * 90
    cuts = [(V(R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1)).normalized(), R.uniform(.62, .9)) for _ in range(11)] # flat breaks, as rock splits
    for v in bm.verts:
        for d, h in cuts: q = v.co.dot(d) - h; v.co -= d * q if q > 0 else V(0, 0, 0)
    for v in bm.verts: c = v.co.copy(); e = noise.noise(c * s + V(o, 0, 0)) + .5 * noise.noise(c * s * 2.3 + V(0, o, 0)) + .25 * noise.noise(c * s * 5 + V(0, 0, o)); v.co = V(*(c[i] * (1 + e * k) * r * scale[i] for i in range(3)))
    return add(bm, m, loc, rot)
def gem(r, h, loc, m, rot=(0, 0, 0), n=6): # crystal point
    bm = bmesh.new(); j = [R.uniform(.8, 1.15) for _ in range(n)]; q = [[bm.verts.new((math.cos(a) * r * s * j[i], math.sin(a) * r * s * j[i], z)) for i, a in ((i, i / n * math.tau) for i in range(n))] for s, z in ((.75, 0), (1, h * .45), (.9, h * .78))]; top = bm.verts.new((r * .15, r * .1, h))
    for a, b in zip(q, q[1:]): [bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])) for i in range(n)]
    [bm.faces.new((q[2][i], q[2][(i + 1) % n], top)) for i in range(n)]; bm.faces.new(q[0][::-1]); return add(bm, m, loc, rot, smooth=False)
def frag(n, r, loc, m, s=(.1, .4)): # rubble round a point
    for _ in range(n): a, d, q = R.random() * math.tau, r * math.sqrt(R.random()), R.uniform(*s); box((q * R.uniform(.6, 1.6), q, q * R.uniform(.3, .8)), (loc[0] + math.cos(a) * d, loc[1] + math.sin(a) * d, loc[2] + q * .15), m, rot=(R.uniform(-.5, .5), R.uniform(-.5, .5), R.random() * 6), bevel=q * .08, seg=1, smooth=False)

X = [0.]
def spot(name, width):
    """Starts the next prop in a row, so neighbours do not shade each other while baking. All coordinates stay local."""
    X[0] += width / 2 + 1; kit.group(name, (X[0], 0, 0)); kit.GROUPS[name]['dx'] = X[0]; X[0] += width / 2 + 1
_add = kit.add
def add(bm, m, loc=(0, 0, 0), *a, **k): # shift everything into the current prop's place in the row
    dx = kit.GROUPS[kit._group].get('dx', 0); bmesh_loc = (loc[0] + dx, loc[1], loc[2])
    if k.pop('mirror', False): # mirror about the prop, not the world
        o = _add(bm, m, bmesh_loc, *a, **k); q = o.copy(); q.data = o.data.copy(); q.matrix_world = Matrix.Translation((2 * dx, 0, 0)) @ Matrix.Scale(-1, 4, (1, 0, 0)) @ o.matrix_world; bpy.context.scene.collection.objects.link(q); kit.GROUPS[kit._group]['obs'].append(q); return o
    return _add(bm, m, bmesh_loc, *a, **k)
kit.add = add

def done(name, at=None, size=None):
    """Bake, then put each part back at its own origin (or at `at[group]`, in Blender axes)."""
    X[0] = 0.; size = size or (int(sys.argv[1]) if len(sys.argv) > 1 else 1024); kit.finish(name, size, samples=8); p = os.path.join(kit.OUT, name + '.glb'); d = open(p, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); tris = {}
    for q in j['nodes']:
        q.pop('translation', None); g = q['name'].replace('_glow', '')
        if at and g in at: x, y, z = at[g]; q['translation'] = [x, z, -y]
        for pr in j['meshes'][q['mesh']]['primitives']: tris[q['name']] = j['accessors'][pr['indices']]['count'] // 3
    b = json.dumps(j, separators=(',', ':')).encode(); b += b' ' * (-len(b) % 4); rest = d[20 + n:]; open(p, 'wb').write(struct.pack('<4sII', b'glTF', 2, 20 + len(b) + len(rest)) + struct.pack('<I4s', len(b), b'JSON') + b + rest); print('PARTS', name, tris, flush=True)
