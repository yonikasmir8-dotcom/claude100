"""The remains of something very large."""
from world_mats import *
import math
reset(71); B = bone(2.)
def vert(c, r, a=0, sp=1.): # one vertebra
    cyl(r, r * 1.05, c, B, rot=(math.pi / 2, 0, a), n=12, bevel=r * .18); tube([(c[0], c[1], c[2] + r * .8), (c[0], c[1] + r * .5, c[2] + r * 2.1 * sp), (c[0], c[1] + r * 1.1, c[2] + r * 2.9 * sp)], lambda t: r * (.34 - .2 * t), B, n=7, res=3); [tube([(c[0] + s * r * .7, c[1], c[2] + r * .2), (c[0] + s * r * 1.9, c[1] + r * .2, c[2] + r * .25)], lambda t: r * (.3 - .15 * t), B, n=6, res=1) for s in (-1, 1)]
spot('ribs', 9)
for i in range(9):
    y = -4.2 + i * 1.05; z = 1.0 + .5 * math.sin(i / 8 * math.pi); vert((0, y, z + 1.3), .26); k = .55 + .45 * math.sin((i + .8) / 9.6 * math.pi)
    for s in (-1, 1):
        if (i, s) in ((3, 1), (7, -1)): continue
        P = [(s * .25, y, z + 1.35), (s * 1.4 * k, y + .1, z + 1.75 * k + .55), (s * 2.5 * k, y + .2, z + .6), (s * 2.55 * k, y + .15, -.1), (s * 1.9 * k, y + .05, -.9)]; tube(P[:3] if (i, s) in ((1, -1), (5, 1)) else P, lambda t: .15 * (1 - .45 * abs(t * 2 - .9)) + .01, B, n=8, res=5)
drift(2.6, 4.2, .7, (.3, .4, -.1))
spot('spine', 6); [vert((.55 * math.sin(i * .42), -4.6 + i * .78, .15 + .34 * math.sin(i * .8 + 1)), .36 - i * .018, a=.25 * math.cos(i * .42), sp=.9) for i in range(13)]; drift(1.1, 2, .5, (.4, -1.8, -.1)); drift(.9, 1.4, .4, (-.1, 3.2, -.1))
spot('skull', 6)
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=36, v_segments=24, radius=1)
for v in bm.verts:
    x, y, z = v.co; f = max(0, -y); w = 1.05 - .5 * f ** .9; X_, Y_, Z_ = x * w, y * (2.0 if y < 0 else 1.0), z * ((.8 - .42 * f) if z > 0 else .5) + .1 * f
    for s in (-1, 1): # sockets and nostrils sink in
        for c, r, d in ((V(s * .72, -.55, .32), .36, .34), (V(s * .2, -1.72, .2), .16, .14), (V(s * .78, .25, .25), .3, .16)):
            e = (V(X_, Y_, Z_) - c).length / r
            if e < 1: k = (1 - e * e) ** .7 * d; X_ -= s * k; Z_ -= k * .15
    v.co = V(X_, Y_, Z_) * 1.35
kit.add(bm, B, (0, .3, .85), (.06, .05, .1)); [tube([(s * 1.0, -.2, 1.5), (s * 1.25, -.7, 1.75), (s * 1.15, -1.1, 1.6)], .11, B, n=8, res=4) for s in (-1, 1)]; [tube([(s * .85, .9, 1.55), (s * 1.9, 1.3, 2.3), (s * 2.3, .6, 3.0), (s * 2.0, -.3, 3.2)], lambda t: .26 * (1 - t) ** .8 + .015, B, n=10, res=6) for s in (-1, 1)]
[tube([(s * (.34 + .04 * i), -2.15 + i * .28, .55), (s * (.36 + .04 * i), -2.2 + i * .28, .1)], lambda t: .09 * (1 - t) + .01, B, n=6) for i in range(8) for s in (-1, 1)]; [tube([(s * .95, 1.0, .5), (s * .85, -.4, .0), (s * .35, -2.1, -.05)], .13, B, n=8, res=5) for s in (-1, 1)]; drift(2, 2, .6, (.6, 1, -.1)); drift(1.1, .8, .3, (-.5, -2, -.1))
done('bones')
