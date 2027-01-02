"""Resource deposits worth cutting."""
from world_mats import *
import math
reset(5); rk = rockm(.8); iron = raw('iron', '#4a1d12', '#7c2f18', .5, rough=.55, metal=.45, streak=.1, dust=.25, edge='#b9a79a', bump=.9, patch=('#8d8a88', .8)); cop = raw('cop', '#1f7a6a', '#3aa68c', .5, rough=.5, metal=.25, streak=.1, dust=.2, edge='#d98a4f', bump=.9, patch=('#c86f3a', .9)); cry = raw('cry', '#9a4fd8', '#d79bff', .4, rough=.1, streak=.0, dust=.1, grime=.2, bump=.08, bevel=.01); ice = raw('ice', '#9ecbd8', '#dff3f7', .6, rough=.12, streak=.1, dust=.12, grime=.15, crack=.35, bump=.15); st = pm('st', '#77746c', metal=.8, worn=.3, rust=.6, dust=.4); org = pm('org', '#b04a1a', worn=.7, rust=.5, dust=.4)
def base(m, n=7, r=1.0):
    stone(r, (0, 0, .12), m, (1.1, .95, .55), sub=3); [stone(R.uniform(.25, .5), (math.cos(a) * r * 1.1, math.sin(a) * r, .1), m, (1, 1, .8), sub=2) for a in (i / n * math.tau + R.random() for i in range(n))]; drift(1.7, 1.5, .2)
spot('iron', 4); base(rk); [stone(R.uniform(.22, .42), (R.uniform(-.75, .75), R.uniform(-.6, .6), R.uniform(.35, .7)), iron, k=.6, s=1.8, sub=3) for _ in range(9)]
spot('copper', 4); base(rk); [stone(R.uniform(.12, .3), (math.cos(a) * d, math.sin(a) * d, .72 - d * .45), cop, (1, 1, 1.1), k=.4, s=2.2, sub=2) for a, d in ((R.random() * 6.28, R.uniform(.1, .85)) for _ in range(18))]
spot('crystal', 4); base(rk, 5, .8)
for i in range(13): a, t = R.random() * 6.28, R.uniform(0, .85); gem(R.uniform(.07, .17), R.uniform(.6, 1.7) * (1.15 - t * .6), (math.cos(a) * t * .6, math.sin(a) * t * .5, .2), cry, rot=(-math.sin(a) * t, math.cos(a) * t, R.random()))
g = mat('cryg', '#c77bff', glow=3.); [gem(.03, .35, (R.uniform(-.5, .5), R.uniform(-.4, .4), .4), g, rot=(R.uniform(-.6, .6), R.uniform(-.6, .6), 0)) for _ in range(6)]
spot('ice', 4); base(rk, 4, .9); [stone(R.uniform(.3, .55), (R.uniform(-.6, .6), R.uniform(-.5, .5), R.uniform(.3, .6)), ice, k=.25, s=.8, sub=2).data.polygons.foreach_set('use_smooth', [False] * 320) for _ in range(6)]; [gem(R.uniform(.12, .22), R.uniform(.6, 1.1), (R.uniform(-.5, .5), R.uniform(-.4, .4), .3), ice, rot=(R.uniform(-.5, .5), R.uniform(-.5, .5), 0), n=5) for _ in range(6)]
spot('scrap', 4); drift(1.7, 1.4, .5)
for i in range(7): w, h = R.uniform(.4, .9), R.uniform(.3, .7); plate([(-w / 2, -h / 2), (w / 2, -h / 2 * R.uniform(.6, 1.2)), (w / 2 * .8, h / 2), (-w / 2, h / 2 * .8)], .008, (R.uniform(-.8, .8), R.uniform(-.6, .6), R.uniform(.25, .7)), [org, st, org][i % 3], rot=(R.uniform(-1, 1), R.uniform(-1, 1), R.random() * 6), dent=.08)
for i in range(6): a = V(R.uniform(-.9, .9), R.uniform(-.7, .7), .1); girder(tuple(a), tuple(a + V(R.uniform(-.6, .6), R.uniform(-.6, .6), R.uniform(.5, 1.3))), .1, st) if i < 3 else tube([a, a + V(R.uniform(-.5, .5), .2, .6), a + V(R.uniform(-.9, .9), .5, .9)], .03, st, res=4)
lathe([(.05, -.05), (.3, -.05), (.3, .05), (.05, .05)], (.5, -.4, .55), st, rot=(1.2, .3, 0), n=20); [box((.08, .1, .1), (.5 + math.cos(a) * .32, -.4 + math.sin(a) * .11, .55 + math.sin(a) * .3), st, rot=(a, 0, 0), bevel=.005, seg=1) for a in (i / 12 * 6.28 for i in range(12))]; cyl(.16, .5, (-.55, -.3, .5), org, rot=(1.1, .5, 0), n=16)
done('nodes')
