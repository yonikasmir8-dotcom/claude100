"""Shared pieces for vehicles, suits and ships, on top of kit.py."""
import sys, types, os
# kit.mat() reuses the name of its `paint` argument for a shader socket; rename the socket so paint slots work. No effect once kit.py is fixed.
kit = types.ModuleType('kit'); kit.__file__ = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py'); sys.modules['kit'] = kit
exec(compile(open(kit.__file__).read().replace("    paint = mix(math_('MULTIPLY', big, .5)", "    coat = mix(math_('MULTIPLY', big, .5)").replace("; paint = mix(math_('MULTIPLY', fine, .16), paint,", "; coat = mix(math_('MULTIPLY', fine, .16), coat,").replace("c = mix(ramp(chip, .05, .5), paint, primer)", "c = mix(ramp(chip, .05, .5), coat, primer)"), 'kit.py', 'exec'), kit.__dict__)
from kit import *
PI = math.pi; SIDE = (0, PI / 2, 0); FWD = (PI / 2, 0, 0)

def panels(m, w=.6, h=.35, r=1., gap=.006, dark=.35, tint=.16):
    """Adds panel seams and slight panel-to-panel tint to a kit material, wrapped around the Y axis."""
    nt = m.node_tree; N, L = nt.nodes, nt.links; v = lambda t, **k: (lambda x: ([setattr(x, a, b) for a, b in k.items()], x)[1])(N.new('ShaderNode' + t))
    co = v('TexCoord'); s = v('SeparateXYZ'); L.new(co.outputs['Object'], s.inputs[0]); at = v('Math', operation='ARCTAN2'); L.new(s.outputs[2], at.inputs[0]); L.new(s.outputs[0], at.inputs[1]); mu = v('Math', operation='MULTIPLY'); L.new(at.outputs[0], mu.inputs[0]); mu.inputs[1].default_value = r
    c = v('CombineXYZ'); L.new(s.outputs[1], c.inputs[0]); L.new(mu.outputs[0], c.inputs[1]); b = v('TexBrick'); L.new(c.outputs[0], b.inputs['Vector']); b.inputs['Scale'].default_value = 1; b.inputs['Brick Width'].default_value = w; b.inputs['Row Height'].default_value = h; b.inputs['Mortar Size'].default_value = gap; b.inputs['Mortar Smooth'].default_value = .3
    b.inputs['Color1'].default_value = (1, 1, 1, 1); b.inputs['Color2'].default_value = (1 - tint,) * 3 + (1,); b.inputs['Mortar'].default_value = (dark,) * 3 + (1,)
    e = N['BAKE_C']; src = e.inputs[0].links[0].from_socket; x = v('Mix', data_type='RGBA', blend_type='MULTIPLY'); x.inputs[0].default_value = 1; L.new(src, x.inputs[6]); L.new(b.outputs[0], x.inputs[7]); L.new(x.outputs[2], e.inputs[0])
    bp = next(n for n in N if n.type == 'BUMP'); hs = bp.inputs['Height'].links[0].from_socket; sb = v('Math', operation='SUBTRACT'); k = v('Math', operation='MULTIPLY'); L.new(b.outputs[1], k.inputs[0]); k.inputs[1].default_value = 1.5; L.new(hs, sb.inputs[0]); L.new(k.outputs[0], sb.inputs[1]); L.new(sb.outputs[0], bp.inputs['Height']); return m

def scrap():
    M = dict(
        rust=mat('rust', '#5a3a28', worn=.7, rust=.85, dust=.55), black=mat('blackp', '#1b1a1a', worn=.75, rust=.55, dust=.5, paint=3), bone=mat('bone', '#cdbf9e', worn=.1, rust=.15, dust=.35, rough=.75, grime=.95), blood=mat('blood', '#6e150e', worn=.7, rust=.5, dust=.4, paint=1),
        sand=mat('sandp', '#9a7748', worn=.65, rust=.55, dust=.5, paint=2), steel=mat('steel', '#77746c', metal=.85, worn=.2, rust=.55, dust=.3, rough=.4), iron=mat('iron', '#3a3633', metal=.7, worn=.5, rust=.7, dust=.35, rough=.55), chrome=mat('chrome', '#b0aca4', metal=.95, worn=.1, rust=.35, dust=.15, rough=.2),
        rub=mat('rubber', '#121110', worn=0, rust=0, dust=.75, rough=.9, grime=.2, bump=.5), cloth=mat('cloth', '#5d4630', worn=.05, rust=0, dust=.6, rough=.95, bump=.6), dark=mat('dark', '#0d0d0e', worn=.2, rust=.1, dust=.3, rough=.6), glass=mat('glass', '#14181a', worn=0, rust=0, dust=.55, rough=.12, grime=.3, bump=.05),
        clean=mat('clean', '#e9ecea', worn=.08, rust=0, dust=.12, rough=.3, grime=.4), lamp=mat('lamp', '#ffe2a8', glow=6.), red=mat('tail', '#ff2410', glow=5.), ring=mat('ring', '#ffffff', glow=2.5))
    return type('M', (), M)

def hardware():
    M = dict(
        white=mat('white', '#dcdcd4', worn=.3, rust=.08, dust=.3, rough=.42, paint=1), grey=mat('grey', '#8d9492', worn=.35, rust=.1, dust=.3, paint=2), orange=mat('orange', '#d9591c', worn=.35, rust=.1, dust=.3, rough=.42, paint=3), dark=mat('dark', '#1c2022', worn=.3, rust=.05, dust=.25, rough=.55), steel=mat('steel', '#85847e', metal=.9, worn=.15, rust=.12, dust=.2, rough=.34),
        chrome=mat('chrome', '#c4c2bc', metal=.95, worn=.05, rust=.05, dust=.1, rough=.16), rub=mat('rubber', '#131415', worn=0, rust=0, dust=.35, rough=.85, grime=.3, bump=.4), cloth=mat('cloth', '#a9aba2', worn=.03, rust=0, dust=.3, rough=.95, bump=.6), copper=mat('copper', '#b0652f', metal=.9, worn=.1, rust=.05, dust=.1, rough=.28), glass=mat('glass', '#0b1a20', worn=0, rust=0, dust=.14, rough=.07, grime=.1, bump=.02),
        gold=mat('gold', '#c98a2c', metal=.95, worn=.05, rust=0, dust=.1, rough=.25, bump=.9), burnt=mat('burnt', '#3b3532', metal=.8, worn=.2, rust=.3, dust=.1, rough=.45), green=mat('pcb', '#0e4a3a', worn=.1, rust=0, dust=.15, rough=.4),
        lamp=mat('lamp', '#eaf6ff', glow=6.), cyan=mat('cyan', '#5fe8ff', glow=4.), amber=mat('amber', '#ff8a2a', glow=5.), red=mat('red', '#ff2a18', glow=5.), lime=mat('lime', '#5dff8a', glow=5.), jet=mat('jet', '#7fc8ff', glow=5.))
    return type('M', (), M)

def ell(y, w, h, z=0., p=2.5, x=0., n=32): # one superellipse section
    f = lambda v: math.copysign(abs(v) ** (2 / p), v); return [(x + w * f(math.cos(a)), y, z + h * f(math.sin(a))) for a in (i / n * math.tau for i in range(n))]

def loft(secs, m, res=1, **k):
    """Skin through sections (lists of equal length). res > 1 fits a curve along the length."""
    if res > 1: cols = [smoothpath([s[i] for s in secs], res) for i in range(len(secs[0]))]; secs = [[c[j] for c in cols] for j in range(len(cols[0]))]
    bm = bmesh.new(); R_ = [[bm.verts.new(p) for p in s] for s in secs]; n = len(secs[0])
    for a, b in zip(R_, R_[1:]): [bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])) for i in range(n)]
    bm.faces.new(R_[0][::-1]); bm.faces.new(R_[-1]); return add(bm, m, **k)

def ring(rad, r, loc, m, rot=(0, 0, 0), n=32, k=8, a0=0., a1=math.tau, **q):
    full = a1 - a0 >= math.tau - .01; M_ = Matrix.LocRotScale(Vector(loc), Euler(rot), None); P = [M_ @ Vector((math.cos(a) * rad, math.sin(a) * rad, 0)) for a in (a0 + (a1 - a0) * i / n for i in range(n + 1))]
    return tube(P, r, m, n=k, caps=not full, **q)

def spike(p, d, h, m, r=.035, **k): d = Vector(d).normalized(); return cyl(r, h, Vector(p) + d * h / 2, m, rot=d.to_track_quat('Z', 'Y').to_euler(), r2=.003, n=8, bevel=0, **k)

def rod(a, b, r, m, n=12, **k): a, b = Vector(a), Vector(b); return cyl(r, (b - a).length, (a + b) / 2, m, rot=(b - a).to_track_quat('Z', 'Y').to_euler(), n=n, bevel=k.pop('bevel', .002), **k)

def piston(a, b, r, outer, inner, **k): a, b = Vector(a), Vector(b); c = a.lerp(b, .58); rod(a, c, r, outer, **k); rod(c - (b - a) * .05, b, r * .6, inner, **k); [rod(q - Vector((r * 1.3, 0, 0)), q + Vector((r * 1.3, 0, 0)), r * .9, inner, **k) for q in (a, b)]

def spring(a, b, rad, r, m, turns=8):
    a, b = Vector(a), Vector(b); d = b - a; u = d.normalized(); p = u.orthogonal().normalized(); w = u.cross(p); N = turns * 9
    tube([a + d * i / N + (p * math.cos(i / 9 * math.tau) + w * math.sin(i / 9 * math.tau)) * rad for i in range(N + 1)], r, m, n=6)

def chain(a, b, sag, m, s=.05):
    a, b = Vector(a), Vector(b); n = max(4, int((b - a).length / (s * 1.35))); P = [a.lerp(b, i / n) - Vector((0, 0, sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]
    for i, (p, q) in enumerate(zip(P, P[1:])):
        d = (q - p).normalized(); u = d.orthogonal().normalized(); u = u if i % 2 else d.cross(u); c = (p + q) / 2; tube([c + d * s * .72 * math.cos(t) + u * s * .36 * math.sin(t) for t in (j / 8 * math.tau for j in range(9))], s * .13, m, n=5, caps=False)

def skull(p, s, M, tilt=0., horns=False):
    p = Vector(p); E = Euler((tilt, 0, 0)).to_matrix(); q = lambda x, y, z: p + E @ Vector((x * s, y * s, z * s))
    sphere(.5 * s, q(0, .12, .18), M.bone, scale=(.82, 1., .84), rot=(tilt, 0, 0), n=20); box((.5 * s, .4 * s, .34 * s), q(0, -.2, -.14), M.bone, rot=(tilt, 0, 0), bevel=.08 * s, seg=3, taper=(1.25, 1.1)); box((.4 * s, .34 * s, .14 * s), q(0, -.2, -.42), M.bone, rot=(tilt + .12, 0, 0), bevel=.05 * s)
    for x in (-1, 1): sphere(.135 * s, q(x * .18, -.345, .06), M.dark, scale=(1, .6, 1.05), rot=(tilt, 0, 0), n=12); sphere(.13 * s, q(x * .33, -.14, -.08), M.bone, scale=(.6, 1.2, .5), rot=(tilt, 0, 0), n=10)
    cyl(.07 * s, .1 * s, q(0, -.41, -.1), M.dark, rot=(PI / 2 + tilt, 0, 0), r2=.02 * s, n=3, bevel=0); [box((.055 * s, .05 * s, .1 * s), q(-.165 + i * .066, -.405, z), M.bone, rot=(tilt, 0, 0), bevel=.012 * s, seg=1) for i in range(6) for z in (-.29, -.36)]
    if horns: [tube([q(x * .36, .05, .35), q(x * .8, .0, .45), q(x * 1.15, -.1, .8), q(x * 1.1, -.25, 1.15)], lambda t: .1 * s * (1.05 - t), M.bone, n=10, res=5) for x in (-1, 1)]

def mark(p, s, M, rot=FWD): # the Firsts' guidance box: too clean for the machine it is bolted to
    p = Vector(p); E = Euler(rot).to_matrix(); box((s * 1.3, s * 1.3, s * .5), p, M.clean, rot=rot, bevel=s * .14, seg=4); cyl(s * .48, s * .03, p + E @ Vector((0, 0, s * .255)), M.dark, rot=rot, bevel=0, n=28)
    ring(s * .32, s * .035, p + E @ Vector((0, 0, s * .28)), M.ring, rot=rot, a0=PI / 2 + .42, a1=PI / 2 - .42 + math.tau, n=24, k=6); [tube([p + E @ Vector((x * s * .3, s * .6, -s * .1)), p + E @ Vector((x * s * .5, s * 1., -s * .3)), p + E @ Vector((x * s * .8, s * 1.1, -s * .8))], s * .05, M.dark, res=5, n=6) for x in (-1, 0, 1)]

def light(p, q, M, lamp, face=-1): # face -1 looks forward
    x, y, z = p; lathe([(0, .9 * q), (q * .6, .85 * q), (q * .95, .3 * q), (q, 0), (q, -.15 * q), (q * .9, -.15 * q)], p, M, rot=(face * PI / 2, 0, 0), n=20); cyl(q * .88, q * .08, (x, y + face * q * .08, z), lamp, rot=FWD, bevel=0, n=20)

def wheel(nm, p, q, w, M, hub, blocks=20, spikes=0, detail=1):
    """Chunky off-road wheel, axle along X."""
    x, y, z = p; s = 1 if x > 0 else -1; group(nm, p); h = w / 2; n = 36 if detail else 26
    lathe([(q * .58, -h * .8), (q * .7, -h), (q * .88, -h * .98), (q * .965, -h * .72), (q * .985, 0), (q * .965, h * .72), (q * .88, h * .98), (q * .7, h), (q * .58, h * .8), (q * .58, -h * .8)], p, M.rub, rot=SIDE, n=n)
    for i in range(blocks):
        for k in (-1, 1): a = (i + (k > 0) * .5) / blocks * math.tau; box((w * .5, q * 2.7 / blocks, q * .07), (x + k * w * .23, y + math.cos(a) * q * .985, z + math.sin(a) * q * .985), M.rub, rot=(a - PI / 2, 0, k * .28), bevel=.006 if detail else 0, seg=1, smooth=bool(detail))
    lathe([(q * .6, -h * .82), (q * .5, -h * .2), (q * .5, h * .3), (q * .6, h * .82)], p, M.steel, rot=SIDE, n=n); lathe([(0, .02), (q * .16, .02), (q * .2, 0), (q * .44, -.03), (q * .51, 0), (q * .51, -.02), (0, -.06)], (x + s * h * .35, y, z), hub, rot=(0, s * PI / 2, 0), n=n)
    bolts([(x + s * (h * .35 + .012), y + math.cos(i / 6 * math.tau) * q * .27, z + math.sin(i / 6 * math.tau) * q * .27) for i in range(6)], M.steel, r=q * .035, h=.03, rot=SIDE); cyl(q * .11, .07, (x + s * (h * .35 + .03), y, z), M.steel, rot=SIDE)
    for i in range(spikes): a = i / spikes * math.tau; spike((x + s * h * .32, y + math.cos(a) * q * .42, z + math.sin(a) * q * .42), (s, 0, 0), h * .62 + .16, M.steel, r=q * .06)
    if spikes: spike((x + s * h * .35, y, z), (s, 0, 0), h * .7 + .3, M.steel, r=q * .12)

def done(name): z = int(sys.argv[1]) if len(sys.argv) > 1 else 1024; finish(name, z, 6)
