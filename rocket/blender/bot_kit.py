"""Modules for the Failsafe. They bolt onto bot.py's bare skeleton; optic, core and frame stay in sight.
slot_variant__limb pieces ride that limb and turn about its joint (same origins as bot.py)."""
from bot import *
reset(72); M = metals(); H = hardware(); P_ = mat('plate', '#8f3b1c', worn=.6, rust=.35, dust=.35, scale=2.4, paint=3); P_ = P_; A = mat('amberl', '#ffa01c', glow=4.)
for n in P_.node_tree.nodes:
    if n.type == 'BEVEL': n.inputs['Radius'].default_value = .004
def on(sv, limb):
    for nm, s in (('l', -1), ('r', 1)): group(f'{sv}__{limb}_{nm}', X(s)(J[limb])); yield s, X(s)
def plates(o, t, loc, rot, m=None): box_ = plate(o, t, loc, m or P_, rot=rot, bevel=.003, seg=1); return box_
HD, TO = J['head'], J['torso']
group('head_lamp', HD); [(light((s * .03, -.03, 1.925), .024, M.cast, H.lamp), rod((s * .03, -.01, 1.9), (s * .03, -.012, 1.92), .005, M.mach)) for s in (-1, 1)]; box((.09, .02, .008), (0, -.008, 1.905), P_, bevel=.002)
group('head_dish', HD); rod((.03, .05, 1.88), (.04, .06, 1.97), .005, M.mach); lathe([(0, 0), (.035, .005), (.07, .024), (.092, .05), (.088, .052), (.066, .029), (.03, .01), (0, .006)], (.04, .055, 1.985), M.pale, rot=(.9, .2, 0), n=28); rod((.04, .055, 1.985), (.05, .0, 2.03), .002, M.mach); kit.sphere(.007, (.05, -.002, 2.032), A, n=10); box((.05, .03, .012), (.03, .05, 1.885), M.cast, bevel=.002)
group('head_visor', HD); loft([[(x, -.19 - dy, z) for x, z in ((.056, 1.866), (-.056, 1.866), (-.058, 1.872), (.058, 1.872))] for dy in (-.05, .035)], P_); [box((.003, .09, .035), (s * .056, -.17, 1.853), P_, rot=(-.15, 0, 0), bevel=.001) for s in (-1, 1)]
for s, q in on('arms_tool', 'fore'):
    c = q((.335, -.005, 1.17)); box((.03, .05, .11), c, P_, bevel=.005, seg=2); [rod(q((.3, -.01, z)), c + Vector((0, 0, z - 1.17)), .005, M.mach) for z in (1.14, 1.2)]; rod(c + Vector((0, -.01, -.05)), c + Vector((0, -.01, -.11)), .006, M.mach); box((.004, .016, .008), c + Vector((s * .016, 0, .03)), A, bevel=0)
    cyl(.009, .024, c + Vector((0, -.01, -.115)), M.disc) if s < 0 else kit.cyl(.026, .004, c + Vector((0, -.012, -.11)), M.mach, rot=SIDE, n=22, bevel=0)
for s, q in on('arms_heavy', 'arm'): plates([(-.055, -.07), (.055, -.07), (.065, .03), (.03, .07), (-.04, .07), (-.065, .03)], .007, q((.32, 0, 1.575)), (PI / 2, 0, s * PI / 2)); [rod(q((.275, y, z)), q((.32, y, z)), .005, M.mach) for y, z in ((-.03, 1.54), (.03, 1.54))]; piston(q((.27, .045, 1.52)), q((.29, .045, 1.36)), .011, M.mach, M.disc)
for s, q in on('arms_heavy', 'fore'): plates([(-.04, -.085), (.036, -.085), (.05, .07), (-.035, .085)], .006, q((.335, -.006, 1.185)), (PI / 2, 0, s * PI / 2)); [rod(q((.3, y, z)), q((.335, y, z)), .0045, M.mach) for y, z in ((-.02, 1.13), (.02, 1.23))]; piston(q((.28, .05, 1.28)), q((.294, .035, 1.1)), .01, M.mach, M.disc)
group('torso_solar', TO); Cast(1.).strut([(0, .1, 1.3), (0, .12, 1.45), (0, .11, 1.6)], .03, .012, (0, 1, 0)).strut([(-.1, .13, 1.56), (.1, .13, 1.56)], .014, .012, (0, 1, 0)).strut([(-.1, .13, 1.4), (.1, .13, 1.4)], .014, .012, (0, 1, 0)).make(M.cast, .0026, 1200)
for s in (-1, 1):
    o = Vector((s * .2, .17, 1.49)); E3 = Euler((PI / 2 - .2, 0, -s * .3)); R3 = E3.to_matrix(); plate([(-.13, -.17), (.13, -.17), (.13, .17), (-.13, .17)], .005, o, H.glass, rot=E3[:], bevel=0)
    for z in (-.001, .0055): [box((.258, .002, .0015), o + R3 @ Vector((0, y, z)), H.copper, rot=E3[:], bevel=0) for y in (-.13, -.08, -.03, .03, .08, .13)]
    [box((.27, .012, .012), o + R3 @ Vector((0, y, .0025)), M.cast, rot=E3[:], bevel=.002, seg=1) for y in (-.17, .17)]; [box((.012, .34, .012), o + R3 @ Vector((x, 0, .0025)), M.cast, rot=E3[:], bevel=.002, seg=1) for x in (-.13, .13)]
group('torso_armoured', TO) # side plates over the shoulders of the chest frame; the V and the core stay open
for s in (-1, 1):
    O = [(-.03, -.1), (.035, -.085), (.045, .06), (.01, .085), (-.045, .08)]; plates(O if s > 0 else [(-x, y) for x, y in O][::-1], .007, (s * .162, -.052, 1.56), (PI / 2, 0, s * .95)); [rod((s * .14, -.05, z), (s * .165, -.055, z), .005, M.mach) for z in (1.52, 1.6)]; box((.09, .1, .007), (s * .165, .0, 1.678), P_, rot=(0, s * .3, 0), bevel=.002, seg=1)
box((.15, .05, .2), (0, .13, 1.49), P_, bevel=.012, seg=2); [box((.12, .006, .008), (0, .157, 1.43 + i * .022), M.dark, bevel=.001) for i in range(6)]; box((.03, .004, .008), (.04, .157, 1.575), A, bevel=0); [rod((s * .05, .09, z), (s * .05, .12, z), .006, M.mach) for s in (-1, 1) for z in (1.42, 1.56)]
def legkit(v, t, m): # extra body slot: legs
    for s, q in on(f'legs_{v}', 'leg'): plates([(-.032, -.1), (.032, -.1), (.042, .07), (.02, .1), (-.02, .1), (-.042, .07)], t, q((.141, -.045, .93)), (PI / 2, 0, 0), m); [rod(q((.141 + d, -.02, z)), q((.141 + d, -.045, z)), .004, M.mach) for d in (-.022, .022) for z in (.87, .99)]
    for s, q in on(f'legs_{v}', 'shin'): plates([(-.026, -.13), (.026, -.13), (.036, .07), (.018, .12), (-.018, .12), (-.036, .07)], t, q((.141, -.058, .5)), (PI / 2, 0, 0), m); [rod(q((.141 + d, -.02, z)), q((.141 + d, -.058, z)), .004, M.mach) for d in (-.016, .016) for z in (.42, .57)]
legkit('plated', .007, P_)
for s, q in on('legs_sprint', 'shin'): kit.cyl(.019, .2, q((.141, .085, .56)), M.mach, n=18, bevel=.002); [ring(.021, .003, q((.141, .085, .5 + i * .03)), P_) for i in range(5)]; rod(q((.141, .085, .46)), q((.141, .05, .25)), .009, M.disc); rod(q((.141, .085, .66)), q((.141, .03, .7)), .009, M.cast); spring(q((.141, .075, .44)), q((.141, .05, .28)), .016, .0032, P_, 7)
done('bot_kit')
