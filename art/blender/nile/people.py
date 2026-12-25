# SPDX-License-Identifier: GPL-3.0-or-later
"""People, after the painted wooden figures of Egyptian tomb models: plain rounded limbs, white linen,
black hair, skin in warm browns. A grown figure is 0.36 tile tall."""
import math

from . import stage
from .shapes import ball, box, lathe, mesh, rod, tube

__all__ = ['person', 'HEIGHT', 'gang']

HEIGHT = 0.36


def _turn(v, a):
    c, s = math.cos(a), math.sin(a)
    return (v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2])


class Figure:
    """Joints are worked out facing east with the feet at (0, 0), then turned and moved into place."""

    def __init__(self, x, y, z, face, size):
        self.x, self.y, self.z, self.a, self.s = x, y, z, face, size * HEIGHT

    def at(self, p):
        q = _turn((p[0] * self.s, p[1] * self.s, p[2] * self.s), self.a)
        return (self.x + q[0], self.y + q[1], self.z + q[2])

    def limb(self, p, q, r1, r2, m):
        rod(self.at(p), self.at(q), r1 * self.s, m, r2=r2 * self.s, n=9)
        a = self.at(q)
        ball(*a, r2 * self.s * 1.02, m, n=8)
        b = self.at(p)
        ball(*b, r1 * self.s * 1.02, m, n=8)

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

    def tapered(self, rings, m, n=14):
        """A sleeve through rings [(middle point, half depth, half width), ...] (torso, kilt, dress)."""
        v, f = [], []
        for p, rx, ry in rings:
            for k in range(n):
                u = math.tau * k / n
                v.append(self.at((p[0] + rx * math.cos(u), p[1] + ry * math.sin(u), p[2])))
        for i in range(len(rings) - 1):
            for k in range(n):
                a, b = i * n + k, i * n + (k + 1) % n
                f.append((a, b, b + n, a + n))
        f.append(tuple(range(n)))
        f.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
        mesh(v, f, m, smooth=True, name='cloth')


def person(x, y, pose='stand', face='e', skin=None, woman=False, wear=None, hair=None, holds=None, size=1.0, z=0.0, phase=0.0, sash=None, cloth='linen'):
    """A figure with its feet at (x, y).

    pose   stand, walk (use phase 0..1), reach (arms forward), up (arms raised), bend (stooping to the ground),
           kneel, sit (on the ground, legs folded), stool (sitting at knee height), carry (load on the head),
           yoke (a pole across the shoulders with a load at each end), pull (leaning on a rope), row, write (sitting with
           a board on the lap), strike (an arm raised with a tool)
    face   'e', 'w', 's', 'n' or an angle in degrees (0 east, 90 south)
    wear   'kilt' (men, by default), 'long' (long kilt of an official), 'dress' (women, by default), 'loin', 'priest' (long robe, shaven)
    hair   'short', 'wig', 'long' (women, by default), 'none', 'cloth' (head cloth)
    holds  'basket', 'jar', 'hoe', 'sickle', 'staff', 'adze', 'scroll', 'bricks', 'tray', 'net', 'reeds', 'sack', 'grain'
    """
    if not stage.wanted():
        return
    chance = stage.rng(f'person{x:.3f}{y:.3f}{pose}')
    tone = skin if isinstance(skin, str) else f'skin{chance.randrange(4) if skin is None else skin}'
    wear = wear or ('dress' if woman else 'kilt')
    hair = hair or ('long' if woman else ('none' if wear == 'priest' else 'short'))
    angle = math.radians({'e': 0, 's': 90, 'w': 180, 'n': 270}.get(face, face if isinstance(face, (int, float)) else 0))
    b = Figure(x, y, z, angle, size * (0.95 if woman else 1.0))

    # ------------------------------------------------ the pose: hip height, lean, hands and feet
    hip, lean = 0.47, 0.0
    stride = 0.0
    feet = [(0.02, 0.055, 0), (0.02, -0.055, 0)]
    knees = None
    hands = [(0.05, 0.155, 0.42), (0.05, -0.155, 0.42)]
    if pose == 'walk':
        t = phase * math.tau
        stride = math.sin(t) * 0.17
        lift = [max(0, math.cos(t)) * 0.07, max(0, -math.cos(t)) * 0.07]
        feet = [(stride, 0.05, lift[0]), (-stride, -0.05, lift[1])]
        hands = [(-stride * 0.9 + 0.03, 0.15, 0.43), (stride * 0.9 + 0.03, -0.15, 0.43)]
        lean = 0.04
    elif pose in ('reach', 'tray'):
        hands = [(0.24, 0.09, 0.56), (0.24, -0.09, 0.56)]
    elif pose == 'up':
        hands = [(0.09, 0.15, 1.02), (0.09, -0.15, 1.02)]
    elif pose == 'bend':
        hip, lean = 0.45, 0.42
        feet = [(0.05, 0.07, 0), (-0.05, -0.07, 0)]
        hands = [(0.42, 0.07, 0.12), (0.40, -0.07, 0.16)]
    elif pose == 'kneel':
        hip = 0.2
        knees = [(0.15, 0.07, 0.035), (0.15, -0.07, 0.035)]
        feet = [(-0.10, 0.07, 0.03), (-0.10, -0.07, 0.03)]
        lean = 0.16
        hands = [(0.28, 0.08, 0.13), (0.28, -0.08, 0.13)]
    elif pose in ('sit', 'write'):
        hip = 0.09
        knees = [(0.15, 0.17, 0.06), (0.15, -0.17, 0.06)]
        feet = [(0.19, -0.02, 0.03), (0.16, 0.03, 0.03)]
        hands = [(0.19, 0.08, 0.17), (0.19, -0.06, 0.17)] if pose == 'write' else [(0.16, 0.16, 0.11), (0.16, -0.16, 0.11)]
    elif pose == 'stool':
        hip = 0.25
        knees = [(0.19, 0.07, 0.25), (0.19, -0.07, 0.25)]
        feet = [(0.19, 0.07, 0), (0.19, -0.07, 0)]
        hands = [(0.2, 0.08, 0.31), (0.2, -0.08, 0.31)]
    elif pose == 'carry':
        t = phase * math.tau
        stride = math.sin(t) * 0.15
        feet = [(stride, 0.05, max(0, math.cos(t)) * 0.06), (-stride, -0.05, max(0, -math.cos(t)) * 0.06)]
        hands = [(0.04, 0.12, 1.0), (stride * 0.6 + 0.02, -0.15, 0.43)]
    elif pose == 'yoke':
        t = phase * math.tau
        stride = math.sin(t) * 0.15
        feet = [(stride, 0.05, max(0, math.cos(t)) * 0.06), (-stride, -0.05, max(0, -math.cos(t)) * 0.06)]
        hands = [(0.13, 0.05, 0.80), (-0.13, 0.05, 0.80)]
    elif pose == 'pull':
        lean = 0.30
        t = phase * math.tau
        feet = [(-0.22 + math.sin(t) * 0.05, 0.06, 0), (0.06 - math.sin(t) * 0.05, -0.06, 0)]
        hands = [(-0.02, 0.07, 0.60), (0.05, -0.02, 0.63)]
    elif pose == 'row':
        hip = 0.16
        swing = math.sin(phase * math.tau)
        lean = 0.1 + 0.18 * swing
        knees = [(0.17, 0.07, 0.17), (0.17, -0.07, 0.17)]
        feet = [(0.26, 0.07, 0.02), (0.26, -0.07, 0.02)]
        hands = [(0.24 + 0.12 * swing, 0.07, 0.36), (0.24 + 0.12 * swing, -0.07, 0.36)]
    elif pose == 'strike':
        feet = [(0.08, 0.06, 0), (-0.08, -0.06, 0)]
        lean = 0.10
        hands = [(0.20, 0.12, 0.92), (0.22, -0.08, 0.50)]
    if holds in ('hoe', 'staff') and pose in ('stand', 'walk'):
        hands[0] = (0.12, 0.13, 0.55)

    chest = (lean * 0.62, 0, hip + 0.24)
    neck = (lean, 0, hip + (0.335 if lean < 0.35 else 0.23))
    head = (lean * 1.18 + 0.012, 0, neck[2] + 0.115)
    if lean >= 0.35:
        chest = (lean * 0.55, 0, hip + 0.10)
        head = (neck[0] + 0.09, 0, neck[2] + 0.055)

    # ------------------------------------------------ legs
    waist = (0, 0, hip)
    for i, foot in enumerate(feet):
        q = 1 if i == 0 else -1
        h = (0, q * 0.05, hip)
        ankle = (foot[0], foot[1], foot[2] + 0.035)
        k = knees[i] if knees else ((h[0] + ankle[0]) / 2 + 0.035, (h[1] + ankle[1]) / 2, (h[2] + ankle[2]) / 2)
        b.limb(h, k, 0.052, 0.04, tone)
        b.limb(k, ankle, 0.04, 0.026, tone)
        b.egg((foot[0] + 0.03, foot[1], foot[2] + 0.018), 0.058, 0.028, 0.02, tone, 8)

    # ------------------------------------------------ body and dress
    top = tone
    b.tapered([(waist, 0.062, 0.082), ((chest[0] * 0.5, 0, (hip + chest[2]) / 2), 0.056, 0.074), (chest, 0.07, 0.108), ((neck[0] * 0.98, 0, neck[2] - 0.03), 0.052, 0.098), ((neck[0], 0, neck[2]), 0.03, 0.045)], top)
    low = min(f[2] for f in feet)
    if wear == 'dress':
        if pose in ('kneel', 'sit', 'write', 'row', 'stool'):
            b.tapered([((0.04, 0, max(0.02, hip - 0.16)), 0.17, 0.15), (waist, 0.085, 0.1), (chest, 0.075, 0.108), ((neck[0] * 0.95, 0, neck[2] - 0.07), 0.066, 0.098)], cloth)
        else:
            b.tapered([((stride * 0.06, 0, 0.09), 0.095 + abs(stride) * 0.55, 0.088), ((0, 0, hip - 0.16), 0.08 + abs(stride) * 0.25, 0.092), (waist, 0.078, 0.095), (chest, 0.075, 0.11), ((neck[0] * 0.95, 0, neck[2] - 0.07), 0.066, 0.1)], cloth)
    elif wear in ('long', 'priest'):
        if pose in ('kneel', 'sit', 'write', 'stool', 'row'):
            b.tapered([((0.06, 0, max(0.015, hip - 0.17)), 0.19, 0.18), ((0.01, 0, hip + 0.03), 0.082, 0.1)], cloth)
        else:
            b.tapered([((stride * 0.05, 0, 0.12), 0.1 + abs(stride) * 0.6, 0.1), ((0.005, 0, hip + 0.03), 0.074, 0.093)], cloth)
        if wear == 'priest':
            b.tapered([((0.0, 0, hip + 0.02), 0.07, 0.092), (chest, 0.078, 0.115), ((neck[0] * 0.96, 0, neck[2] - 0.035), 0.06, 0.105)], cloth)
    elif wear == 'kilt':
        if pose in ('kneel', 'sit', 'write', 'stool', 'row'):
            b.tapered([((0.055, 0, max(0.015, hip - 0.12)), 0.15, 0.15), ((0.005, 0, hip + 0.03), 0.08, 0.098)], cloth)
        else:
            b.tapered([((0.012 + lean * 0.05, 0, hip - 0.2), 0.105 + abs(stride) * 0.4, 0.108), ((0.004, 0, hip + 0.03), 0.074, 0.092)], cloth)
    elif wear == 'loin':
        b.tapered([((0.006, 0, hip - 0.075), 0.082, 0.096), ((0.004, 0, hip + 0.02), 0.072, 0.09)], cloth)
    if sash:
        b.tapered([((0.003, 0, hip + 0.012), 0.08, 0.1), ((0.003, 0, hip + 0.045), 0.08, 0.098)], sash)

    # ------------------------------------------------ arms
    for i, hand in enumerate(hands):
        q = 1 if i == 0 else -1
        s = (neck[0] * 0.94, q * 0.104, neck[2] - 0.045)
        mid = ((s[0] + hand[0]) / 2, (s[1] + hand[1]) / 2, (s[2] + hand[2]) / 2)
        reach = math.dist(s, hand)
        slack = max(0.0, 0.40 - reach) * 0.75
        elbow = (mid[0] - slack * 0.55, mid[1] + q * slack * 0.65, mid[2] - slack * 0.35)
        b.limb(s, elbow, 0.031, 0.026, tone)
        b.limb(elbow, hand, 0.026, 0.02, tone)
        b.egg(hand, 0.027, 0.022, 0.025, tone, 8)

    # ------------------------------------------------ head
    b.limb((neck[0], 0, neck[2] - 0.02), (head[0] - 0.01, 0, head[2] - 0.05), 0.032, 0.03, tone)
    b.egg(head, 0.077, 0.066, 0.086, tone)
    b.egg((head[0] + 0.074, 0, head[2] - 0.012), 0.016, 0.011, 0.016, tone, 6)
    if hair == 'short':
        b.egg((head[0] - 0.014, 0, head[2] + 0.018), 0.079, 0.072, 0.081, 'hair')
    elif hair == 'wig':
        b.egg((head[0] - 0.016, 0, head[2] + 0.012), 0.086, 0.084, 0.09, 'hair')
        for q in (-1, 1):
            b.egg((head[0] - 0.012, q * 0.062, head[2] - 0.045), 0.045, 0.026, 0.06, 'hair', 8)
    elif hair == 'long':
        b.egg((head[0] - 0.016, 0, head[2] + 0.014), 0.084, 0.079, 0.086, 'hair')
        for q in (-1, 1):
            b.egg((head[0] + 0.0, q * 0.06, head[2] - 0.075), 0.036, 0.027, 0.1, 'hair', 8)
        b.egg((head[0] - 0.052, 0, head[2] - 0.075), 0.04, 0.066, 0.115, 'hair', 10)
    elif hair == 'cloth':
        b.egg((head[0] - 0.012, 0, head[2] + 0.02), 0.085, 0.076, 0.08, 'linen')
        b.egg((head[0] - 0.065, 0, head[2] - 0.045), 0.03, 0.06, 0.07, 'linen', 8)

    _hold(b, holds, pose, hands, head, neck, cloth)
    return b


def _hold(b, what, pose, hands, head, neck, cloth):
    if not what and pose not in ('yoke', 'write', 'row', 'pull', 'strike'):
        return
    s = b.s
    left, right = hands[0], hands[1]
    crown = (head[0], 0, head[2] + 0.085)
    if pose == 'yoke':
        a, c = b.at((0.36, 0.03, 0.80)), b.at((-0.36, 0.03, 0.80))
        rod(a, c, 0.018 * s, 'wood')
        for t in (0.33, -0.33):
            p, q = b.at((t, 0.03, 0.80)), b.at((t, 0.03, 0.50))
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
        rod(b.at((0.10, 0.02, 0.62)), b.at((-0.75, 0.02, 0.36)), 0.014 * s, 'rope', n=5)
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
