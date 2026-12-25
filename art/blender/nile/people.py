# SPDX-License-Identifier: GPL-3.0-or-later
"""People: real bodies in true proportion, dressed as their time and work asks. A grown man is 0.36 tile
tall (1.65 m). Bones are placed by the pose, their lengths never change, and one skin is drawn over them."""
import math

from . import stage
from .flesh import skin as flesh
from .shapes import ball, box, lathe, mesh, rod, tube

__all__ = ['person', 'HEIGHT', 'gang']

HEIGHT = 0.36

# Lengths as shares of a person's height.
THIGH, SHIN, UPPER, FORE, SPINE = 0.247, 0.246, 0.188, 0.158, 0.30


def _turn(v, a):
    c, s = math.cos(a), math.sin(a)
    return (v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2])


def _bent(a, c, l1, l2, way):
    """The joint between two bones of fixed length that run from a to c, bent towards `way`; and the end
    that is really reached (nearer than c if c is too far)."""
    d = [c[k] - a[k] for k in range(3)]
    n = math.sqrt(sum(v * v for v in d)) or 1e-6
    u = [v / n for v in d]
    far = min(n, (l1 + l2) * 0.998)
    along = (l1 * l1 - l2 * l2 + far * far) / (2 * far)
    out = math.sqrt(max(0.0, l1 * l1 - along * along))
    dot = sum(way[k] * u[k] for k in range(3))
    side = [way[k] - dot * u[k] for k in range(3)]
    m = math.sqrt(sum(v * v for v in side)) or 1e-6
    return tuple(a[k] + u[k] * along + side[k] / m * out for k in range(3)), tuple(a[k] + u[k] * far for k in range(3))


class Figure:
    """Joints are worked out facing east with the feet at (0, 0), then turned and moved into place."""

    def __init__(self, x, y, z, face, size):
        self.x, self.y, self.z, self.a, self.s = x, y, z, face, size * HEIGHT

    def at(self, p):
        q = _turn((p[0] * self.s, p[1] * self.s, p[2] * self.s), self.a)
        return (self.x + q[0], self.y + q[1], self.z + q[2])

    def bone(self, p, q, r1, r2=None):
        return (self.at(p), self.at(q), r1 * self.s, (r1 if r2 is None else r2) * self.s)

    def cover(self, bones, m, soft=0.03, cuts=(), cell=0.0105):
        flesh(bones, m, cell=cell * self.s, soft=soft * self.s, cuts=[(self.at(p), _turn(w, self.a)) for p, w in cuts])

    def egg(self, p, rx, ry, rz, m, n=14):
        """An egg whose long axes follow the figure: rx along the way it faces."""
        if not stage.wanted():
            return
        rows = 9
        v, f = [], []
        for i in range(rows + 1):
            t = math.pi * i / rows
            for k in range(n):
                u = math.tau * k / n
                v.append(self.at((p[0] + rx * math.sin(t) * math.cos(u), p[1] + ry * math.sin(t) * math.sin(u), p[2] - rz * math.cos(t))))
        for i in range(rows):
            for k in range(n):
                a, b = i * n + k, i * n + (k + 1) % n
                f.append((a, b, b + n, a + n))
        mesh(v, f, m, smooth=True, name='body')


def _pose(pose, phase, holds):
    """Where the hips are (forward, up), how far the back leans (degrees), and where feet and hands go."""
    t = phase * math.tau
    hips, lean = (0.0, 0.527), 3
    feet, knees = [(0.015, 0.052, 0), (-0.01, -0.052, 0)], None
    hands = [(0.035, 0.15, 0.475), (0.035, -0.15, 0.475)]
    if pose in ('walk', 'carry', 'yoke'):
        step = math.sin(t) * (0.165 if pose == 'walk' else 0.14)
        feet = [(step, 0.045, max(0, math.cos(t)) * 0.06), (-step, -0.045, max(0, -math.cos(t)) * 0.06)]
        hips, lean = (0.01, 0.522 - abs(step) * 0.10), 5
        hands = [(-step * 0.95 + 0.04, 0.15, 0.49), (step * 0.95 + 0.04, -0.15, 0.49)]
        if pose == 'carry':
            lean = 1
            hands[0] = (0.03, 0.115, 1.03)
        elif pose == 'yoke':
            hands[0] = (0.19, 0.085, 0.83)
    elif pose in ('reach', 'tray'):
        hands = [(0.29, 0.085, 0.62), (0.29, -0.085, 0.62)]
    elif pose == 'up':
        hands = [(0.10, 0.12, 1.10), (0.10, -0.12, 1.10)]
    elif pose == 'bend':
        hips, lean = (-0.11, 0.455), 80
        feet = [(0.045, 0.075, 0), (-0.045, -0.075, 0)]
        hands = [(0.27, 0.06, 0.13), (0.24, -0.06, 0.15)]
    elif pose == 'kneel':
        hips, lean = (-0.10, 0.155), 24
        knees = [(0.115, 0.07, 0.038), (0.115, -0.07, 0.038)]
        feet = [(-0.125, 0.065, 0.0), (-0.125, -0.065, 0.0)]
        hands = [(0.24, 0.07, 0.13), (0.24, -0.07, 0.13)]
    elif pose in ('sit', 'write'):
        hips, lean = (0.0, 0.078), 9
        knees = [(0.145, 0.185, 0.075), (0.145, -0.185, 0.075)]
        feet = [(0.13, -0.04, 0.0), (0.10, 0.04, 0.0)]
        hands = [(0.185, 0.075, 0.165), (0.185, -0.05, 0.175)] if pose == 'write' else [(0.15, 0.155, 0.135), (0.15, -0.155, 0.135)]
    elif pose == 'stool':
        hips, lean = (0.0, 0.255), 14
        knees = [(0.24, 0.065, 0.275), (0.24, -0.065, 0.275)]
        feet = [(0.24, 0.065, 0), (0.24, -0.065, 0)]
        hands = [(0.23, 0.075, 0.35), (0.23, -0.075, 0.35)]
    elif pose == 'pull':
        hips, lean = (-0.03, 0.485), 34
        feet = [(-0.25 + math.sin(t) * 0.05, 0.055, 0), (0.09 - math.sin(t) * 0.05, -0.055, 0)]
        hands = [(0.16, 0.06, 0.60), (0.20, -0.04, 0.63)]
    elif pose == 'row':
        swing = math.sin(t)
        hips, lean = (0.0, 0.175), 16 + 17 * swing
        knees = [(0.215, 0.07, 0.235), (0.215, -0.07, 0.235)]
        feet = [(0.34, 0.07, 0.02), (0.34, -0.07, 0.02)]
        hands = [(0.29 + 0.11 * swing, 0.06, 0.37), (0.29 + 0.11 * swing, -0.06, 0.37)]
    elif pose == 'strike':
        hips, lean = (0.0, 0.515), 10
        feet = [(0.11, 0.06, 0), (-0.09, -0.06, 0)]
        hands = [(0.13, 0.13, 1.03), (0.25, -0.07, 0.55)]
    if holds in ('hoe', 'staff') and pose in ('stand', 'walk'):
        hands[0] = (0.17, 0.13, 0.60)
    return hips, lean, feet, knees, hands


def person(x, y, pose='stand', face='e', skin=None, woman=False, wear=None, hair=None, holds=None, size=1.0, z=0.0, phase=0.0, sash=None, cloth='linen', who=None):
    """A figure with its feet at (x, y).

    pose   stand, walk (use phase 0..1), reach (arms forward), up (arms raised), bend (stooping to the ground),
           kneel, sit (on the ground, legs folded), stool (sitting at knee height), carry (load on the head),
           yoke (a pole across the shoulder with a load at each end), pull (leaning on a rope), row, write (sitting with
           a board on the lap), strike (an arm raised with a tool)
    face   'e', 'w', 's', 'n' or an angle in degrees (0 east, 90 south)
    wear   'kilt' (men, by default), 'long' (long kilt of an official), 'dress' (women, by default), 'loin', 'priest' (long robe, shaven), 'none' (small children)
    hair   'short', 'wig', 'long' (women, by default), 'none', 'cloth' (head cloth)
    holds  'basket', 'jar', 'hoe', 'sickle', 'staff', 'adze', 'scroll', 'bricks', 'tray', 'net', 'reeds', 'sack', 'grain'
    who    kind of person for the living figure that will stand here (living-town.md); found from the dress if left out
    """
    if not stage.wanted():
        return
    chance = stage.rng(f'person{x:.3f}{y:.3f}{pose}')
    tone = skin if isinstance(skin, str) else f'skin{chance.randrange(4) if skin is None else skin}'
    wear = wear or ('dress' if woman else 'kilt')
    hair = hair or ('long' if woman else ('none' if wear == 'priest' else 'short'))
    turn = {'e': 0, 's': 90, 'w': 180, 'n': 270}.get(face, face if isinstance(face, (int, float)) else 0)
    if who is None:
        who = ('lady' if hair == 'wig' else 'girl' if size < 0.8 else 'woman') if woman else 'boy' if size < 0.8 else {'loin': 'worker', 'long': 'official', 'priest': 'priest'}.get(wear, 'man')
    if stage.place(x, y, z, turn, pose, who, holds):
        return
    angle = math.radians(turn)
    b = Figure(x, y, z, angle, size * (0.94 if woman else 1.0))

    (hx, hz), lean, feet, knees, hands = _pose(pose, phase, holds)
    # The back is a gentle curve: hips, waist, foot of the neck.
    a1, a2, a3 = math.radians(lean * 0.72), math.radians(lean * 1.18), math.radians(lean * 0.75)
    waist = (hx + 0.125 * math.sin(a1), 0, hz + 0.125 * math.cos(a1))
    neck = (waist[0] + 0.178 * math.sin(a2), 0, waist[2] + 0.178 * math.cos(a2))
    chest = tuple(waist[k] + (neck[k] - waist[k]) * 0.62 for k in range(3))
    head = (neck[0] + 0.098 * math.sin(a3) + 0.014 * math.cos(a3), 0, neck[2] + 0.098 * math.cos(a3))
    wide, hip_w = (0.092, 0.050) if woman else (0.104, 0.044)

    body, low, high = [], [], []
    # ------------------------------------------------ legs
    legs = []
    for i, foot in enumerate(feet):
        q = 1 if i == 0 else -1
        h = (hx, q * (hip_w + 0.004), hz)
        ankle = (foot[0], foot[1], foot[2] + 0.036)
        if knees:
            k = knees[i]
        else:
            k, ankle = _bent(h, ankle, THIGH, SHIN, (1, q * 0.12, 0.15))
        calf = tuple(k[j] + (ankle[j] - k[j]) * 0.32 for j in range(3))
        calf = (calf[0] - 0.008, calf[1], calf[2])
        body += [b.bone(h, k, 0.054, 0.035), b.bone(k, calf, 0.034, 0.035), b.bone(calf, ankle, 0.035, 0.020)]
        toe = (ankle[0] + 0.082, ankle[1] + q * 0.012, foot[2] + 0.013) if not (pose == 'kneel') else (ankle[0] - 0.05, ankle[1], 0.014)
        body.append(b.bone((ankle[0] - 0.018, ankle[1], foot[2] + 0.021), toe, 0.021, 0.013))
        legs.append((h, k, ankle))

    # ------------------------------------------------ trunk, neck, head
    for q in (1, -1):
        low.append(b.bone((hx, q * hip_w, hz + 0.012), (waist[0], q * 0.030, waist[2]), 0.060 if woman else 0.056, 0.047 if woman else 0.050))
        high.append(b.bone((waist[0], q * 0.030, waist[2]), (chest[0], q * 0.044, chest[2]), 0.047 if woman else 0.050, 0.056 if woman else 0.060))
        high.append(b.bone((chest[0], q * 0.044, chest[2]), (neck[0], q * 0.05, neck[2] - 0.022), 0.056 if woman else 0.060, 0.036))
        if woman:
            high.append(b.bone((chest[0] + 0.036, q * 0.036, chest[2] - 0.004), (chest[0] + 0.044, q * 0.037, chest[2] - 0.012), 0.029))
    body += low + high
    body.append(b.bone((neck[0], 0, neck[2] - 0.01), (head[0] - 0.012, 0, head[2] - 0.03), 0.036, 0.031))
    body.append(b.bone((head[0] - 0.014, 0, head[2] + 0.021), (head[0] + 0.010, 0, head[2] + 0.021), 0.047))
    body.append(b.bone((head[0] + 0.006, 0, head[2] - 0.012), (head[0] + 0.024, 0, head[2] - 0.038), 0.040, 0.027))

    # ------------------------------------------------ arms
    for i, hand in enumerate(hands):
        q = 1 if i == 0 else -1
        s = (neck[0] - 0.004, q * wide, neck[2] - 0.028)
        elbow, wrist = _bent(s, hand, UPPER, FORE, (-0.55, q * 0.55, -0.62))
        hands[i] = wrist
        d = [wrist[k] - elbow[k] for k in range(3)]
        n = math.sqrt(sum(v * v for v in d))
        tip = tuple(wrist[k] + d[k] / n * 0.052 for k in range(3))
        body += [b.bone((neck[0], q * 0.045, neck[2] - 0.012), s, 0.032, 0.036), b.bone(s, elbow, 0.035, 0.024), b.bone(elbow, wrist, 0.026, 0.017), b.bone(wrist, tip, 0.018, 0.012)]
    b.cover(body, tone, soft=0.018)

    # ------------------------------------------------ clothes: a looser skin over hips and legs, cut at the hem
    def skirt(share, room, hem=None):
        parts = [(p, q, r1 + 0.010 * b.s, r2 + 0.010 * b.s) for p, q, r1, r2 in low]
        for h, k, ankle in legs:
            if share <= 1:
                end = tuple(h[j] + (k[j] - h[j]) * share for j in range(3))
                parts.append(b.bone(h, end, 0.062, room))
            else:
                end = tuple(k[j] + (ankle[j] - k[j]) * (share - 1) for j in range(3))
                parts += [b.bone(h, k, 0.062, room * 0.92), b.bone(k, end, room * 0.92, room)]
        top = (waist[0], 0, waist[2] - 0.055)
        cuts = [(top, (math.sin(a1), 0, math.cos(a1)))]
        if hem is not None:
            cuts.append(((0, 0, hem), (0, 0, -1)))
        return parts, cuts

    upright = pose not in ('kneel', 'sit', 'write', 'stool', 'row')
    if wear in ('kilt', 'loin', 'long', 'priest', 'dress'):
        share, room, hem = {'loin': (0.35, 0.066, None), 'kilt': (0.92, 0.064, 0.315), 'long': (1.75, 0.062, 0.12), 'priest': (1.75, 0.064, 0.10), 'dress': (1.75, 0.058, 0.10)}[wear]
        parts, cuts = skirt(share, room, hem if upright and pose != 'bend' else None)
        if wear in ('dress', 'priest'):
            parts += [(p, q, r1 + 0.009 * b.s, r2 + 0.009 * b.s) for p, q, r1, r2 in high]
            drop = 0.055 if wear == 'dress' else 0.022
            cuts = cuts[1:] + [((neck[0] - drop * math.sin(a2), 0, neck[2] - drop * math.cos(a2)), (math.sin(a2), 0, math.cos(a2)))]
        b.cover(parts, cloth, soft=0.07, cuts=cuts)
    if sash:
        parts = [(p, q, r1 + 0.016 * b.s, r2 + 0.016 * b.s) for p, q, r1, r2 in low]
        up = (math.sin(a1), 0, math.cos(a1))
        b.cover(parts, sash, soft=0.05, cuts=[((waist[0] - 0.05 * up[0], 0, waist[2] - 0.05 * up[2]), up), ((waist[0] - 0.09 * up[0], 0, waist[2] - 0.09 * up[2]), (-up[0], 0, -up[2]))])

    # ------------------------------------------------ hair
    back, crown = head[0] - 0.014, head[2] + 0.021
    if hair == 'short':
        b.cover([b.bone((back - 0.006, 0, crown + 0.008), (back + 0.018, 0, crown + 0.010), 0.050)], 'hair', soft=0.01, cuts=[((head[0] + 0.034, 0, head[2] + 0.02), (0.75, 0, -0.66))])
    elif hair in ('wig', 'long'):
        length = 0.10 if hair == 'wig' else 0.165
        parts = [b.bone((back - 0.004, 0, crown + 0.006), (back + 0.020, 0, crown + 0.008), 0.055)]
        for q in (1, -1):
            parts.append(b.bone((back + 0.004, q * 0.036, crown - 0.01), (back - 0.004, q * (0.050 if hair == 'wig' else 0.046), crown - length), 0.027, 0.024))
        parts.append(b.bone((back - 0.022, 0, crown - 0.01), (back - 0.034, 0, crown - length), 0.036, 0.034))
        b.cover(parts, 'hair', soft=0.02, cuts=[((head[0] + 0.052, 0, head[2] + 0.02), (0.92, 0, -0.38))])
    elif hair == 'cloth':
        b.cover([b.bone((back - 0.006, 0, crown + 0.008), (back + 0.018, 0, crown + 0.010), 0.053), b.bone((back - 0.03, 0, crown - 0.02), (back - 0.04, 0, crown - 0.075), 0.038, 0.026)], 'linen', soft=0.02,
                cuts=[((head[0] + 0.036, 0, head[2] + 0.018), (0.75, 0, -0.66))])

    _hold(b, holds, pose, hands, head, neck, cloth)
    return b


def _hold(b, what, pose, hands, head, neck, cloth):
    if not what and pose not in ('yoke', 'write', 'row', 'pull', 'strike'):
        return
    s = b.s
    left, right = hands[0], hands[1]
    crown = (head[0] - 0.004, 0, head[2] + 0.078)
    if pose == 'yoke':
        a, c = b.at((0.36, 0.085, 0.865)), b.at((-0.36, 0.085, 0.865))
        rod(a, c, 0.018 * s, 'wood')
        for t in (0.33, -0.33):
            p, q = b.at((t, 0.085, 0.865)), b.at((t, 0.085, 0.56))
            rod(p, q, 0.006 * s, 'rope', n=4)
            if what in (None, 'jar'):
                lathe(q[0], q[1], [(0.03 * s, 0), (0.085 * s, 0.06 * s), (0.09 * s, 0.12 * s), (0.045 * s, 0.2 * s), (0.06 * s, 0.23 * s)], 'pot', q[2] - 0.2 * s, n=12)
            else:
                m = {'bricks': 'mudplain', 'grain': 'basket', 'reeds': 'reedgreen'}.get(what, 'basket')
                lathe(q[0], q[1], [(0.07 * s, 0), (0.115 * s, 0.09 * s), (0.11 * s, 0.13 * s), (0.02 * s, 0.17 * s)], m, q[2] - 0.17 * s, n=12)
        return
    if pose == 'carry':
        p = b.at(crown)
        if what in ('basket', 'grain', None):
            lathe(p[0], p[1], [(0.10 * s, 0), (0.17 * s, 0.09 * s), (0.17 * s, 0.13 * s), (0.02 * s, 0.13 * s)], 'basket', p[2] - 0.015 * s, n=16)
            lathe(p[0], p[1], [(0.15 * s, 0), (0.10 * s, 0.06 * s), (0.01 * s, 0.09 * s)], 'grain' if what == 'grain' else 'bread', p[2] + 0.105 * s, n=14)
        elif what == 'jar':
            lathe(p[0], p[1], [(0.04 * s, 0), (0.10 * s, 0.07 * s), (0.115 * s, 0.15 * s), (0.06 * s, 0.25 * s), (0.05 * s, 0.28 * s), (0.075 * s, 0.31 * s)], 'pot', p[2] - 0.01 * s, n=14)
        elif what == 'reeds':
            rod(b.at((crown[0], -0.34, crown[2] + 0.05)), b.at((crown[0], 0.34, crown[2] + 0.05)), 0.075 * s, 'reedgreen', n=10)
        elif what == 'sack':
            q = b.at((crown[0], 0, crown[2] + 0.07))
            ball(*q, 0.13 * s, cloth, rz=0.085 * s, n=12)
        elif what == 'bricks':
            for k in range(3):
                box(p[0] - 0.13 * s, p[1] - 0.07 * s, 0.26 * s, 0.14 * s, 0.06 * s, 'mudplain', z=p[2] + 0.062 * k * s, bevel=0.004)
        elif what == 'tray':
            lathe(p[0], p[1], [(0.19 * s, 0), (0.2 * s, 0.02 * s)], 'reed', p[2] - 0.01 * s, n=16)
            for i in range(5):
                a = i * 1.257
                lathe(p[0] + 0.1 * s * math.cos(a), p[1] + 0.1 * s * math.sin(a), [(0.045 * s, 0), (0.035 * s, 0.05 * s), (0.005 * s, 0.09 * s)], 'bread', p[2] + 0.005 * s, n=8)
        return
    if pose == 'pull':
        rod(b.at((0.24, 0.03, 0.62)), b.at((-0.75, 0.05, 0.42)), 0.011 * s, 'rope', n=5)
        return
    if pose == 'row':
        mid = ((left[0] + right[0]) / 2, 0.02, left[2])
        rod(b.at((mid[0] - 0.05, -0.02, mid[2] + 0.12)), b.at((mid[0] + 0.16, 0.5, mid[2] - 0.5)), 0.013 * s, 'wood', n=6)
        b.egg((mid[0] + 0.18, 0.54, mid[2] - 0.55), 0.05, 0.02, 0.1, 'wood', 8)
        return
    if pose == 'write':
        a = b.at((0.20, -0.02, 0.165))
        box(a[0] - 0.055 * s, a[1] - 0.05 * s, 0.11 * s, 0.1 * s, 0.012 * s, 'white' if what == 'board' else 'papyrus', z=a[2], turn=math.degrees(b.a), bevel=0)
        return
    if pose == 'strike':
        tool = {'adze': 'copper', 'hammer': 'basalt'}.get(what or 'hammer', 'copper')
        rod(b.at((left[0] - 0.02, left[1], left[2] - 0.06)), b.at((left[0] + 0.05, left[1], left[2] + 0.17)), 0.012 * s, 'wood', n=6)
        b.egg((left[0] + 0.09, left[1], left[2] + 0.17), 0.055, 0.025, 0.028, tool, 8)
        return
    if what == 'hoe':
        rod(b.at((left[0] - 0.05, left[1], left[2] - 0.16)), b.at((left[0] + 0.02, left[1], left[2] + 0.5)), 0.013 * s, 'wood', n=6)
        rod(b.at((left[0] + 0.02, left[1], left[2] + 0.5)), b.at((left[0] + 0.19, left[1], left[2] + 0.33)), 0.018 * s, 'woodpale', r2=0.007 * s, n=6)
    elif what == 'staff':
        rod(b.at((left[0] + 0.02, left[1], 0)), b.at((left[0] + 0.02, left[1], 1.12)), 0.013 * s, 'wood', n=6)
    elif what == 'sickle':
        pts = [b.at((left[0] + 0.03 + 0.12 * math.sin(t), left[1], left[2] + 0.13 - 0.12 * math.cos(t))) for t in (0.0, 0.6, 1.2, 1.8, 2.4)]
        tube(pts, 0.012 * s, 'woodpale', n=5)
    elif what == 'scroll':
        rod(b.at((left[0], left[1], left[2] - 0.02)), b.at((left[0] + 0.02, left[1], left[2] + 0.17)), 0.022 * s, 'papyrus', n=8)
    elif what in ('basket', 'grain', 'tray', 'jar', 'sack', 'net', 'reeds', 'bricks'):
        p = b.at(((left[0] + right[0]) / 2 + 0.05, 0, left[2] - 0.03))
        if what == 'jar':
            lathe(p[0], p[1], [(0.03 * s, 0), (0.085 * s, 0.06 * s), (0.095 * s, 0.13 * s), (0.045 * s, 0.21 * s), (0.06 * s, 0.25 * s)], 'pot', p[2] - 0.05 * s, n=12)
        elif what == 'bricks':
            for k in range(2):
                box(p[0] - 0.07 * s, p[1] - 0.12 * s, 0.14 * s, 0.24 * s, 0.055 * s, 'mudplain', z=p[2] + 0.057 * k * s, bevel=0.004)
        elif what == 'reeds':
            rod(b.at((left[0] + 0.02, -0.3, left[2])), b.at((left[0] + 0.02, 0.3, left[2] + 0.05)), 0.055 * s, 'reedgreen', n=9)
        else:
            lathe(p[0], p[1], [(0.085 * s, 0), (0.125 * s, 0.07 * s), (0.12 * s, 0.1 * s), (0.015 * s, 0.13 * s)], 'basket', p[2] - 0.02 * s, n=14)


def gang(x, y, n, face='e', gap=0.17, wear='loin', phase=0.0, size=1.0):
    """A file of men pulling a rope, the last one at (x, y) and the rest ahead of him in the way they face."""
    a = math.radians({'e': 0, 's': 90, 'w': 180, 'n': 270}.get(face, face if isinstance(face, (int, float)) else 0))
    for i in range(n):
        person(x + math.cos(a) * gap * i, y + math.sin(a) * gap * i + (0.035 if i % 2 else -0.035), 'pull', math.degrees(a), wear=wear, phase=(phase + i * 0.5) % 1, size=size)
    if n > 1:
        h = 0.62 * HEIGHT * size
        rod((x - math.cos(a) * 0.3, y - math.sin(a) * 0.3, h * 0.55), (x + math.cos(a) * gap * (n - 0.6), y + math.sin(a) * gap * (n - 0.6), h), 0.0065, 'rope', n=5)
