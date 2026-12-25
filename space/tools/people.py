# Sculpts, dresses, lights and renders every commander, and paints the event scenes, into art/people and art/scenes.
#   pip install bpy pillow scipy     (Python 3.13)
#   HEADS=<data folder> python tools/people.py [portrait or scene names]
# Heads start from the MakeHuman base mesh and targets (released CC0 by the MakeHuman team): <data folder> holds base.npz
# (v, f, m, t, uv, names from base.obj), targets.npz (from the makehuman wheel) and skins/. Only the renders ship.
import bpy, bmesh, math, os, random, sys, time
import numpy as np
from mathutils import Vector as V, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
HERE = os.path.dirname(os.path.abspath(__file__)); ART = HERE + '/../art/'; DATA = os.environ.get('HEADS', '.')
B = T = None

# ---------------- the head ----------------
def load():
    global B, T
    if B is None:
        z = np.load(DATA + '/base.npz'); B = {k: z[k] for k in z.files}; T = np.load(DATA + '/targets.npz')
def target(k): return T[f'targets/{k}.index'].astype(int), T[f'targets/{k}.vector'].astype(float) * .001
def morph(p):
    load(); v = B['v'].copy(); W = {}
    def add(k, w):
        if w: W[k] = W.get(k, 0) + w
    m = p.get('male', 1); old = p.get('old', .3); mu = p.get('muscle', .5); we = p.get('weight', .5); race = p.get('race', {'caucasian': 1})
    trio = lambda x, n: {f'min{n}': max(0, 1 - 2 * x), f'average{n}': 1 - abs(2 * x - 1), f'max{n}': max(0, 2 * x - 1)}
    for g, gw in (('male', m), ('female', 1 - m)):
        for a, aw in (('young', 1 - old), ('old', old)):
            for r, rw in race.items(): add(f'macrodetails/{r}-{g}-{a}', gw * aw * rw)
            for x, xw in trio(mu, 'muscle').items():
                for y, yw in trio(we, 'weight').items(): add(f'macrodetails/universal-{g}-{a}-{x}-{y}', gw * aw * xw * yw)
    for k, w in p.get('t', {}).items():
        for q in ([k.replace('*', 'l'), k.replace('*', 'r')] if '*' in k else [k]): add(q, w)
    r = max(race, key=race.get)
    for k, w in p.get('x', {}).items():
        for q in ([k.replace('*', 'left'), k.replace('*', 'right')] if '*' in k else [k]): add(f'expression/units/{r}/{q}', w)
    for k, w in W.items(): i, d = target(k); v[i] += d * w
    return v
def flip(v): return np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1) # y up to z up, facing -y

def mesh(name, v, f, mat=None, uv=None, smooth=True, sub=0):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(v).tolist(), [], np.asarray(f).tolist() if isinstance(f, np.ndarray) else f); me.update()
    if uv is not None: me.uv_layers.new(name='uv').data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if mat: me.materials.append(mat)
    if sub: q = o.modifiers.new('s', 'SUBSURF'); q.levels = q.render_levels = sub
    return o
