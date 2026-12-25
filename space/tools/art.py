# Draws the interface kit into art/ui: one family of icon silhouettes lit as cast bronze, the panel and button plates, and the metal tiles.
#   pip install numpy pillow resvg-py     then     python tools/art.py [icons] [plates]
# An icon is drawn on a 48 unit grid: white is metal, black is a cut. Shape and light come from the same mask, so every size stays crisp. Positions are written into kit.css.
import io, math, os, re, sys
import numpy as np
import resvg_py
from PIL import Image, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'art', 'ui'); CSS = os.path.join(HERE, '..', 'kit.css')
rad = math.radians

# --- drawing: k=1 cuts instead of adding
def F(k): return '#000' if k else '#fff'
def P(d, k=0): return f'<path d="{d}" fill="{F(k)}"/>'
def L(d, w=2, k=0, cap='round'): return f'<path d="{d}" fill="none" stroke="{F(k)}" stroke-width="{w}" stroke-linecap="{cap}" stroke-linejoin="{"round" if cap == "round" else "miter"}"/>'
def C(x, y, r, k=0): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{F(k)}"/>'
def O(x, y, r, w=2, k=0): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="{F(k)}" stroke-width="{w}"/>'
def E(x, y, a, b, k=0): return f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{F(k)}"/>'
def R(x, y, w, h, r=0, k=0): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{F(k)}"/>'
def T(t, *a): return f'<g transform="{t}">{"".join(a)}</g>'
def rot(a, *b, x=24, y=24): return T(f'rotate({a} {x} {y})', *b)
def flip(*b): return T('matrix(-1 0 0 1 48 0)', *b)
def both(*b): return ''.join(b) + flip(*b)
def over(s, w=3): return re.sub(r'fill="#fff"', f'fill="#000" stroke="#000" stroke-width="{w}" stroke-linejoin="round"', re.sub(r'fill="none" stroke="#fff" stroke-width="([\d.]+)"', lambda m: f'fill="none" stroke="#000" stroke-width="{float(m[1]) + w}"', s)) + s # a gap of the ground around whatever lies in front
def poly(p): return 'M' + 'L'.join(f'{x:.2f} {y:.2f}' for x, y in p) + 'z'
def star(n, r, q, x=24, y=24, a=-90): return poly([(x + (q if i % 2 else r) * math.cos(rad(a + i * 180 / n)), y + (q if i % 2 else r) * math.sin(rad(a + i * 180 / n))) for i in range(n * 2)])
def cog(n, r, q, x=24, y=24): return poly([(x + s * math.cos(rad(360 * (i + o) / n)), y + s * math.sin(rad(360 * (i + o) / n))) for i in range(n) for o, s in ((-.3, q), (-.19, r), (.19, r), (.3, q))])
def spark(r, x=24, y=24, w=.13): q = r * w; return P(f'M{x} {y - r}Q{x + q} {y - q} {x + r} {y}Q{x + q} {y + q} {x} {y + r}Q{x - q} {y + q} {x - r} {y}Q{x - q} {y - q} {x} {y - r}z')

SWORD = P('M24 1L27 6V31H21V6z') + L('M24 7V29', .9, 1) + P('M14.5 31H33.5Q35 31 35 33T33.5 35H14.5Q13 35 13 33T14.5 31z') + R(22.3, 34, 3.4, 8) + C(24, 44, 2.9)
GRAIN = 'M0 0C-4.2 -2.5 -4.4 -7.5 0 -11.5C4.4 -7.5 4.2 -2.5 0 0z'
FLASK = P('M18 4H30Q31.6 4 31.6 5.7T30 7.4H29.2V18L40 37.5Q43 44 36 44H12Q5 44 8 37.5L18.8 18V7.4H18Q16.4 7.4 16.4 5.7T18 4z') + P('M22 7.4H26V19L31 28.5H17L22 19z', 1)
FLAME = 'M24 2C25 9 36 13 36 24A12 12 0 0 1 12 24C12 19 15 17 16 12C19 14 20 16 20 18C24 14 24.500 8 24 2z'
SHIELD = 'M24 3C29 6.500 35 8 41 8C42 24 38 37 24 45C10 37 6 24 7 8C13 8 19 6.500 24 3z'
BUST = C(24, 14, 9) + P('M7 43C7 31 14 26 24 26S41 31 41 43Q41 44.500 39.500 44.500H8.500Q7 44.500 7 43z')
def books(): return P('M23 11C18 7 11 6 3 7V38C11 37 18 38 23 42z') + P('M25 11C30 7 37 6 45 7V38C37 37 30 38 25 42z')
def globe(r=20): return C(24, 24, r)
def leaf(a, x, y, s=1): return T(f'translate({x} {y}) rotate({a}) scale({s})', P(GRAIN))
def laurel(r=17.5): # two boughs, open at the top; each leaf leans off the bough towards its tip
    h = L(f'M24 {23 + r}A{r} {r} 0 0 1 {24 + r * math.cos(rad(212)):.2f} {23 + r * math.sin(rad(212)):.2f}', 1.5)
    for i in range(6):
        a = 104 + i * 21; x, y = 24 + r * math.cos(rad(a)), 23 + r * math.sin(rad(a)); h += leaf(a + 180 + 34, x, y, .8) + leaf(a + 180 - 34, x, y, .72)
    return both(h + leaf(212 + 180, 24 + r * math.cos(rad(222)), 23 + r * math.sin(rad(222)), .85))
def coins(x, y, n, a=9, b=3.6, h=5): # a stack seen from a little above
    s = ''
    for i in range(n): q = y - i * h; s += P(f'M{x - a} {q - h + 1.3}V{q}A{a} {b} 0 0 0 {x + a} {q}V{q - h + 1.3}z') + E(x, q - h + 1.3, a, b, 1) + E(x, q - h + .3, a, b)
    return s + E(x, y - n * h + .3, a * .62, b * .5, 1)
def swords(): return T('translate(24 24) scale(1.16) translate(-24 -24)', rot(-45, SWORD), over(rot(45, SWORD), 2.4))
def trefoil(r=20): return ''.join(P(f'M{24 + 5.5 * math.cos(rad(a)):.2f} {24 + 5.5 * math.sin(rad(a)):.2f}L{24 + r * math.cos(rad(a)):.2f} {24 + r * math.sin(rad(a)):.2f}A{r} {r} 0 0 1 {24 + r * math.cos(rad(a + 60)):.2f} {24 + r * math.sin(rad(a + 60)):.2f}L{24 + 5.5 * math.cos(rad(a + 60)):.2f} {24 + 5.5 * math.sin(rad(a + 60)):.2f}A5.500 5.500 0 0 0 {24 + 5.5 * math.cos(rad(a)):.2f} {24 + 5.5 * math.sin(rad(a)):.2f}z') for a in (0, 120, 240)) + C(24, 24, 3.6)
def head(): return P('M20 3C31 2 39 9 39 19C39 23 41 26 43 30C43.500 31.500 42 32 40 32.500V37C40 40 37 41 32 40.500V46H11V35C6 31 4 25 4.500 18C5 9 11 3.500 20 3z')

I = {}
# resources, each with its own quiet colour
I['fo'] = T('translate(24 24) scale(1.16) translate(-24 -24)', rot(38, L('M24 46V13', 2), P('M24 16C19 11 20 5 24 0C28 5 29 11 24 16z'), *[leaf(a, 24 + s * .6, y, 1.08) for y in (21.500, 29.500, 37.500) for a, s in ((-44, -1), (44, 1))]))
_ing = lambda x, y: P(f'M{x + 4} {y}H{x + 16}L{x + 20} {y + 15}H{x}z') + L(f'M{x + 3.6} {y + 4.2}H{x + 16.4}', 1.5, 1, 'butt')
I['ma'] = _ing(14, 6) + _ing(2.500, 25) + _ing(25.500, 25)
I['cr'] = coins(14.500, 40, 4, 11, 4.2, 5.4) + over(coins(34, 41.500, 6, 11, 4.2, 5.4), 0)
I['en'] = P('M29 1L8 27H22L17 47L41 19H26.500z')
I['ex'] = rot(-24, P('M12 24L18 15L24 24V46H12z'), x=20, y=44) + rot(24, P('M24 24L30 15L36 24V46H24z'), x=28, y=44) + over(P('M15.500 15L24 2L32.500 15V46H15.500z'), 3) + L('M24 3V45', 1.5, 1) + L('M15.500 15.500L24 19L32.500 15.500', 1.5, 1) + R(0, 45, 48, 4, 0, 1)
I['inf'] = P('M5 37L2 14L13.500 23L24 6L34.500 23L46 14L43 37z') + C(24, 5.500, 3.4) + C(3.500, 12.500, 2.9) + C(44.500, 12.500, 2.9) + R(5, 39.500, 38, 5, 1) + P('M24 23L28 29L24 35L20 29z', 1)
I['sci'] = FLASK
I['ae'] = spark(17, w=.2) + ''.join(f'<ellipse cx="24" cy="24" rx="22" ry="9" fill="none" stroke="#fff" stroke-width="2.4" transform="rotate({a} 24 24)"/>' for a in (-35,)) + over(spark(14, w=.22), 2.5) + C(41.500, 11.500, 3)
I['pop'] = both(C(10.500, 17.500, 6), P('M1 39C1 30 4 26.500 11 26.500S20 30 20 39z')) + over(C(24, 14, 8) + P('M10.500 43C10.500 31 15 25.500 24 25.500S37.500 31 37.500 43z'), 3.4)
I['mp'] = P('M24 3C35 3 41 11 41 21L45 25V28H3V25L7 21C7 11 13 3 24 3z') + P('M12 31H36C36 39 31 45 24 45S12 39 12 31z') + L('M9 21.500H39', 1.8, 1) + P(star(5, 5, 2, 24, 13), 1)
I['sb'] = R(22.400, 6, 3.2, 35) + C(24, 5, 3.4) + R(13, 40, 22, 4.4, 1.6) + L('M6 11.500Q24 8 42 11.500', 3) + both(L('M8.500 12L2.500 28M8.500 12L14.500 28', 1.5), P('M.5 28H16.500C16.500 38 .5 38 .5 28z'))
I['ws'] = T('translate(6 -1) scale(.75)', P(FLAME), P('M24 16C24 21 30 22 29 28A5.500 5.500 0 0 1 18 27C18 23 24 22 24 16z', 1)) + P('M12 28H36L33.500 33.500H14.500z') + P('M17.500 35.500H30.500L26.500 47H21.500z')
I['ax'] = P('M12 1H21L27 15H18z') + P('M36 1H27L21 15H30z') + over(C(24, 30, 15.500), 3) + O(24, 30, 12.400, 1.4, 1) + P(star(5, 9.500, 4, 24, 30), 1)
_bat = R(20.500, 5, 7, 38, 1) + R(19, 3, 10, 6, 1.6) + R(19, 39, 10, 6, 1.6) + L('M20 11.500H28M20 36.500H28', 1.5, 1) + C(24, 18, 1.5, 1) + C(24, 24, 1.5, 1) + C(24, 30, 1.5, 1)
I['cp'] = rot(-45, _bat) + over(rot(45, _bat), 2.6)
# main areas
I['realm'] = P('M24 3L45 14V17H3V14z') + C(24, 11.500, 2.2, 1) + ''.join(R(x, 19.500, 5, 17) for x in (6, 16.300, 26.700, 37)) + R(5, 38, 38, 3) + R(2.500, 42, 43, 3.4)
I['focus'] = O(24, 24, 17, 2.2) + over(rot(45, P(star(4, 14, 4, 24, 24))), 2) + over(P(star(4, 23.500, 5, 24, 24)), 2.4) + L('M24 24L27.500 20.500M24 24V3M24 24H45M24 24L20.500 27.500', 0, 1) + C(24, 24, 2.400, 1)
I['research'] = P('M15 3L23 1L28 19L20 21z') + L('M29 8.500C42 13 43 32 29 38.500', 4.4) + P('M8 40H40Q42 45 40 45H8Q6 45 8 40z') + R(20, 23.500, 9.500, 3.6, 1, 0) + R(9, 30.500, 21, 3.6, 1) + R(21.500, 34, 5, 6)
_ham = P('M10 5H31C36 5 39 8 40 14H30V17H10z') + R(18.500, 17, 6.500, 29, 1.500) + L('M17 17.800H27', 1.4, 1)
I['build'] = rot(45, P('M24 2A8.500 8.500 0 0 1 28.500 17.500V41A4.500 4.500 0 0 1 19.500 41V17.500A8.500 8.500 0 0 1 24 2z'), P('M20.500 0H27.500V9L24 12L20.500 9z', 1), C(24, 40, 1.700, 1)) + over(rot(-45, T('translate(3 0)', _ham)), 2.6)
I['recruit'] = T('translate(-5 0)', C(24, 19.500, 7.500), P('M24 4C32 4 35.500 9 35.500 16L38 18.500H10L12.500 16C12.500 9 16 4 24 4z'), P('M8 44C8 34 13 29.500 24 29.500S40 34 40 44z')) + over(P('M36.500 26H41.500V32.500H48V37.500H41.500V44H36.500V37.500H30V32.500H36.500z'), 3.4)
I['plans'] = P('M3 9L16 5L31 9L45 5V39L31 43L16 39L3 43z') + L('M16 5V39M31 9V43', 1.300, 1) + L('M10 34C12 24 20 27 28 19', 5, 1, 'butt') + P('M22.500 12.500L39 10L35 26z', 1) + C(10, 34, 3.600, 1)
I['space'] = rot(40, P('M24 0C32 7 33.500 18 32 31H16C14.500 18 16 7 24 0z'), P('M14.500 20L7 31V40L15 34z'), P('M33.500 20L41 31V40L33 34z'), R(18, 32.500, 12, 3.400), P('M19.500 37.500H28.500L24 48z'), C(24, 16, 3.800, 1))
I['nations'] = globe() + L('M24 4V44M4 24H44', 1.700, 1) + '<ellipse cx="24" cy="24" rx="10" ry="20" fill="none" stroke="#000" stroke-width="1.7"/>' + L('M7.500 13.500Q24 20 40.500 13.500M7.500 34.500Q24 28 40.500 34.500', 1.700, 1)
I['spies'] = P('M15 4Q19 6.500 24 5Q29 6.500 33 4Q36 10 37 18.500H11Q12 10 15 4z') + E(24, 21.500, 22, 3.400) + L('M11.500 17H36.500', 1.500, 1) + P('M9 28C14 26 19 27 21.500 29H26.500C29 27 34 26 39 28C39 36 36 39 32.500 39C28 39 26 35 25.500 32H22.500C22 35 20 39 15.500 39C12 39 9 36 9 28z') + P('M16 41.500H32L28 46.500H20z')
I['powers'] = rot(40, R(22, 17, 4, 31, 1.500), over(C(24, 11, 8), 2), L('M13 12A11 11 0 0 0 35 12', 2.800), x=24, y=24) + spark(8, 10, 10) + spark(5.500, 21.500, 3.500 + 2, .2) + spark(6, 41, 32)
I['story'] = P('M12 5H37C41 5 44 7.500 44 11.500V15H36V36H15V11C15 7 13.500 5 12 5z') + P('M12 5C8 5 5 7.500 5 11.500V15H12.500V11C12.500 9 12.500 7 12 5z') + P('M4 38.500H32V40C32 42.500 33 44 35 44H9C6 44 4 42 4 38.500z') + P('M38.500 38.500V17.500H36V38C36 40 35.500 42 34.500 44C37.500 44 38.500 41 38.500 38.500z') + L('M20 13H31M20 19.500H31M20 26H31M20 32H27', 1.800, 1)
I['ledger'] = R(4, 3.500, 4, 41, 1) + R(4, 40.500, 41, 4, 1) + R(12, 25, 7, 13) + R(22, 17, 7, 21) + R(32, 7, 7, 31) 
I['maps'] = P('M3 11L16 6V38L3 43z') + P('M18 6L30 11V43L18 38z') + P('M32 11L45 6V38L32 43z') + over(P('M24 34C17 24 15.500 21 15.500 17A8.500 8.500 0 0 1 32.500 17C32.500 21 31 24 24 34z'), 3.600) + C(24, 17, 3.300, 1)
I['menu'] = R(5, 9, 38, 5, 2) + R(5, 21.500, 38, 5, 2) + R(5, 34, 38, 5, 2)
# alerts and actions
I['battle'] = swords()
I['offer'] = R(3, 9, 42, 30, 2) + L('M4 11L24 27L44 11', 2, 1) + L('M4 38L17 24M44 38L31 24', 1.600, 1)
I['ultimatum'] = P('M7 11H41V46H7z') + L('M12 40H36', 1.800, 1) + L('M12 34H36', 1.800, 1) + over(P('M20.500 14H27.500V28L24 35L20.500 28z') + R(14, 10, 20, 4, 1.500) + R(21.500, 2, 5, 9, 1.500), 3.200)
I['nuke'] = trefoil(22)
I['crisis'] = P('M20.500 5.500Q24 0 27.500 5.500L46 38Q48 43.500 42 43.500H6Q0 43.500 2 38z') + P('M21 15H27L26 30H22z', 1) + C(24, 36, 2.900, 1)
I['quest'] = P('M11 4H37C37 17 34 25 27 27V34C27 37 34 37 35 43H13C14 37 21 37 21 34V27C14 25 11 17 11 4z') + both(L('M11 8H4C4 17 8 20 13 20', 3)) + P(star(5, 7, 2.900, 24, 14), 1)
I['event'] = P('M24 3A3.500 3.500 0 0 1 27.500 6.500C35 8 38 14 38 21C38 30 40 33 44 37H4C8 33 10 30 10 21C10 14 13 8 20.500 6.500A3.500 3.500 0 0 1 24 3z') + P('M18 39.500H30A6 6 0 0 1 18 39.500z')
I['crossroads'] = R(21.500, 2, 5, 44, 1) + over(P('M10 7H37L44 12.500L37 18H10z'), 2.600) + over(P('M38 22H11L4 27.500L11 33H38z'), 2.600)
I['idle'] = T('translate(-6 4) scale(.92)', FLASK) + over(P('M33 3H46V6.500L38.500 14H46V18H32.500V14.500L40 7H33z'), 3)
I['nofocus'] = O(24, 24, 17, 2.2) + over(P(star(4, 23.500, 5, 24, 24)), 2.4) + over(L('M7 41L41 7', 4), 4)
I['builder'] = P('M4 33C4 20 11 13 18 11.500V25H20.500V8.500Q24 7 27.500 8.500V25H30V11.500C37 13 44 20 44 33z') + R(1.500, 35, 45, 5.500, 2.700)
I['prisoner'] = T('translate(4.800 6) scale(.8)', BUST) + ''.join(over(R(x, 2, 3.600, 44, 1), 3.400) for x in (5, 16.500, 28, 39.500)) + R(2, 2, 44, 4.500, 1) + R(2, 41.500, 44, 4.500, 1)
I['age'] = P('M10 30A14 14 0 0 1 38 30z') + ''.join(rot(a, P('M22.300 12L24 1L25.700 12z'), y=30) for a in (-78, -52, -26, 0, 26, 52, 78)) + R(2, 32.500, 44, 3.400, 1) + R(8, 38, 32, 3.400, 1) + R(15, 43, 18, 3, 1)
I['supply'] = R(3, 4, 42, 40, 2) + R(9.500, 10.500, 29, 27, 0, 1) + L('M10 37L38 11', 6.500, 0, 'butt') + both(C(6.300, 7.300, 1.200, 1), C(6.300, 40.700, 1.200, 1)) + L('M9.500 9V39M38.500 9V39', 1.400, 1, 'butt')
I['unrest'] = P('M12 15Q12 11.500 15 11.500T18 15V9Q18 5.500 21 5.500T24 9V8Q24 4.500 27 4.500T30 8V11Q30 8 33 8T36 11.500V25C36 30 34 32 33 34V38H15V34C10 30 8.500 26 9 21C9.200 18.500 12 18 12 15z') + L('M18 15V21M24 10V21M30 11V21', 1.600, 1) + L('M12 22H24Q28 23 25.500 27.500H19', 1.700, 1) + R(12.500, 40, 23, 6, 1)
I['peace'] = P('M2 10C10 9 15 13 19 19C20 11 25 4 34 1C32 7 33 11 34.500 15C38 13.500 42 14 43.500 16.500L47 19L43.500 20.500C42 30 34 36 24 35.500L16 45L13 36L5 37C10 33 13 30 14 26C9 23 5 18 2 10z') + C(40, 17.800, 1.100, 1) + L('M19 19C22 23 27 24 32 22', 1.500, 1)
I['vote'] = R(5, 25, 38, 20, 1.500) + R(2.500, 20, 43, 5.500, 1.500) + L('M6 26.800H42', 1.400, 1) + R(13, 21.600, 22, 2.200, 0, 1) + over(P('M15 2H33V22H15z'), 0) + L('M19 11L23 15L29.500 7', 2.600, 1)
I['trait'] = head() + P(star(5, 9.500, 4, 21, 18.500), 1)
I['doctrine'] = books() + over(T('translate(6.700 -1) scale(.72 .8)', SWORD), 3.200)
# the twelve paths
I['p0'] = P('M2 23H13V21H45V25C37 26 32 29 31 34V37H38V44H12V37H19V34C16 32 4 32 2 23z') + rot(-20, R(14, 3, 12, 9, 1), R(26, 5.500, 17, 4, 1.500), x=24, y=10)
I['p1'] = P('M12 46L9 14C10 6 17 2 25 2C34 2 39 8 39.500 15L37 46z') + L('M24 9V40M24 11L32 18L24 24L16 31L24 38', 2.600, 1, 'butt')
I['p2'] = P('M21.500 46C22.500 38 22 34 20 30H28C26 34 25.500 38 27 46z') + C(24, 14, 12) + C(13, 22, 9.500) + C(35, 22, 9.500) + C(24, 23, 9) + L('M24 38V18M24 28L17 21M24 25L31 18', 1.900, 1)
I['p3'] = both(P('M22 42C10 40 9 30 11 22C12 15 9 12 4 12C3 5 11 1 16 6C20 11 17 18 16 25C15.500 31 18 34 22 35z')) + R(12, 11, 24, 3.400, 1) + ''.join(R(x, 13, 1.800, 23) for x in (19, 23.100, 27.200)) + R(18, 35, 12, 11, 2)
I['p4'] = T('translate(9.600 9) scale(.6)', P(FLAME)) + ''.join(rot(a, P('M22.600 9L24 0L25.400 9z'), y=23) for a in (-90, -60, -30, 0, 30, 60, 90)) + P('M8 33H40L35 39H13z') + R(20, 39, 8, 4) + R(12, 42.500, 24, 4, 1)
I['p5'] = P('M24 1C37 4 41 17 41 29C41 37 44 42 46 46H2C4 42 7 37 7 29C7 17 11 4 24 1z') + P('M24 10C31 13 33 21 32 28C31 34 28 37 24 39C20 37 17 34 16 28C15 21 17 13 24 10z', 1) + P('M17.500 24L22.500 26.500L18.500 28.500z') + P('M30.500 24L25.500 26.500L29.500 28.500z')
I['p6'] = R(10, 10, 28, 28, 2) + ''.join(R(x, y, 3, 6) + T('matrix(0 1 1 0 0 0)', R(x, y, 3, 6)) for x in (13.500, 22.500, 31.500) for y in (2, 40)) + R(15, 15, 18, 18, 1, 1) + R(18, 18, 12, 12, 1)
I['p7'] = P(cog(9, 23, 18)) + P('M7 24Q24 7 41 24Q24 41 7 24z', 1) + C(24, 24, 8) + C(24, 24, 3.600, 1)
I['p8'] = R(22, 12, 4, 25) + P('M24 0L29 9H26V16H22V9H19z') + both(L('M24 21C14 21 12 17 12 10', 3.600), P('M12 2L16.500 11H7.500z')) + L('M3 40Q8 35.500 13.500 40T24 40T34.500 40T45 40', 3) + L('M10 46Q14 42.500 19 46', 0, 0)
I['p9'] = L('M3 18H29C38 18 38 5 29.500 5C25 5 23.500 8.500 25 11', 4.200) + L('M3 26H38C48 26 47 40 38.500 39C34.500 38.500 33.500 35.500 35 33', 4.200) + L('M8 34H23C31 34 30 45 23.500 44.500C20.500 44 19.500 42 20.500 40', 4.200)
I['p10'] = C(24, 24, 22) + O(24, 24, 18, 1.700, 1) + P(star(5, 13, 5.200, 24, 24.500), 1)
I['p11'] = R(8, 2, 32, 5, 1.500) + R(8, 41, 32, 5, 1.500) + P('M12 9H36C36 18 28 21 27 24C28 27 36 30 36 39H12C12 30 20 27 21 24C20 21 12 18 12 9z') + P('M16 12.500H32C31 14.500 30.500 15.500 29.500 16.500H18.500C17.500 15.500 17 14.500 16 12.500z', 1) + P('M23.200 24H24.800V31C28 32 31 34 32 36H16C17 34 20 32 23.200 31z', 1)
# orders and troops
I['attack'] = O(24, 24, 15.500, 3.400) + ''.join(rot(a, R(22.200, 1.500, 3.600, 13, 1)) for a in (0, 90, 180, 270)) + C(24, 24, 4)
I['hold'] = P('M12 24V11Q12 8.500 14.500 8.500T17 11V6Q17 3.500 19.500 3.500T22 6V4Q22 1.500 24.500 1.500T27 4V7Q27 4.500 29.500 4.500T32 7V27L36.500 21.500Q39 19 41.500 21Q43 23 41.500 25.500L34 39C32 43.500 29 46 24 46C16 46 12 41 12 33z') + L('M17 11V23M22 7V22M27 7V23', 1.700, 1)
I['move'] = P('M28 7L46 24L28 41V31H16V17H28z') + R(9, 17, 4.500, 14) + R(2.500, 17, 4, 14)
I['dig'] = rot(40, L('M17.500 3.500H30.500', 4.400), R(22, 3, 4, 25), P('M14 26H34V35C34 42 28 45 24 48C20 45 14 42 14 35z'), L('M24 29V39', 1.700, 1))
I['star'] = P(star(5, 23, 9.500, 24, 26))
I['skull'] = P('M24 2C36 2 43 10 43 20C43 26 41 29 38 32V37H33V45H15V37H10V32C7 29 5 26 5 20C5 10 12 2 24 2z') + both(P('M10.500 20C11 16 19 16.500 21 20.500C22 26 18.500 28 15 27.500C11.500 27 10 24 10.500 20z', 1)) + P('M24 27L27.500 33H20.500z', 1) + L('M20 38.500V45M24 38.500V45M28 38.500V45', 1.500, 1, 'butt')
I['shield'] = P(SHIELD) + P('M24 8C28 10.500 32 11.500 36.500 12C37 24 33.500 33.500 24 40z', 1) + P('M24 11C27 13 30.500 14 34 14.300C34 24 31 31.500 24 37z', 0) 
I['speed'] = P('M4 6H15L27 24L15 42H4L16 24z') + P('M23 6H34L46 24L34 42H23L35 24z')
I['gun'] = P('M2 16L31 9.500V7.500L36 6.500L38 17L33 18V16.500L20 26H7Q2 23 2 16z').replace('M2 16', 'M3 17') + over(C(18, 32, 11.500), 3) + C(18, 32, 7.500, 1) + rot(0, L('M18 24V40M10 32H26M12.500 26.500L23.500 37.500M23.500 26.500L12.500 37.500', 2)) + C(18, 32, 2.800) + P('M29 31L46 41.500V45H41L26 37z')
I['horse'] = P('M22 1L25 7C36 10 41 20 41 30C41 37 40 41 41 46H16C16 38 20 34 23 29C19 31 15 30 13.500 31C12 33 10 36 7.500 35L3.500 30C4 24 10 19 11.500 13C12.500 10 15 8 18 7z') + C(18, 15.500, 1.900, 1) + L('M27 13C33 17 35 25 34.500 34', 1.800, 1)
I['foot'] = P('M13 2H29V22C31 27 44 27 45 36V39H13Q9 34 11 28C13 22 13 12 13 2z') + P('M12 41H45V45.500H28V43.500H22V45.500H12z') + L('M13 8H29M29 15H22M29.500 21.500L23 23.500', 1.800, 1)
I['support'] = R(4, 11, 40, 33, 4) + L('M17 11V7Q17 4 20 4H28Q31 4 31 7V11', 3.400) + P('M20.500 18H27.500V24H33.500V31H27.500V37H20.500V31H14.500V24H20.500z', 1)
# places and controls
I['planet'] = C(24, 24, 21) + P('M9 14C14 7 22 6 25 9C25 13 20 13 19 17C18 21 12 19 9.500 22C7 20 7.500 17 9 14z', 1) + P('M22 23C27 21 33 24 33 28C32 33 28 35 26 40C23 38 24 34 22 31C20 28 20 25 22 23z', 1) + P('M34 11C38 13 41 17 41.500 21C38 22 35 19 34.500 16z', 1)
I['galaxy'] = C(24, 24, 14) + over('<path d="M37 12.500C44 10.500 47.500 11.500 47 14.500C45.500 21 30 31 18 35.500C8 39 1.500 39 1 35.500C1 33 4 29.500 9.500 25.500C7.500 29 7 31 8.500 31.500C12 32.500 21 29 29 24C36 19.500 40.500 15.500 40 14C39.700 13 38.500 12.700 37 12.500z" fill="#fff"/>', 2.200)
I['forces'] = T('translate(0 -1)', swords()) + over(T('translate(9.600 14.500) scale(.6)', P(SHIELD)), 3) + P(star(5, 5.500, 2.300, 24, 27.500), 1)
I['more'] = ''.join(R(x, y, 16, 16, 2) for x in (6, 26) for y in (6, 26))
I['housing'] = P('M24 4L46 24L43 27.500L24 10.500L5 27.500L2 24z') + P('M9 27L24 13.800L39 27V44H28.500V32H19.500V44H9z') + R(34, 6, 5, 9)
I['garrison'] = P('M8 3H15V8H20.500V3H27.500V8H33V3H40V15L36 19V38H40V45H8V38H12V19L8 15z') + P('M20 45V35A4 4 0 0 1 28 35V45z', 1) + R(22.500, 20, 3, 8, 1.500, 1)
I['territory'] = L('M12 9L19 11L25 5L33 8L34 14L42 17L44 25L38 30L37 37L28 38L23 44L14 40L13 33L5 30L7 21L4 15z', 3) + C(24, 24, 3.400)
I['settlement'] = P('M12 22C12 14 17 9.500 22.500 8.500V2H25.500V8.500C31 9.500 36 14 36 22z') + R(9.500, 23.500, 29, 3) + ''.join(R(x, 28, 3.500, 12) for x in (12, 18.700, 25.800, 32.500)) + P('M1 30H9V40H1z') + P('M39 30H47V40H39z') + R(1, 41.500, 46, 4, 1)
I['port'] = P('M19 15H29L33 40H15z') + L('M18 22.500H30M16.800 31H31.200', 2.400, 1, 'butt') + R(16, 12, 16, 3) + R(19, 5, 10, 6) + P('M24 0L31 5H17z') + P('M34 6L47 2V14L34 10z') + P('M14 6L1 2V14L14 10z') + L('M2 44Q7.500 40 13 44T24 44T35 44T46 44', 3.200)
I['anchor'] = O(24, 7, 4.200, 3) + R(22.200, 11, 3.600, 33) + R(13, 15.500, 22, 3.800, 1.500) + L('M6.500 29C8 39 15 43.500 24 44C33 43.500 40 39 41.500 29', 4) + both(P('M5 22L13 32L2 33z'))
I['farm'] = P('M2 25V15L12 7L22 15V25z') + P('M9 25V17H15V25z', 1) + P('M26 25V8A6 6 0 0 1 38 8V25z') + L('M26 12H38', 1.500, 1) + P('M1 28H47V31.500Q24 27.500 1 34z') + L('M1 38.500Q24 31 47 35.500M1 45Q24 36 47 41M13 46.500Q30 41 47 46', 2.800)
_pick = P('M4 15C14 3 34 3 44 15C33 9.500 29 9.800 28.500 10V15H19.500V10C19 9.800 15 9.500 4 15z') + R(21.500, 12, 5, 35, 1.500)
I['mine'] = rot(-42, _pick) + over(rot(42, _pick), 2.400)
I['diplomacy'] = P('M1 14L9 9.500L17 26.500L9 31z') + P('M47 14L39 9.500L31 26.500L39 31z') + P('M12.500 12.500L20 13L24 11.500L36 12.500L33 26L38 31C39.500 34 37 35.500 35.500 35C35.500 37.500 33 38.500 31.500 37.500C31 40 28.500 41 26.500 39.500C25 41.500 22.500 41.500 21 40L12.500 31.500L17 27z') + L('M25 12.500L18 19.500C17.500 24 22 24 24 21.500L27 20.500L38 31.500', 1.900, 1) + L('M35 35L28 28.500M31 38L24.500 31.500M26 39.500L21 35', 1.700, 1) + L('M10 9L18.300 27M38 9L29.700 27', 2, 1)
I['leaf'] = P('M44 3C46 25 38 40 20 38C15 37.500 12 35 11 31C7 14 24 6 44 3z') + L('M36 11C24 17 14 28 7 44', 2.200, 1) + L('M12.500 34L7 45', 3.400) + L('M27 17V25M20.500 23.500L21 31M29 21.500H36M22 28.500H31', 1.400, 1)
I['fleet'] = P('M1 30H47L41 41H8z') + P('M7 28L9 23H16V19H20V12H23V4H25.500V12H28V17H33V23H42V28z') + L('M33 20.500H45', 2.400) + L('M10 34.500H40', 1.500, 1) + L('M3 45.500H44', 1.800)
I['back'] = P('M22 6V17H45V31H22V42L3 24z')
I['close'] = L('M9 9L39 39M39 9L9 39', 5.600, 0, 'butt')
I['chevron'] = L('M16 7L33 24L16 41', 6, 0, 'butt')
I['search'] = O(20, 20, 14, 5) + L('M31 31L42 42', 7)
I['gear'] = P(cog(8, 22.500, 16.500)) + C(24, 24, 7.500, 1)
I['play'] = P('M11 5L41 24L11 43z')
I['pause'] = R(10, 6, 10, 36, 1) + R(28, 6, 10, 36, 1)
I['zoomin'] = R(6, 21, 36, 6, 1) + R(21, 6, 6, 36, 1)
I['zoomout'] = R(6, 21, 36, 6, 1)
I['up'] = P('M24 7L44 40H4z')
I['down'] = P('M24 41L44 8H4z')
I['check'] = L('M6 26L18 38L42 11', 7, 0, 'butt')
I['lock'] = L('M14 22V15A10 10 0 0 1 34 15V22', 5) + R(7, 21, 34, 24, 3) + C(24, 31, 3.600, 1) + R(22.400, 31, 3.200, 8, 1, 1)
I['laurel'] = laurel()

# --- light: ivory falling to bronze, unless the icon has its own colour
TONE = dict(fo=('#f0d58a', '#c08a35'), ma=('#e3e5e3', '#8b9294'), cr=('#f6d98c', '#bd8432'), en=('#ffdc7c', '#e3942a'), ex=('#bdeefa', '#3f9fc4'), inf=('#f1c9a4', '#b9714a'), sci=('#b9ebe0', '#3f9f93'), ae=('#cdd3fb', '#7280cf'), up=('#a5dd8c', '#69a955'), down=('#f0897a', '#c44838'))
IVORY = ('#f7ecd2', '#cba56a')
hexa = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
COLS = 10
def draw(name, px):
    k = 6; n = px * k; pad = 3 # the grid keeps a little air inside the cell so neighbours never bleed
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-pad} {-pad} {48 + 2 * pad} {48 + 2 * pad}"><rect x="-9" y="-9" width="70" height="70" fill="#000"/>{I[name]}</svg>'
    m = Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_string=svg, width=n, height=n)))).convert('L'); a = np.asarray(m, float) / 255
    # relief: a narrow bevel along every edge, lit from the upper left
    h = np.asarray(m.filter(ImageFilter.GaussianBlur(n * .012)), float) / 255; gy, gx = np.gradient(h); s = n * .012 * 2.5
    lit = np.clip((gx * .55 + gy) * s, -1, 1) * a
    t, b = map(hexa, TONE.get(name, IVORY)); y = np.linspace(-.08, 1.08, n)[:, None, None]; y = np.clip(y, 0, 1); col = t * (1 - y) + b * y
    f = .55 if px >= 100 else .3 # small sizes stay flatter, so they read as one clean shape
    col = np.clip(col * (1 + lit[..., None] * np.where(lit[..., None] > 0, f * .5, f)), 0, 1)
    sm = lambda q: q.reshape(px, k, px, k, -1).mean((1, 3))
    A = sm(a[..., None]); c = sm(col * a[..., None]) / np.maximum(A, 1e-4)
    c = np.where(A > 1e-3, c, t * .5 + b * .5)
    return (np.concatenate([c, A], 2) * 255 + .5).astype('uint8')
def icons():
    names = list(I); rows = math.ceil(len(names) / COLS)
    for px in (48, 80, 144):
        S = np.zeros((rows * px, COLS * px, 4), 'uint8')
        for i, n in enumerate(names): y, x = i // COLS * px, i % COLS * px; S[y:y + px, x:x + px] = draw(n, px)
        Image.fromarray(S).save(os.path.join(OUT, f'icons{px}.webp'), quality=88, alpha_quality=100, method=6, exact=False)
    css = '\n'.join(' '.join(f'.ico-{n}{{--x:{i % COLS};--y:{i // COLS}}}' for i, n in enumerate(names) if i // 5 == r) for r in range(math.ceil(len(names) / 5)))
    if os.path.exists(CSS):
        s = open(CSS).read(); s = re.sub(r'(/\* icons:.*?\*/\n).*?(\n/\* end icons \*/)', lambda m: m[1] + css + m[2], s, flags=re.S); open(CSS, 'w').write(s)
    print(len(names), 'icons')

# --- plates: 9-slice images drawn at twice their size. Everything between the slices is even along its edge, so nothing visibly stretches.
def noise(n, lo, hi, seed): # tiles on every side, because it is made of whole waves
    r = np.random.default_rng(seed); f = np.fft.fftfreq(n) * n; q = np.hypot(f[:, None], f[None]); z = np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * ((q > lo) & (q < hi)) / np.maximum(q, 1)).real; return z / z.std()
def plate(name, n, sl, cut, face, line, tex=0, notch=False, glow=0, ticks=0, alpha=1, brushed=0, vig=0, tile=False):
    # n: size, sl: slice, cut: corner, all in CSS pixels. face: colours from top to bottom, line: hairline (lit, shaded)
    k = 8; N = n * k; g = (np.arange(N) + .5) / k; X, Y = np.meshgrid(g, g); ex = np.minimum(X, n - X); ey = np.minimum(Y, n - Y); edge = np.minimum(ex, ey)
    d = np.minimum(edge, np.hypot(ex, ey) - cut) if notch else np.minimum(edge, (ex + ey - cut) / 2 ** .5) # distance inwards from the rim
    t = (np.where(Y < sl, Y / sl / 2, np.where(Y > n - sl, 1 - (n - Y) / sl / 2, .5)) if tile else Y / n)[..., None]; cs = np.stack([hexa(c) for c in face]); p = np.linspace(0, 1, len(cs)); col = np.concatenate([np.interp(t, p, cs[:, i]) for i in range(3)], 2)
    if tex: q = noise((n - 2 * sl) * 2, 1, 40, 7); iy, ix = ((Y - sl) * 2).astype(int) % len(q), ((X - sl) * 2).astype(int) % len(q); col = col * (1 + tex * np.clip(q[iy, ix], -2.5, 2.5))[..., None]
    if brushed: r = np.random.default_rng(3).standard_normal(n * 2); r = np.convolve(r, [.25, .5, .25], 'same'); col = col * (1 + brushed * r[(Y * 2).astype(int)])[..., None]
    if vig: col = col * (1 - vig * np.exp(-np.maximum(d - 1.5, 0) / 6))[..., None]
    if glow: col = col + hexa('#b98a45') * (glow * np.exp(-np.maximum(d - 1.5, 0) / 5))[..., None]
    band = lambda a, b: ((d >= a) & (d < b))[..., None]; put = lambda c, m, w: c * (1 - m * w) + hexa(w_col) * m * w
    lit = np.clip(.62 + .38 * (1 - t[..., 0]) + .1 * ((n - X) / n - .5), 0, 1)[..., None] # the light comes from above
    if cut: corner = np.exp(-(np.maximum(ex, ey) / (sl * .5)) ** 2)[..., None]; lit = np.clip(lit + corner * .35, 0, 1.15)
    ln = hexa(line[1]) * (1 - lit) + hexa(line[0]) * lit
    w_col = '#050607'; col = put(col, band(-1, 1), .9); col = np.where(band(1, 2), ln, col); w_col = '#020303'; col = put(col, band(2, 3), .55); w_col = '#fff4dc'; top = (Y < n / 2)[..., None]; col = put(col, band(3, 4) * top, .07)
    if ticks: # a second hairline that only shows at the corners
        a = np.exp(-(np.maximum(ex, ey) / (sl * .62)) ** 4)[..., None]; w_col = line[1]; col = put(col, band(5, 6) * a, ticks)
    A = np.where(d < 0, 0, np.where(d < 1, .75, np.where(d < 2, 1, alpha)))[..., None]
    sm = lambda q: q.reshape(n * 2, k // 2, n * 2, k // 2, -1).mean((1, 3)); a = sm(A); c = sm(np.clip(col, 0, 1) * A) / np.maximum(a, 1e-4)
    Image.fromarray((np.clip(np.concatenate([c, a], 2), 0, 1) * 255 + .5).astype('uint8')).save(os.path.join(OUT, name + '.webp'), quality=92, alpha_quality=100, method=6, lossless=not tex) # lossy colour drifts on flat faces
def plates():
    BR = ('#d8b878', '#7d6239')
    plate('plate', 120, 28, 9, ('#1b2023', '#15191b', '#111416'), BR, tex=.04, ticks=.55, alpha=.87, tile=True)
    plate('lite', 60, 14, 5, ('#1b2023', '#14181a'), ('#9a8154', '#57472d'), alpha=.87)
    plate('btn', 48, 12, 5, ('#2e3437', '#22272a', '#1b1f22'), ('#8d7a58', '#4e442f'))
    plate('lit', 48, 12, 5, ('#5b4a2e', '#43361f', '#4c3c22'), ('#f3d596', '#c39850'), glow=.28)
    plate('bronze', 48, 12, 5, ('#ecca8b', '#cfa662', '#b98d4a', '#a67b3b'), ('#fff0c8', '#8a6430'), brushed=.022)
    plate('teal', 112, 24, 7, ('#1c5553', '#154543', '#103634'), ('#e6c98c', '#a07c42'), tex=.05, notch=True, vig=.4, tile=True)
    plate('crimson', 112, 24, 7, ('#6d2428', '#591b1f', '#451418'), ('#e6c98c', '#a07c42'), tex=.05, notch=True, vig=.4, tile=True)
    q = noise(128, 1, 60, 11); A = np.clip(np.abs(q) * 2, 0, 6); T = np.where(q > 0, 255, 0)
    Image.fromarray(np.stack([T, T, T, A], 2).astype('uint8')).save(os.path.join(OUT, 'grain.webp'), quality=40, alpha_quality=60, method=6)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for j in sys.argv[1:] or ['icons', 'plates']: globals()[j]()
