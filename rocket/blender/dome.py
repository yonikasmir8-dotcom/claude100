"""Machines and furniture of the biodome. One glb, one group per prop, each at its own origin, front facing -Y."""
from kit import *
import kit, math, sys
reset(11)
P2 = math.pi / 2
white = mat('white', '#d3d9d4', worn=.3, rust=.06, dust=.12, grime=.55, rough=.42, bump=.15, under='#6a706c'); orange = mat('orange', '#d8561a', worn=.42, rust=.12, dust=.12, rough=.42); dark = mat('dark', '#1c2124', worn=.3, rust=.05, dust=.2, rough=.5)
steel = mat('steel', '#8f9692', metal=.9, worn=.15, rust=.12, dust=.1, rough=.34); rub = mat('rubber', '#121416', worn=0, rust=0, dust=.3, rough=.85, grime=.2); brass = mat('brass', '#b98a3c', metal=.95, worn=.1, rust=.1, dust=.1, rough=.3); cloth = mat('cloth', '#2f5c68', worn=0, rust=0, dust=.12, rough=.95, bump=.6)
linen = mat('linen', '#c9c4b4', worn=0, rust=0, dust=.15, rough=.95, bump=.6); wood = mat('wood', '#7a4d2c', worn=.25, rust=0, dust=.1, rough=.6, under='#3a2414'); red = mat('red', '#b5241a', worn=.35, rust=.1, dust=.1, rough=.35); copper = mat('copper', '#b0673c', metal=.95, worn=.1, rust=.1, dust=.05, rough=.3); grey = mat('grey', '#5d6466', worn=.35, rust=.3, dust=.35, rough=.55); paper = mat('paper', '#d8d2bd', worn=0, rust=0, dust=.1, rough=.9)
cyan = mat('cyan', '#62e6ff', glow=3.); warm = mat('warm', '#ffc27a', glow=3.); amber = mat('amber', '#ff7a24', glow=3.5); green = mat('green', '#5dff9a', glow=2.5)
_x = [0.]
def start(name): # props stand 6 m apart so they do not shade each other
    _x[0] += 6.; group(name, (_x[0], 0, 0))
def done():
    for o in GROUPS[kit._group]['obs']: o.matrix_world = Matrix.Translation((_x[0], 0, 0)) @ o.matrix_world
def face(r, h, loc, m, **k): return cyl(r, h, loc, m, rot=(P2, 0, 0), **k) # a disc facing the front
def screws(w, h, y, z, m=None, r=.014): bolts([(sx * w / 2, y, z + sz * h / 2) for sx in (-1, 1) for sz in (-1, 1)], m or steel, r=r, h=.012, rot=(P2, 0, 0))
def louvre(x, y, z, w, n, m=dark, d=.032): [box((w, .03, .014), (x, y, z + i * d), m, rot=(.5, 0, 0), bevel=.003) for i in range(n)]
def hose(pts, r, m=rub): tube(pts, lambda t: r * (1 + .13 * math.sin(t * len(pts) * 75)), m, res=26, n=12)
def panel(w, h, x, y, z, m=white, t=.03): box((w, t, h), (x, y, z), m, bevel=.014, seg=3); screws(w - .07, h - .07, y - t / 2, z)

def portal(paint, name):
    start(name)
    for s in (-1, 1):
        box((.34, .62, 2.62), (s * 1.17, 0, 1.31), paint, bevel=.07, seg=4); box((.1, .66, 2.3), (s * .99, 0, 1.2), dark, bevel=.025); box((.2, .05, .9), (s * 1.17, -.315, .75), white if paint is not grey else dark, bevel=.02); louvre(s * 1.17, -.345, .45, .15, 8)
        box((.022, .02, 1.9), (s * .99, -.335, 1.2), amber if paint is grey else cyan, bevel=.004); screws(.25, .8, -.318, 1.75); tube([(s * 1.3, .1, 0), (s * 1.38, .1, .6), (s * 1.38, .1, 2.2), (s * 1.2, .1, 2.75)], .035, steel, res=5); tube([(s * 1.33, .2, 0), (s * 1.44, .2, .7), (s * 1.42, .2, 2.1)], .022, copper, res=5)
    box((2.68, .66, .36), (0, 0, 2.66), paint, bevel=.08, seg=4); box((1.9, .7, .1), (0, 0, 2.45), dark, bevel=.02); box((1.5, .05, .24), (0, -.33, 2.67), dark, bevel=.02); box((2.3, .8, .09), (0, 0, .02), steel, bevel=.02); [box((.05, .72, .02), (-1. + i * .2, 0, .07), dark, bevel=.005) for i in range(11)]
    box((.24, .1, .36), (1.17, -.34, 1.42), dark, bevel=.02); box((.15, .02, .1), (1.17, -.395, 1.5), green, bevel=.004); [face(.016, .02, (1.12 + i * .05, -.4, 1.36), steel, n=12) for i in range(3)]; hose([(1.17, -.33, 1.24), (1.2, -.42, 1.0), (1.3, -.3, .7)], .016)
    done()
portal(orange, 'portal'); portal(grey, 'greyportal')
def leaf(paint, name):
    start(name); box((.96, .16, 2.3), (0, 0, 1.2), paint, bevel=.045, seg=4); box((.74, .2, .62), (0, 0, 1.72), dark, bevel=.06, seg=4); box((.54, .24, .4), (0, 0, 1.74), rub, bevel=.05, seg=4); panel(.72, .8, 0, -.085, .72, white if paint is not grey else dark)
    [box((.07, .175, .5), (-.32 + i * .16, 0, .2), orange if i % 2 else dark, rot=(0, .5, 0), bevel=.004) for i in range(5)]; box((.96, .18, .09), (0, 0, .08), steel, bevel=.02); tube([(.34, -.08, 1.05), (.34, -.16, 1.1), (.34, -.16, 1.34), (.34, -.08, 1.39)], .019, steel, res=5); box((.05, .2, 2.1), (-.46, 0, 1.2), rub, bevel=.01); done()
leaf(white, 'leaf'); leaf(grey, 'greyleaf')

start('scrubber')
box((2.6, .95, 2.2), (0, .05, 1.3), white, bevel=.16, seg=5); box((2.7, 1.05, .22), (0, .05, .13), dark, bevel=.05, seg=3); box((2.66, 1.0, .13), (0, .05, 2.12), orange, bevel=.04, seg=3); lathe([(.74, 0), (.74, .06), (.68, .13), (.6, .13), (.56, .02), (.56, -.2), (.1, -.22), (0, -.22)], (0, -.42, 1.6), steel, rot=(P2, 0, 0), n=48)
for k in range(3): tube([(math.cos(a) * (.2 + k * .18), -.56, 1.6 + math.sin(a) * (.2 + k * .18)) for a in [i / 32 * math.tau for i in range(33)]], .009, dark, n=6)
for k in range(8): a = k / 8 * math.tau; tube([(math.cos(a) * .08, -.56, 1.6 + math.sin(a) * .08), (math.cos(a) * .64, -.56, 1.6 + math.sin(a) * .64)], .008, dark, n=6)
for s in (-1, 0, 1): lathe([(.3, 0), (.3, .05), (.24, .07), (.215, .07), (.205, 0), (.205, -.35), (0, -.36)], (s * .78, -.43, .68), dark, rot=(P2, 0, 0), n=36); screws(.46, .46, -.435, .68) if s == 0 else None
for s in (-1, 1):
    panel(.42, .8, s * 1.02, -.44, 1.62); louvre(s * 1.02, -.47, 1.4, .3, 9); hose([(s * .95, .1, 2.35), (s * .95, .1, 2.62), (s * 1.3, .2, 2.72), (s * 1.62, .3, 2.5), (s * 1.64, .3, 1.2), (s * 1.3, .3, .5)], .11); tube([(s * 1.28, -.3, .25), (s * 1.42, -.3, .35), (s * 1.42, -.3, 1.9), (s * 1.28, -.3, 2.0)], .03, copper, res=5); cyl(.12, .1, (s * .95, .1, 2.33), steel); box((.03, .015, .55), (s * .79, -.435, 1.62), cyan, bevel=.003)
lathe([(.3, 0), (.34, .1), (.34, .5), (.2, .62), (0, .64)], (0, .15, 2.4), white, n=40); cyl(.35, .06, (0, .15, 2.55), orange, n=40); box((.5, .06, .26), (0, -.45, 2.3), dark, bevel=.02); box((.4, .01, .17), (0, -.485, 2.3), cyan, bevel=.002); [face(.03, .03, (-.3 + i * .12, -.45, 1.02 - .84 + .0), [red, steel, steel, brass, steel, steel][i], n=14) for i in range(6)]
done()
start('fan'); cyl(.13, .12, (0, 0, 0), orange, rot=(P2, 0, 0), n=28, bevel=.03); sphere(.07, (0, -.06, 0), steel)
for k in range(7): a = k / 7 * math.tau; box((.17, .02, .44), (math.sin(a) * .33, 0, math.cos(a) * .33), dark, rot=(0, a, 0), bevel=.006).rotation_euler = Euler((0, a, .0)); 
done()
start('filter'); cyl(.195, .34, (0, .08, 0), white, rot=(P2, 0, 0), n=36, bevel=.02); [cyl(.2, .012, (0, .0 + i * .05, 0), dark, rot=(P2, 0, 0), n=36) for i in range(5)]; face(.16, .05, (0, -.11, 0), orange, n=32, bevel=.015); tube([(-.1, -.13, 0), (-.1, -.19, 0), (.1, -.19, 0), (.1, -.13, 0)], .016, steel, res=3); done()

start('recycler')
for s in (-1, 1):
    lathe([(.56, 0), (.58, .05), (.58, .42), (.5, .5), (.46, .5)], (s * 1.2, 0, 0), white, n=44); lathe([(.46, 2.2), (.5, 2.2), (.58, 2.28), (.58, 2.52), (.4, 2.68), (.12, 2.72), (0, 2.72)], (s * 1.2, 0, 0), white, n=44); [cyl(.595, .05, (s * 1.2, 0, z), orange, n=44) for z in (.34, 2.34)]
    for k in range(6): a = k / 6 * math.tau + .3; tube([(s * 1.2 + math.cos(a) * .53, math.sin(a) * .53, .45), (s * 1.2 + math.cos(a) * .53, math.sin(a) * .53, 2.25)], .02, steel, n=8)
    tube([(s * 1.2, 0, 2.7), (s * 1.2, 0, 2.92), (s * .6, .1, 2.96), (0, .1, 2.8), (0, .1, 2.1)], .07, steel, res=6, n=14); hose([(s * 1.2, -.5, .2), (s * 1.0, -.7, .12), (s * .5, -.62, .1), (s * .3, -.4, .3)], .05)
box((1.3, .7, 2.0), (0, .1, 1.05), white, bevel=.12, seg=4); box((1.34, .74, .2), (0, .1, .12), dark, bevel=.04); box((1.12, .06, .62), (0, -.25, 1.0), dark, bevel=.03); tube([(-.48, -.3, 1.0), (.48, -.3, 1.0)], .05, brass, n=14); [cyl(.075, .05, (x, -.3, 1.0), brass, rot=(0, P2, 0), n=8) for x in (-.42, -.2, .2, .42)]
lathe([(.3, 0), (.3, .07), (.27, .09), (.25, .09), (.25, .04), (0, .04)], (0, -.24, 1.66), steel, rot=(P2, 0, 0), n=44); face(.248, .01, (0, -.285, 1.66), paper, n=40); [box((.008, .006, .05), (math.sin(a) * .2, -.293, 1.66 + math.cos(a) * .2), dark, rot=(0, a, 0), bevel=0) for a in [-2.2 + i * .44 for i in range(11)]]; box((.014, .008, .2), (.05, -.3, 1.72), red, rot=(0, .7, 0), bevel=0); box((.5, .03, .03), (0, -.26, 2.0), cyan, bevel=.005); panel(.44, .3, .36, -.26, .45); louvre(-.28, -.27, .32, .4, 8)
done()
start('valve'); tube([(math.cos(a) * .12, 0, math.sin(a) * .12) for a in [i / 28 * math.tau for i in range(29)]], .016, steel, n=10); [tube([(0, 0, 0), (math.cos(a) * .12, 0, math.sin(a) * .12)], .011, steel, n=8) for a in (.5, 2.6, 4.7)]; cyl(.034, .05, (0, 0, 0), brass, rot=(P2, 0, 0), n=18); cyl(.02, .1, (0, .07, 0), brass, rot=(P2, 0, 0), n=14); done()

start('core')
lathe([(1.02, 0), (1.05, .05), (1.05, .36), (.9, .5), (.76, .54), (.72, .6)], (0, 0, 0), white, n=56); lathe([(.72, 2.22), (.76, 2.28), (.94, 2.34), (1.0, 2.5), (.96, 2.72), (.6, 2.86), (0, 2.88)], (0, 0, 0), white, n=56); [cyl(1.065, .06, (0, 0, z), orange, n=56) for z in (.14,)]; cyl(1.01, .06, (0, 0, 2.52), orange, n=56)
for k in range(8):
    a = k / 8 * math.tau + .39; c, q = math.cos(a), math.sin(a); tube([(c * .9, q * .9, .42), (c * .86, q * .86, .8), (c * .86, q * .86, 2.0), (c * .9, q * .9, 2.4)], .045, dark, res=4, n=10); [cyl(.06, .05, (c * .86, q * .86, z), steel, n=12) for z in (.9, 1.4, 1.9)]
for z in (.75, 1.08, 1.41, 1.74, 2.07): tube([(math.cos(a) * .66, math.sin(a) * .66, z) for a in [i / 40 * math.tau for i in range(41)]], .03, copper, n=8)
for s in (-1, 1):
    for j in range(4): z = .32 + j * .56; box((.82, .62, .5), (s * 1.66, .1, z), dark, bevel=.05, seg=3); panel(.7, .36, s * 1.66, -.22, z); box((.4, .012, .035), (s * 1.66 - .08, -.243, z + .08), cyan if j else amber, bevel=.002); tube([(s * 1.5, -.23, z - .08), (s * 1.5, -.29, z - .08), (s * 1.8, -.29, z - .08), (s * 1.8, -.23, z - .08)], .013, steel, res=3)
    box((.08, .7, 2.4), (s * 2.12, .1, 1.2), orange, bevel=.02); [hose([(s * (1.3 + i * .08), 0, 2.45), (s * 1.2, -.1, 2.72 + i * .05), (s * .9, -.1, 2.72)], .03) for i in range(3)]
box((.96, .2, .62), (0, -.98, 1.12), dark, bevel=.04, seg=3); box((.84, .03, .3), (0, -1.08, 1.0), steel, bevel=.01); box((.7, .012, .1), (0, -1.085, 1.33), amber, bevel=.002); tube([(-.3, -.95, .82), (-.3, -.95, .4)], .04, steel); tube([(.3, -.95, .82), (.3, -.95, .4)], .04, steel); box((.3, .3, .7), (1.05, -.78, .95), orange, bevel=.04); box((.1, .03, .5), (1.05, -.94, 1.0), dark, bevel=.01)
done()
start('lever'); box((.045, .045, .36), (0, 0, .16), steel, bevel=.01); cyl(.045, .2, (0, 0, .35), red, rot=(0, P2, 0), n=20, bevel=.02); cyl(.05, .09, (0, 0, 0), dark, rot=(0, P2, 0), n=18); done()
start('fuse'); cyl(.045, .15, (0, 0, 0), linen, n=20, bevel=.006); [cyl(.05, .035, (0, 0, z), brass, n=20) for z in (-.075, .075)]; tube([(-.03, -.05, .03), (-.03, -.09, .03), (-.03, -.09, -.03), (-.03, -.05, -.03)], .009, orange, res=2); done()

start('aicore') # Pell's machine: a tall split column round a curved screen, half its slots empty
lathe([(1.15, 0), (1.18, .06), (1.1, .2), (.8, .3), (.7, .34)], (0, .1, 0), dark, n=56); lathe([(.62, 2.3), (.78, 2.4), (.86, 2.62), (.7, 2.8), (.3, 2.9), (0, 2.9)], (0, .1, 0), white, n=48); cyl(.87, .05, (0, .1, 2.58), orange, n=48); cyl(.5, 2.1, (0, .25, 1.3), dark, n=40)
for s in (-1, 1):
    tube([(s * .72, -.1, .28), (s * .82, -.15, .9), (s * .78, -.12, 1.7), (s * .62, -.02, 2.42)], lambda t: .11 + .04 * math.sin(t * 3.1), white, res=10, n=18); tube([(s * .9, .05, .2), (s * 1.0, 0, .9), (s * .94, 0, 1.7), (s * .76, .1, 2.45)], .035, copper, res=8)
    for j in range(5): a = s * (1.15 + .0 * j); z = .55 + j * .34; box((.34, .42, .25), (s * .68, .42, z), steel if (j + (s > 0)) % 2 else dark, rot=(0, 0, -s * .5), bevel=.02); (box((.03, .2, .025), (s * .83, .3, z + .06), cyan, rot=(0, 0, -s * .5), bevel=.003) if (j + (s > 0)) % 2 else None)
    [hose([(s * (.3 + i * .12), .5, 2.5), (s * (.6 + i * .15), .8, 1.8), (s * (.9 + i * .1), .7, .8), (s * (1.1 + i * .08), .5, .08)], .028) for i in range(3)]
box((1.14, .12, 1.0), (0, -.3, 1.62), dark, bevel=.07, seg=4); box((1.02, .04, .88), (0, -.35, 1.62), rub, bevel=.05, seg=4); box((1.0, .5, .1), (0, -.55, .92), white, rot=(.28, 0, 0), bevel=.035, seg=3); [box((.07, .05, .02), (-.36 + i * .09, -.58 - (i % 2) * .07, .985 - (i % 2) * .02), [steel, dark, orange, dark][i % 4], rot=(.28, 0, 0), bevel=.005) for i in range(9)]; box((.7, .3, .6), (0, -.35, .6), white, bevel=.06, seg=3); louvre(0, -.51, .42, .5, 9); box((.9, .02, .02), (0, -.38, 1.08), cyan, bevel=.003)
done()

start('bench')
box((2.9, .95, .07), (0, 0, .92), wood, bevel=.015); box((2.94, .04, .1), (0, -.48, .91), steel, bevel=.01)
for s in (-1, 1): box((.62, .8, .84), (s * 1.08, .02, .44), white, bevel=.04, seg=3); [(box((.54, .03, .22), (s * 1.08, -.39, .2 + j * .25), dark, bevel=.012), tube([(s * 1.08 - .12, -.4, .22 + j * .25), (s * 1.08 - .12, -.44, .22 + j * .25), (s * 1.08 + .12, -.44, .22 + j * .25), (s * 1.08 + .12, -.4, .22 + j * .25)], .009, steel, res=2)) for j in range(3)]
box((2.9, .06, 1.1), (0, .45, 1.5), dark, bevel=.02); box((2.9, .34, .04), (0, .3, 2.02), steel, bevel=.008); box((2.4, .03, .03), (0, .14, 1.99), warm, bevel=.004); box((1.1, .08, .7), (-.45, .3, 1.45), rub, bevel=.03, seg=3); box((.2, .2, .12), (-.45, .3, 1.02), dark, bevel=.02); box((.5, .3, .34), (.62, .2, 1.13), orange, bevel=.03, seg=3); face(.09, .01, (.5, .045, 1.17), green, n=24); [face(.02, .03, (.64 + (i % 3) * .06, .04, 1.08 + (i // 3) * .07), steel, n=12) for i in range(9)]
for i in range(10): box((.13, .22, .1), (-1.25 + i * .15, .28, 2.1), [orange, white, dark, steel][i % 4], bevel=.01)
tube([(1.2, .2, .95), (1.25, .15, 1.45), (1.0, -.05, 1.75), (.82, -.12, 1.62)], .016, steel, res=4); lathe([(.03, .1), (.06, .09), (.12, 0), (.115, 0), (.05, .08)], (.8, -.13, 1.5), orange, n=28); sphere(.035, (.8, -.13, 1.53), warm)
box((.34, .24, .012), (.05, -.12, .965), copper, rot=(0, 0, .12), bevel=.002); [box((.05 + .03 * (i % 3), .04, .02), (-.05 + (i % 4) * .07, -.18 + (i // 4) * .07, .98), dark, rot=(0, 0, .12), bevel=.003) for i in range(8)]; cyl(.045, .09, (.5, -.3, 1.0), white, n=24); tube([(.545, -.3, 1.02), (.59, -.3, 1.0), (.545, -.3, .97)], .007, white, res=5)
for i in range(26): box((R.uniform(.02, .08), R.uniform(.02, .05), R.uniform(.015, .05)), (R.uniform(-1.35, 1.35), R.uniform(-.4, .1), .975), R.choice([steel, orange, dark, brass, red]), rot=(0, 0, R.uniform(0, 3)), bevel=.004)
for i in range(7): box((.02, .02, .2), (.95 + i * .07, .41, 1.55 + (i % 2) * .06), steel, bevel=.004); cyl(.02, .1, (.95 + i * .07, .41, 1.7 + (i % 2) * .06), [red, orange, dark][i % 3], n=10)
done()

start('bunk')
box((2.7, 1.3, .42), (0, 0, .24), white, bevel=.1, seg=4); box((2.74, 1.34, .1), (0, 0, .07), dark, bevel=.03); o = box((2.5, 1.1, .2), (0, 0, .55), linen, bevel=.08, seg=4); o = box((1.5, 1.18, .1), (.45, -.01, .66), cloth, rot=(0, .02, .02), bevel=.045, seg=4); box((.5, 1.16, .07), (-.33, -.01, .7), linen, rot=(0, -.05, .03), bevel=.03, seg=3); box((.5, .8, .17), (-.95, .0, .73), linen, rot=(0, .15, .06), bevel=.08, seg=4)
box((2.9, .16, 2.2), (0, .68, 1.2), white, bevel=.07, seg=4); [box((.16, 1.4, 2.3), (s * 1.44, 0, 1.15), white, bevel=.07, seg=4) for s in (-1, 1)]; box((3.0, 1.44, .18), (0, 0, 2.32), white, bevel=.08, seg=4); box((3.02, .06, .08), (0, -.71, 2.3), orange, bevel=.02); box((2.1, .03, .03), (0, -.45, 2.2), warm, bevel=.004)
box((1.7, .24, .035), (.3, .5, 1.5), wood, bevel=.008); [box((R.uniform(.03, .07), .17, R.uniform(.2, .28)), (-.35 + i * .075, .49, 1.64), [red, cloth, dark, orange, paper][i % 5], bevel=.004) for i in range(10)]; box((.3, .03, .24), (.85, .5, 1.64), wood, rot=(-.12, 0, 0), bevel=.008); box((.25, .01, .19), (.85, .478, 1.64), paper, rot=(-.12, 0, 0), bevel=0); [box((.5, .03, .26), (-.75 + i * .75, -.66, .24), dark, bevel=.012) for i in range(3)]; tube([(1.3, -.4, 2.1), (1.25, -.42, 1.6), (1.28, -.38, 1.2)], .05, orange, res=6)
done()

start('table')
lathe([(0, .76), (.95, .76), (1.0, .78), (1.0, .81), (.97, .825), (0, .825)], (0, 0, 0), white, n=56); cyl(1.008, .02, (0, 0, .79), orange, n=56); lathe([(.42, 0), (.44, .03), (.2, .07), (.09, .14), (.085, .72), (.2, .76)], (0, 0, 0), dark, n=36)
for i, (x, y, m) in enumerate(((.42, -.2, orange), (-.5, .3, white))): lathe([(0, 0), (.04, 0), (.045, .1), (.039, .1), (.034, .012), (0, .012)], (x, y, .825), m, n=24); tube([(x + .043, y, .9), (x + .075, y, .88), (x + .043, y, .85)], .006, m, res=5)
lathe([(0, 0), (.09, 0), (.17, .035), (.165, .04), (.085, .01), (0, .01)], (.1, .45, .825), linen, n=32); box((.26, .34, .025), (-.15, -.35, .838), cloth, rot=(0, 0, .4), bevel=.006); box((.24, .32, .012), (-.15, -.35, .856), paper, rot=(0, 0, .4), bevel=.003); cyl(.008, .15, (.06, -.42, .832), dark, rot=(P2, 0, .9), n=8); cyl(.05, .2, (.25, .1, .92), steel, n=20, bevel=.015)
for i in range(4): a = i * P2 + .5; x, y = math.cos(a) * 1.45, math.sin(a) * 1.45; cyl(.2, .07, (x, y, .48), cloth, n=32, bevel=.03, seg=3); cyl(.205, .03, (x, y, .435), orange, n=32); cyl(.03, .42, (x, y, .23), steel, n=14); cyl(.19, .03, (x, y, .02), dark, n=32, bevel=.01)
done()

start('firepost'); box((.5, .09, 1.15), (0, .06, 1.15), white, bevel=.035, seg=3); box((.42, .03, .1), (0, 0, 1.64), red, bevel=.01); tube([(0, .05, .6), (0, .05, 0)], .04, steel); cyl(.18, .04, (0, .05, .02), dark, n=28); box((.34, .13, .03), (0, -.02, .78), orange, bevel=.01); tube([(-.16, .02, 1.2), (-.17, -.1, 1.2), (.17, -.1, 1.2), (.16, .02, 1.2)], .01, orange, res=4); done()
start('extinguisher'); lathe([(0, 0), (.085, 0), (.1, .02), (.1, .36), (.075, .43), (.035, .46), (.03, .5), (0, .5)], (0, 0, 0), red, n=32); cyl(.102, .1, (0, 0, .2), paper, n=32); cyl(.022, .06, (0, 0, .52), brass, n=14); box((.03, .16, .018), (0, -.04, .57), dark, rot=(.18, 0, 0), bevel=.005); box((.03, .15, .015), (0, -.04, .535), dark, bevel=.005); tube([(0, .03, .53), (.1, .06, .5), (.13, .03, .3), (.12, -.02, .1)], .014, rub, res=7); lathe([(.012, 0), (.03, -.13), (.026, -.13), (.01, 0)], (.12, -.02, .1), dark, n=16); done()
start('console'); lathe([(.3, 0), (.3, .03), (.1, .07), (.07, .12), (.06, 1.0), (.1, 1.04)], (0, 0, 0), white, n=32); box((.62, .09, .42), (0, -.02, 1.24), white, rot=(-.45, 0, 0), bevel=.035, seg=4); box((.56, .03, .36), (0, -.065, 1.25), dark, rot=(-.45, 0, 0), bevel=.02, seg=3); cyl(.11, .04, (0, 0, .5), orange, n=28); tube([(.0, .06, .1), (.12, .1, .5), (.05, .06, 1.1)], .014, rub, res=6); done()
start('board'); box((3.1, .14, 1.75), (0, .1, 1.7), white, bevel=.06, seg=4); box((2.86, .06, 1.52), (0, .02, 1.72), dark, bevel=.03, seg=3); [tube([(s * 1.2, .15, .9), (s * 1.3, .2, 0)], .05, steel) for s in (-1, 1)]; box((2.9, .34, .06), (0, -.14, .86), steel, rot=(.3, 0, 0), bevel=.015); [box((.1, .07, .03), (-1.2 + i * .15, -.16, .91), [dark, orange, dark, white][i % 4], rot=(.3, 0, 0), bevel=.006) for i in range(17)]; screws(2.95, 1.6, .025, 1.7); box((1.2, .05, .05), (0, .0, 2.6), warm, bevel=.01); box((1.3, .12, .08), (0, .05, 2.6), orange, bevel=.02); done()
start('crank'); box((.34, .26, .5), (0, .05, 1.25), orange, bevel=.05, seg=3); cyl(.12, .1, (0, -.1, 1.3), steel, rot=(P2, 0, 0), n=28); tube([(0, .05, 1.0), (0, .05, 0)], .05, dark); cyl(.18, .04, (0, .05, .02), steel, n=26); box((.18, .02, .06), (0, -.085, 1.08), amber, bevel=.003); done()
start('handle'); tube([(0, 0, 0), (0, -.06, 0), (.2, -.07, 0), (.2, -.17, 0)], .016, steel, res=3); cyl(.028, .12, (.2, -.16, 0), dark, rot=(P2, 0, 0), n=16, bevel=.01); done()
start('locker'); box((1.5, .6, 2.1), (0, 0, 1.05), white, bevel=.06, seg=3); box((1.54, .64, .1), (0, 0, .05), dark, bevel=.02); [box((.68, .05, 1.84), (s * .37, -.3, 1.08), white, bevel=.025, seg=3) for s in (-1, 1)]; [louvre(s * .37, -.335, 1.68, .4, 6) for s in (-1, 1)]; [tube([(s * .1, -.32, 1.0), (s * .1, -.37, 1.02), (s * .1, -.37, 1.2), (s * .1, -.32, 1.22)], .012, steel, res=3) for s in (-1, 1)]; box((1.5, .02, .05), (0, -.33, .2), orange, bevel=.006); box((.5, .42, .4), (-.35, .02, 2.3), orange, bevel=.03); box((.4, .36, .25), (.3, 0, 2.23), dark, bevel=.03); done()
start('chair'); box((.5, .5, .07), (0, 0, .46), wood, bevel=.02); box((.5, .06, .16), (0, .24, .95), wood, rot=(-.14, 0, 0), bevel=.02); box((.46, .05, .1), (0, .22, .72), wood, rot=(-.14, 0, 0), bevel=.015); [tube([(sx * .21, sy * .2, .44), (sx * .25, sy * .25, 0)], .022, wood) for sx in (-1, 1) for sy in (-1, 1)]; [tube([(s * .21, .22, .46), (s * .22, .28, 1.05)], .02, wood) for s in (-1, 1)]; box((.44, .42, .05), (0, -.01, .51), linen, bevel=.022, seg=3); o = box((.5, .07, .5), (.02, .28, .86), orange, rot=(-.14, .05, .02), bevel=.03, seg=3); done()
start('rack') # the machine behind the grey door
box((1.9, .8, 2.3), (0, 0, 1.15), grey, bevel=.04); [box((.1, .84, 2.34), (s * .93, 0, 1.17), dark, bevel=.02) for s in (-1, 0, 1)]
for c in (-1, 1):
    for j in range(8): z = .3 + j * .25; box((.78, .05, .2), (c * .46, -.4, z), dark if (j + (c > 0)) % 3 else steel, bevel=.01); [box((.02, .012, .02), (c * .46 - .3 + i * .06, -.43, z + .04), [green, amber, green, cyan][(i + j) % 4], bevel=0) for i in range(6)]; louvre(c * .46 + .2, -.425, z - .05, .26, 3)
[hose([(-.7 + i * .2, .1, 2.3), (-.6 + i * .2, .05, 2.6 + (i % 3) * .08), (-.4 + i * .25, .3, 2.75)], .03) for i in range(7)]; box((.34, .14, .46), (1.25, -.35, 1.3), dark, bevel=.03); box((.26, .03, .3), (1.25, -.43, 1.3), orange, bevel=.01); lathe([(.085, 0), (.09, .03), (.07, .06), (0, .07)], (1.25, -.45, 1.3), red, rot=(P2, 0, 0), n=32); tube([(1.25, -.3, 1.05), (1.25, -.3, 0)], .04, steel); done()
finish('dome', int(sys.argv[1]) if len(sys.argv) > 1 else 1024)
