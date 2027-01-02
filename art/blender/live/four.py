# SPDX-License-Identifier: GPL-3.0-or-later
"""Four-footed beasts, ready built: say where the joints lie in a picture of the beast from the side, how thick the
flesh is, and how it carries itself; skeleton, skin and acts follow.

    ASS = Four('donkey', 1.12, joints=dict(poll=(0.86, 1.22), …), ways=dict(walk=1.2, …))
    ASS.acts('stand walk trot run graze drink …')

    @body(ASS.rig, 'donkey')
    def donkey(b):
        ASS.flesh(b, belly=0.20, …)

All lengths are shares of the height at the shoulder, the second number of `Four` (in metres), measured from the middle between
the feet: x forward, z up; half breadths apart. What a beast does in its own way it can do in an act of its own: `rig.act`.
"""
import math

import numpy as np

from . import gaits
from .gaits import bump, ease, step, wave
from .kit import Rig
from .pose import shortest, turning

METRE = 1 / 4.6

# Where the joints of a middling hoofed beast lie, seen from the side; each beast tells what is different in it.
JOINTS = dict(
    hip=(-0.40, 0.79), stifle=(-0.27, 0.56), hock=(-0.50, 0.385), heel=(-0.462, 0.085), toeB=(-0.415, 0.0),
    shoulder=(0.52, 0.68), elbow=(0.405, 0.545), wrist=(0.425, 0.305), ankle=(0.415, 0.085), toeF=(0.462, 0.0),
    croup=(-0.42, 0.965), waist=(-0.05, 0.84), neck=(0.45, 0.80), nape=(0.66, 0.95), poll=(0.86, 1.06), chin=(0.90, 0.95), nose=(1.07, 0.75),
    tail=[(-0.60, 0.915), (-0.635, 0.70), (-0.635, 0.46), (-0.63, 0.20)],
)
# Half breadths: how far from the middle the legs stand, above and below.
WIDE = dict(hip=0.10, hind=0.095, shoulder=0.10, fore=0.085, ear=0.06)

# How a beast carries itself. Angles in degrees; strides as shares of the height at the shoulder.
WAYS = dict(
    walk=1.0, trot=1.55, run=2.3, gallop=gaits.GALLOP, slow=0.86, creep=0.55,   # strides; the order of feet at speed; share of the walk at the plough and while it feeds
    lift=0.10, high=0.16, nod=4.0, sway=2.2, bob=0.012, bounce=0.035,   # feet, head, hips, back
    wrist=62, tip=48,                                                       # how far the fore foot folds back in the air; how far a hoof tips over
    head=0.0, up=14.0, tail=9.0, ear=1.0,                                 # carriage of the head at rest, how far the neck rises on alert, sway of the tail, flick of the ear
    gaze=0.0,                                                               # how far the head goes aside once in a while as it stands
    walking=6.0,                                                            # how much lower the neck is carried at a walk than at rest
    graze=22, drink=8, crane=0.965,                                         # how much steeper the head is held at grass (then nearly upright) and at water (then about 60 degrees); how far the neck is stretched for it
    bows=1.0,                                                               # how far the withers go down for it: long legs and a short neck ask for more, and for forefeet set apart
    prick=0.0,                                                              # upright ears stay up when the face goes down (0 to 1)
    lie=0.455, lean=7.0,                                                    # how far the body sinks to lie, and how far it rolls on to one hip
    call=-24.0, gape=16.0,                                                 # head up for a call, jaw open
)


class Four:
    def __init__(self, name, height, joints=None, wide=None, ways=None, group='beasts'):
        self.h = height * METRE
        self.j = JOINTS | (joints or {})
        self.w = WIDE | (wide or {})
        self.ways = WAYS | (ways or {})
        j, w = self.j, self.w

        def side(p, y=0.0):
            return (p[0] * self.h, y * self.h, p[1] * self.h)

        bones = [('root', None, side(j['hip'])), ('chest', 'root', side(j['waist'])), ('neck', 'chest', side(j['neck'])), ('nape', 'neck', side(j['nape'])),
                 ('head', 'nape', side(j['poll'])), ('jaw', 'head', side(j['chin']))]
        for s, q in (('R', 1), ('L', -1)):
            bones += [('ear' + s, 'head', side(j.get('ear', j['poll']), q * w['ear']))]
        self.tail = [f'tail{k + 1}' for k in range(len(j['tail']) - 1)]
        for k, bone in enumerate(self.tail):
            bones.append((bone, 'root' if k == 0 else self.tail[k - 1], side(j['tail'][k])))
        for s, q in (('R', 1), ('L', -1)):
            hind = q * w['hind']
            bones += [('thigh' + s, 'root', side(j['hip'], q * w['hip'])), ('shank' + s, 'thigh' + s, side(j['stifle'], hind)),
                      ('cannon' + s, 'shank' + s, side(j['hock'], hind)), ('foot' + s, 'cannon' + s, side(j['heel'], hind))]
        for s, q in (('R', 1), ('L', -1)):
            fore = q * w['fore']
            bones += [('arm' + s, 'chest', side(j['shoulder'], q * w['shoulder'])), ('fore' + s, 'arm' + s, side(j['elbow'], fore)),
                      ('shin' + s, 'fore' + s, side(j['wrist'], fore)), ('hoof' + s, 'shin' + s, side(j['ankle'], fore))]
        soles = {}
        for s, q in (('R', 1), ('L', -1)):
            soles['foot' + s] = [side(j['toeB'], q * w['hind'])]
            soles['hoof' + s] = [side(j['toeF'], q * w['fore'])]
        self.rig = Rig(group, name, bones, soles=soles, poles={'arm': (-1, 0, 0), 'thigh': (1, 0, 0), 'neck': (0, 0, 1)})
        self.rig.height = self.h
        self.rig.centred = True
        self.name = name

    # ------------------------------------------------------------ flesh

    def at(self, point, y=0.0, x=0.0, z=0.0):
        """A joint by its name, or a place in shares of the height, in tiles."""
        p = self.j[point] if isinstance(point, str) else point
        return np.array([(p[0] + x) * self.h, y * self.h, (p[1] + z) * self.h])

    def flesh(self, b, chest=0.215, belly=0.215, rump=0.165, narrow=0.66, sag=0.0, back=0.0, neck=(0.15, 0.095), thin=0.55, skull=0.085, muzzle=0.052,
              thigh=0.125, arm=0.085, bone=0.026, foot=0.034, brow=0.75, wither=0.055, part=0, hooves=None, jaw=0.034, hooks=1.0):
        """The skin of the trunk, legs, neck and head. Thicknesses are halves, as shares of the height: `narrow`: how much narrower the trunk is than
        deep; `sag`: how far the belly hangs; `back`: how far the back is hollow; `neck`: at the shoulder and behind the head; `thin`: the
        neck's breadth to its depth; `bone`: the cannon bones; `hooks`: how far the hip bones stand out; `jaw`: 0 for a beast whose lower jaw is built apart."""
        j, w, h, at = self.j, self.w, self.h, self.at
        b.layers[-1]['cuts'].append(((0, 0, 0), (0, 0, -1)))          # level soles
        top = j['croup'][1]
        cx, cz = j['waist']
        front, high = j['shoulder'][0] - 0.10, 0.985
        # trunk: chest, barrel, loins, rump
        loin = (high + top) / 2 - back                                  # height of the back in its middle
        b.cone('chest', at((front, high - chest - 0.03)), at((front - 0.22, high - belly - 0.022 - sag * 0.6)), chest * h, belly * h, flat=narrow, part=part, chain='trunk')
        b.cone('chest', at((front - 0.22, high - belly - 0.022 - sag * 0.6)), at((cx, loin - 0.02 - belly - sag)), belly * h, belly * h, flat=narrow * 1.06, part=part, chain='trunk')
        b.cone('root', at((cx, loin - 0.02 - belly - sag)), at((j['hip'][0] + 0.09, top - rump - 0.058)), belly * h, rump * 1.04 * h, flat=narrow * 1.08, part=part, chain='trunk')
        b.cone('root', at((j['hip'][0] + 0.09, top - rump - 0.058)), at((j['hip'][0] - 0.055, top - rump - 0.058)), rump * 1.04 * h, rump * 0.86 * h, flat=0.82, part=part, chain='trunk')
        # the ridge of the back: withers, loins, hips
        broad = 0.075
        b.cone('chest', at((front + 0.02, high - wither)), at((front - 0.16, (high * 2 + loin) / 3 - broad)), wither * h, broad * h, part=part, soft=0.08 * h, chain='ridge')
        b.cone('chest', at((front - 0.16, (high * 2 + loin) / 3 - broad)), at((cx, loin - broad)), broad * h, broad * h, part=part, soft=0.08 * h, chain='ridge')
        b.cone('root', at((cx, loin - broad)), at((j['croup'][0], top - broad - 0.050)), broad * h, broad * h, part=part, soft=0.08 * h, chain='ridge')
        b.pair('root', at((j['hip'][0] + 0.115, top - 0.092 - 0.05 * (1 - hooks)), y=0.098 * rump / 0.165), at((j['hip'][0] - 0.13, top - 0.125 - 0.03 * (1 - hooks)), y=0.055), 0.042 * h, 0.040 * h, part=part)
        # neck and head
        b.cone('neck', at('neck', x=-0.03, z=-0.035), at('nape'), neck[0] * h, (neck[0] * 0.38 + neck[1] * 0.62) * h, flat=thin, part=part, chain='neck')
        b.cone('nape', at('nape'), at('poll', x=-0.02, z=-0.02), (neck[0] * 0.38 + neck[1] * 0.62) * h, neck[1] * h, flat=thin * 1.18, part=part, fine=1.5, chain='neck')
        poll, nose = np.array(j['poll']), np.array(j['nose'])
        mid = poll + (nose - poll) * 0.52
        b.cone('head', at(poll + (nose - poll) * 0.10), at(mid), skull * h, (skull * 0.42 + muzzle * 0.58) * h, flat=brow, part=part, fine=2.2)
        b.cone('head', at(mid), at(nose - (nose - poll) * muzzle * 1.6), (skull * 0.42 + muzzle * 0.58) * h, muzzle * h, flat=0.92, part=part, fine=2.2)
        side = np.array([-(nose - poll)[1], (nose - poll)[0]]) / np.linalg.norm(nose - poll)
        under = -side if side[1] > 0 else side
        chin = np.array(j['chin'])
        if jaw:
            b.cone('jaw', at(chin + (nose - chin) * 0.05 + under * 0.012), at(nose - (nose - poll) * 0.16 + under * 0.030), jaw * 1.25 * h, jaw * 0.72 * h, flat=0.95, part=part, fine=2.2)
        # hind legs
        y, yh = w['hind'], w['hip']
        wide = 0.10 * h                                                 # muscle flows into the trunk without a seam
        b.cone('thighR', at('hip', y=yh * 0.72, z=-0.03, x=-0.01), at('stifle', y=y * 1.0, x=-0.02), thigh * h, thigh * 0.60 * h, flat=0.62, part=part, soft=wide)
        buttock = (j['hip'][0] - 0.10, (j['hip'][1] + j['stifle'][1]) / 2 + 0.02)
        b.cone('root', at('hip', y=yh * 0.7, x=-0.09, z=-0.05), at(buttock, y=y * 0.85), thigh * 0.62 * h, thigh * 0.55 * h, flat=0.75, part=part, soft=wide)
        b.cone('thighR', at(buttock, y=y * 0.85), at('stifle', y=y * 0.95, x=-0.10, z=-0.01), thigh * 0.55 * h, thigh * 0.42 * h, flat=0.75, part=part, soft=wide)
        self._limb(b, 'shankR', 'stifle', 'hock', y, thigh * 0.56, bone * 1.36, 0.45, thigh * 0.36, part, back=0.018, chain='hind leg')
        b.cone('cannonR', at('hock', y=y, x=-0.012, z=0.008), at('hock', y=y, z=-0.05, x=0.004), bone * 1.36 * h, bone * 1.10 * h, flat=0.8, part=part, fine=2, chain='hind leg')
        b.cone('cannonR', at('hock', y=y, z=-0.05, x=0.004), at('heel', y=y), bone * 1.10 * h, bone * 1.08 * h, flat=0.86, part=part, fine=2, chain='hind leg')
        self._foot(b, 'footR', 'heel', 'toeB', y, bone, foot, part, hooves, 'hind leg')
        # forelegs
        y, ys = w['fore'], w['shoulder']
        b.cone('chest', at((j['shoulder'][0] - 0.13, 0.86), y=ys * 0.80), at('shoulder', y=ys * 0.88, x=-0.03), arm * 0.85 * h, arm * 0.98 * h, flat=0.6, part=part, soft=wide)
        b.cone('armR', at('shoulder', y=ys * 0.86, x=-0.03), at('elbow', y=y * 1.02, z=0.01), arm * h, arm * 0.80 * h, flat=0.68, part=part, soft=wide)
        self._limb(b, 'foreR', 'elbow', 'wrist', y, arm * 0.72, bone * 1.34, 0.42, arm * 0.52, part, back=0.0, chain='foreleg')
        b.cone('shinR', at('wrist', y=y, z=0.012), at('wrist', y=y, z=-0.045), bone * 1.34 * h, bone * 1.1 * h, flat=0.9, part=part, fine=2, chain='foreleg')
        b.cone('shinR', at('wrist', y=y, z=-0.045), at('ankle', y=y), bone * 1.08 * h, bone * 1.08 * h, flat=0.88, part=part, fine=2, chain='foreleg')
        self._foot(b, 'hoofR', 'ankle', 'toeF', y, bone, foot, part, hooves, 'foreleg')

    def _limb(self, b, bone, start, end, y, r1, r2, share, mid, part, back, chain):
        """Muscle above, sinew below."""
        a, c = np.array(self.j[start]), np.array(self.j[end])
        m = a + (c - a) * share + (-back, 0)
        b.cone(bone, self.at(a, y=y), self.at(m, y=y), r1 * self.h, mid * self.h, flat=0.72, part=part, fine=1.4, chain=chain)
        b.cone(bone, self.at(m, y=y), self.at(c, y=y), mid * self.h, r2 * self.h, flat=0.8, part=part, fine=1.6, chain=chain)

    def _foot(self, b, bone, start, end, y, thin, foot, part, hooves, chain):
        a, c = np.array(self.j[start]), np.array(self.j[end])
        mid = a + (c - a) * 0.55
        b.cone(bone, self.at(a, y=y), self.at(mid, y=y), thin * 1.12 * self.h, thin * 1.1 * self.h, part=part, fine=2, chain=chain)
        top = (mid[0] - 0.004, foot * 0.95)
        b.cone(bone, self.at(top, y=y), self.at((c[0] - foot * 0.95, foot * 0.62), y=y), foot * 0.92 * self.h, foot * 1.0 * self.h, part=part if hooves is None else hooves, fine=2)

    def on_head(self, along, y=0.0, off=0.0):
        """A place on the head in tiles: `along` the line from the poll to the nose, `off` it towards the brow (all in shares of the height)."""
        poll, nose = np.array(self.j['poll']), np.array(self.j['nose'])
        way = (nose - poll) / np.linalg.norm(nose - poll)
        up = np.array([-way[1], way[0]]) if way[0] > 0 else np.array([way[1], -way[0]])
        return self.at(poll + way * along + up * off, y=y)

    def ears(self, b, line, wide, part=0, inner=None, thick=0.35):
        """Two ears: `line` [(x, y, z), …] from the poll, root to tip, in shares of the height; `wide`: half breadth at each point."""
        pts = [self.at('poll', x=x, y=y, z=z) for x, y, z in line]
        b.tube('earR', pts, [w * self.h for w in wide], part=part, sides=4, both=True, flat=((0.75, 0.35, 0.1), thick) if thick else None)
        if inner:
            b.tube('earR', [q + np.array([0.006, 0.004, 0]) * self.h for q in pts[:-1]] + [pts[-1]], [w * self.h * 0.6 for w in wide], part=inner, sides=3, both=True,
                   flat=((0.75, 0.35, 0.1), thick * 1.15), far=False)

    def spots(self, b, middle, r, out=(0, 1, 0), long=(1, 0, 0), part='#17120f', bone='head'):
        """Two small dark spots on the skin, such as eyes or nostrils: `middle` in tiles, `r` half their length, `out` the way out of the skin. From afar
        nobody sees them."""
        out, long = (np.array(v, float) / np.linalg.norm(v) for v in (out, long))
        across = np.cross(out, long)
        tips = [np.asarray(middle) + q * r * self.h for q in (long, across * 0.75, -long, -across * 0.75, out * 0.5)]
        b.solid(bone, tips, [(4, 0, 1), (4, 1, 2), (4, 2, 3), (4, 3, 0)], part=part, both=True, far=False, smooth=True)

    def eyes(self, b, along, y, off, r, part='#17120f'):
        """Two dark eyes, as on_head() counts."""
        self.spots(b, self.on_head(along, y, off), r, part=part)

    def rope(self, b, r, part=0, tuft=None, tuft_part=3, sides=4):
        """The tail. `r`: half thickness at the root and at the end; `tuft`: (length, half thickness) of the hair at its end."""
        pts = [self.at(q) for q in self.j['tail']]
        n = len(pts)
        # it begins under the skin of the rump
        line, bones = [self.at('croup', x=-0.060, z=-0.125)], [('root', self.tail[0], 0.5)]
        for k in range(n - 1):
            line.append(pts[k])
            bones.append((self.tail[k], self.tail[max(0, k - 1)], 0.5) if k else self.tail[0])
        line.append(pts[-1])
        bones.append(self.tail[-1])
        size = np.linspace(r[0], r[1], len(line)) * self.h
        b.tube(bones, line, size.tolist(), part=part, sides=sides, wind=np.linspace(0, 0.25, len(line)).tolist())
        if tuft:
            long, wide = tuft
            down = (pts[-1] - pts[-2]) / np.linalg.norm(pts[-1] - pts[-2])
            a = pts[-1] - down * long * 0.35 * self.h
            b.tube(self.tail[-1], [a, a + down * long * 0.4 * self.h, a + down * long * self.h],
                   [r[1] * self.h, wide * self.h, 0.0], part=tuft_part, sides=4, wind=[0.2, 0.5, 1.0])

    def stripe(self, b, line, ways, wide, part=3, bones='chest', both=False):
        """A thin dark line in the coat: `line` points inside the body in shares of the height, `ways` the way out from each. Painted triangles are too coarse for it."""
        from . import cloth
        cloth.ribbon(self, b, line, ways, wide, part, bones, gap=0.007, both=both, far=False)

    def shoulder_cross(self, b, low=0.80, wide=0.024, back=True, part='#4a423a'):
        """The mark of asses: a line down the back and a short one across both shoulders, down to the angle `low` (0 up, 1 level)."""
        j = self.j
        x, z = j['shoulder'][0] - 0.125, 0.79
        turns = [low * math.pi / 2 * k / 3 for k in range(4)]
        thin = np.array([[1.0], [0.95], [0.75], [0.25]]) * wide
        self.stripe(b, [(x + 0.004 * k, 0.03 * math.sin(a), z + 0.03 * math.cos(a)) for k, a in enumerate(turns)], [(0, math.sin(a), math.cos(a)) for a in turns], thin, part, both=True)
        if back:
            line = np.linspace(j['shoulder'][0] - 0.10, j['croup'][0] - 0.02, 6)
            thin = np.array([[1.0], [0.9], [0.8], [0.7], [0.6], [0.35]]) * wide
            self.stripe(b, [(q, 0, 0.80) for q in line], (0, 0, 1), thin, part, ['chest', 'chest', 'chest', ('chest', 'root', 0.5), 'root', 'root'])

    # ------------------------------------------------------------ acts

    ALL = dict(stand=(10, 6400), alert=(5, 2600), walk=(12, 0), trot=(10, 0), run=(12, 0), forage=(12, 0), graze=(10, 4200), drink=(8, 3000), lie=(5, 4200), chew=(8, 1900),
               sleep=(4, 5200), shake=(16, 1200), scratch=(8, 1500), call=(10, 2800), plough=(12, 0), down=(14, 2600), up=(14, 2400), swim=(8, 0), browse=(8, 3600))
    ONCE = ('down', 'up')

    def acts(self, names):
        """Registers acts of this build, by name."""
        for name in names.split():
            moments, ms = self.ALL[name]
            stride = {'walk': self.ways['walk'], 'plough': self.ways['walk'] * self.ways['slow'], 'forage': self.ways['walk'] * self.ways['creep'], 'trot': self.ways['trot'],
                      'run': self.ways['run'], 'swim': 0.9}.get(name, 0.0)
            how = getattr(self, 'do_' + name)

            def fn(p, t, how=how):
                how(p, t)
            fn.__module__ = self.module or __name__
            self.rig.act(name, moments=moments, ms=ms, stride=stride * self.h, once=name in self.ONCE)(fn)

    module = None

    def plant(self, p, feet=None, tips=None, lift=None):
        """Sets every foot to its place on the ground: `feet` {'footR': (dx, dy), …} away from where it rests, `tips` {foot: degrees on its tip}."""
        for foot in ('footR', 'footL', 'hoofR', 'hoofL'):
            dx, dy = (feet or {}).get(foot, (0, 0))
            self.foot(p, foot, dx, dy, (lift or {}).get(foot, 0), (tips or {}).get(foot, 0))

    def foot(self, p, foot, x=0.0, y=0.0, z=0.0, tip=0.0, bend=None):
        """Brings the tip of one foot to its resting place + (x, y, z), shares of the height, tipped over by `tip` degrees."""
        hind, s = foot.startswith('foot'), foot[-1]
        q = 1 if s == 'R' else -1
        rest = self.at('toeB' if hind else 'toeF', y=q * self.w['hind' if hind else 'fore'])
        joint = self.rig[foot]
        goal = rest + np.array([x, y, z]) * self.h + turning(down=tip) @ (joint - rest)
        if hind:
            p.leg('thigh' + s, 'shank' + s, 'cannon' + s, joint, goal, (1, 0.12 * q, 0))
        else:
            p.leg('arm' + s, 'fore' + s, 'shin' + s, joint, goal, (-1, 0.05 * q, 0), bend=bend or 0.0)
        p.level(foot, down=tip)

    def carry(self, p, neck=0.0, head=0.0, right=0.0, over=0.0):
        """Neck and head: `neck` degrees lower than at rest, the head held level in the world and tipped by `head`."""
        p.turn('neck', down=neck * 0.55, right=right * 0.4).turn('nape', down=neck * 0.45, right=right * 0.35)
        p.level('head', down=head, right=right, over=over)

    def muzzle(self, p, x, z, steep, right=0.0, y=0.0, over=0.0):
        """Brings the muzzle to a place (shares of the height), the head held `steep` degrees steeper than at rest. Without `x` it goes as far out as
        the neck is stretched with ease."""
        m = turning(steep, right, over)
        face = m @ (self.at('nose') - self.rig['head'])
        goal = np.array([x or 0.0, y, z]) * self.h - face
        if x is None:
            base = p.world('neck')[1]
            long = np.linalg.norm(self.rig['nape'] - self.rig['neck']) + np.linalg.norm(self.rig['head'] - self.rig['nape'])
            goal[0] = base[0] + math.sqrt(max(0.0, (self.ways['crane'] * long) ** 2 - (goal[2] - base[2]) ** 2 - (goal[1] - base[1]) ** 2))
        p.reach('neck', 'nape', self.rig['head'], goal, (0.35, 0, 1))
        p.point('head', m)
        for s in 'RL':
            p.turn('ear' + s, down=-self.ways['prick'] * steep)               # the ears stay up when the face goes down

    def idle(self, p, t, much=1.0):
        """What is never still: ears and tail, each in its own time."""
        e = self.ways['ear'] * much
        p.turn('earR', right=-26 * e * bump(t, 0.22, 0.09), over=-10 * e * bump(t, 0.22, 0.09)).turn('earL', right=24 * e * bump(t, 0.68, 0.09))
        a = self.ways['tail'] * much
        for k, bone in enumerate(self.tail):
            p.turn(bone, over=a * (0.5 + 0.5 * k) * (math.sin(math.tau * (t - 0.10 * k)) + 0.6 * math.sin(math.tau * 2 * (t - 0.10 * k))))

    def do_stand(self, p, t):
        """At rest on four feet: weight goes over from one hip to the other, the chest rises and falls."""
        w = self.ways
        lean = math.sin(math.tau * t)
        p.move(y=0.012 * lean * self.h, z=-0.004 * self.h * (1 - abs(lean)))
        p.turn('root', over=1.4 * lean, down=0.3 * wave(t, 0, 2)).turn('chest', over=-1.2 * lean, down=-0.6 * wave(t, 0, 2))
        self.plant(p, {'footR': (0.03, 0), 'footL': (-0.05, 0), 'hoofL': (0.035, 0)})
        aside = bump(t, 0.60, 0.34)
        self.carry(p, w['head'] + 2.0 * wave(t, 0.1) + 0.2 * w['gaze'] * aside, 1.5 * wave(t, 0.2, 2), right=5 * math.sin(math.tau * (t + 0.1)) + w['gaze'] * aside)
        self.idle(p, t)

    def do_alert(self, p, t):
        """Head up, ears forward, quite still but for the breath."""
        p.turn('chest', down=-1.0 - 0.6 * wave(t, 0, 2))
        self.plant(p, {'footL': (-0.03, 0)})
        self.carry(p, -self.ways['up'] - 1.0 * wave(t, 0, 2), -4, right=7 * math.sin(math.tau * t))
        for s, q in (('R', 1), ('L', -1)):
            p.turn('ear' + s, right=-q * 30)
        for k, bone in enumerate(self.tail):
            p.turn(bone, over=2.0 * (k + 1) * math.sin(math.tau * t))

    def stride(self, p, t, gait, stride, lift, wrist, scapula=0.18, reach=None, roll=0.26):
        """All four feet of a gait at the moment t; the trunk must stand where it belongs before."""
        reach = reach or {}
        for foot, key, stay in (('footL', 'hindL', 'hind'), ('footR', 'hindR', 'hind'), ('hoofL', 'foreL', 'fore'), ('hoofR', 'foreR', 'fore')):
            x, z, tip, air = step(t, gait[key], gait[stay], stride, lift, roll=roll)
            hind = foot.startswith('foot')
            x += reach.get('hind' if hind else 'fore', 0.0)
            bend = 0.0
            if not hind:
                # the shoulder blade glides with the leg, and the wrist folds while the foot is in the air
                p.move(x * scapula * self.h, 0, 0.10 * z * self.h - 0.05 * abs(x) * self.h, bone='arm' + foot[-1])
                if air is not None:
                    bend = wrist * math.sin(math.pi * min(1.0, air / 0.80)) ** 1.2 if air < 0.80 else 0.0
            self.foot(p, foot, x, 0, z, tip * self.ways['tip'], bend)

    def do_walk(self, p, t, lower=None, share=1.0, feeds=False):
        w = self.ways
        lower = w['walking'] if lower is None else lower
        beat = wave(t, 0.06, 2)                                 # the hips are highest over the standing leg
        p.move(z=(-0.012 - w['bob'] * (0.6 - 0.4 * beat)) * self.h, y=0.010 * self.h * math.sin(math.tau * (t - 0.05)))
        p.turn('root', right=w['sway'] * 0.9 * wave(t, 0.0), over=w['sway'] * math.sin(math.tau * (t - 0.03)))
        p.turn('chest', right=-w['sway'] * 1.7 * wave(t, 0.02), over=-w['sway'] * 1.6 * math.sin(math.tau * (t - 0.12)), down=-0.5 * beat)
        if feeds:
            self.bow(p, 5.0 * (w['bows'] - 1), 0.012 * (w['bows'] - 1))
        self.stride(p, t, gaits.even(gaits.WALK, self.ALL['walk'][0]), w['walk'] * share, w['lift'], w['wrist'])
        nod = wave(t, 0.10, 2)
        if feeds:
            # the mouth goes from side to side just above the grass, a bite with every step of the forefeet
            side = math.sin(math.tau * (t - 0.05))
            self.muzzle(p, None, 0.030 + 0.012 * nod, w['graze'] - 2 * nod, right=8 * side, y=0.060 * side)
            p.set('jaw', down=7 * (0.5 - 0.5 * wave(t, 0.10, 4)))
        else:
            self.carry(p, w['head'] + lower + w['nod'] * nod, 0.35 * lower + w['nod'] * 0.9 * wave(t, 0.16, 2), right=1.5 * w['sway'] * wave(t, 0.05))
        for s in 'RL':
            p.turn('ear' + s, down=w['nod'] * 1.2 * wave(t, 0.2, 2))
        for k, bone in enumerate(self.tail):
            p.turn(bone, over=-w['tail'] * 0.6 * (0.6 + 0.4 * k) * math.sin(math.tau * (t - 0.14 * k)), down=1.5)

    def do_plough(self, p, t):
        """At the plough: short steps, the neck low under the yoke, the body leaning into it."""
        self.do_walk(p, t, lower=self.ways['walking'] + 17, share=self.ways['slow'])

    def do_forage(self, p, t):
        """Feeding as it goes: short slow steps, the head down all the while."""
        self.do_walk(p, t, share=self.ways['creep'], feeds=True)

    def do_trot(self, p, t):
        w = self.ways
        rise = wave(t, 0.49, 2)                                 # highest when no foot is on the ground
        p.move(z=(-0.014 + w['bounce'] * rise * 0.6) * self.h)
        p.turn('root', over=0.5 * w['sway'] * math.sin(math.tau * t), down=0.8 * rise).turn('chest', right=-0.8 * w['sway'] * wave(t, 0.0), down=-1.6 * rise)
        self.stride(p, t, gaits.even(gaits.TROT, self.ALL['trot'][0]), w['trot'], w['lift'] * 1.35, w['wrist'] * 1.1, scapula=0.24, roll=0.5)
        self.carry(p, w['head'] - 4 + 2.0 * wave(t, 0.1, 2), 2.5 * wave(t, 0.2, 2) - 4)
        for s in 'RL':
            p.turn('ear' + s, down=6 * wave(t, 0.1, 2))
        for k, bone in enumerate(self.tail):
            p.turn(bone, down=12 - 5 * k + 4 * wave(t, 0.15 + 0.1 * k, 2), over=3 * math.sin(math.tau * (t - 0.1 * k)))

    def do_run(self, p, t):
        """The gallop: hind feet, forefeet, then a leap with all four gathered under the body."""
        w, g = self.ways, gaits.even(self.ways['gallop'], self.ALL['run'][0])
        leap = ((g['foreL'] if g['foreL'] > g['foreR'] else g['foreR']) + g['fore'] + 1) / 2
        fore = (g['foreL'] + g['foreR'] + g['fore']) / 2
        swing = wave(t, leap)                                   # 1: gathered in the leap
        p.move(z=(-0.022 + w['bounce'] * wave(t, leap)) * self.h)
        pitch = 4.8 * wave(t, fore + 0.02)                      # nose down while the forelegs bear
        p.turn('root', down=pitch - 3.0 * swing).turn('chest', down=3.6 * swing - 0.35 * pitch)
        self.stride(p, t, g, w['run'], w['high'], w['wrist'] * 1.55, scapula=0.26, roll=w.get('roll', 0.5))
        self.carry(p, w['head'] + 13 + 5 * wave(t, fore + 0.05), 1 + 5 * wave(t, fore + 0.1))
        for s, q in (('R', 1), ('L', -1)):
            p.turn('ear' + s, right=q * 30, down=6 * swing)
        for k, bone in enumerate(self.tail):
            p.turn(bone, down=(38 if k == 0 else -8) + 8 * wave(t, leap - 0.1 - 0.12 * k), over=4 * math.sin(math.tau * (t - 0.12 * k)))

    GRAZING = {'hoofL': (0.13, 0.01), 'hoofR': (-0.06, -0.005), 'footR': (0.05, 0), 'footL': (-0.07, 0)}

    def bow(self, p, down=5.0, sink=0.012):
        """Withers down, so that the mouth comes to the ground."""
        p.move(z=-sink * self.h).turn('root', down=down * 0.35).turn('chest', down=down * 0.65)

    def astride(self, feet):
        """The forefeet farther apart and one of them farther ahead, for whoever has to bow deep."""
        more = self.ways['bows'] - 1
        return {foot: (x * (1 + 0.5 * more), y + (0.035 * more if foot == 'hoofR' else -0.035 * more)) if foot.startswith('hoof') else (x, y) for foot, (x, y) in feet.items()}

    def do_graze(self, p, t):
        """One forefoot ahead; the mouth goes to and fro over the grass and tears it off with short jerks."""
        steep = self.ways['graze']
        side = math.sin(math.tau * t)
        self.bow(p, 5.0 * self.ways['bows'], 0.012 * self.ways['bows'])
        p.turn('root', over=0.7 * side)
        self.plant(p, self.astride(self.GRAZING), {'footL': 6})
        tear = bump(t, 0.12, 0.10) + bump(t, 0.45, 0.10) + bump(t, 0.78, 0.10)
        self.muzzle(p, None, 0.012 + 0.020 * tear, steep - 3 * tear, right=11 * side, y=0.085 * side)
        p.set('jaw', down=9 * (0.5 - 0.5 * wave(t, 0.12, 3)))
        self.idle(p, t, 0.9)

    def do_drink(self, p, t):
        """Lips on the water, which lies a little below the feet; the ears go with every swallow."""
        steep = self.ways['drink']
        self.bow(p, 7.0 * self.ways['bows'], 0.012 * self.ways['bows'])
        self.plant(p, self.astride({'hoofL': (0.08, 0.015), 'hoofR': (0.02, -0.015), 'footL': (-0.05, 0)}))
        gulp = wave(t, 0.0, 3)
        self.muzzle(p, None, -0.012 + 0.004 * gulp, steep + 1.2 * gulp)
        for s, q in (('R', 1), ('L', -1)):
            p.turn('ear' + s, right=q * 12, down=7 * wave(t, 0.1, 3))
        for k, bone in enumerate(self.tail):
            p.turn(bone, over=self.ways['tail'] * 0.7 * (k + 1) * 0.5 * math.sin(math.tau * (t - 0.12 * k)))

    def do_browse(self, p, t):
        """Pulling leaves from a bush at the height of the shoulder and above."""
        p.turn('chest', down=-1)
        self.plant(p, {'hoofL': (0.05, 0)})
        pull = bump(t, 0.3, 0.16) + bump(t, 0.8, 0.16)
        self.carry(p, -9 + 7 * pull, -16 + 8 * pull, right=8 * math.sin(math.tau * t))
        p.set('jaw', down=8 * (0.5 + 0.5 * wave(t, 0, 4)))
        self.idle(p, t)

    # ---- lying: on the brisket, one hip under, forelegs folded beneath the chest

    def fold(self, p, k=1.0):
        """Folds the legs under a body that has sunk by the share k; k = 1 lies."""
        w = self.ways
        p.move(z=-w['lie'] * self.h * k)
        p.turn('root', over=-w['lean'] * k).turn('chest', over=w['lean'] * 0.55 * k)

    def lying(self, p, t):
        w, h = self.ways, self.h
        self.fold(p)
        breath = wave(t, 0, 1)
        p.turn('chest', down=-0.7 * breath).move(z=0.003 * h * breath)
        for s, q in (('R', 1), ('L', -1)):
            # wrists on the ground before the chest, cannon bones folded back beside it
            wrist = np.array([self.j['shoulder'][0] + (0.13 if s == 'R' else 0.05), q * (self.w['fore'] + 0.035), 0.045]) * h
            p.reach('arm' + s, 'fore' + s, self.rig['shin' + s], wrist, (-1, 0.35 * q, 0.2))
            p.level('shin' + s, down=(84 if s == 'R' else 88), right=-q * 8)
            p.level('hoof' + s, down=(108 if s == 'R' else 100), right=-q * 8)
        # it lies on its left hip, both hind legs to the right: the upper one drawn up beside the belly, the lower one under it
        for s, hock, foot, pole in (('R', (-0.45, 0.205, 0.05), (-0.10, 0.235), (1, 0.12, 0.35)), ('L', (-0.50, -0.045, 0.045), (-0.17, 0.05), (1, 0.0, -0.6))):
            p.reach('thigh' + s, 'shank' + s, self.rig['cannon' + s], np.array(hock) * h, pole)
            way = np.array([*foot, 0.03]) * h - p.world('cannon' + s)[1]
            turn = math.degrees(math.atan2(way[1], way[0]))
            p.level('cannon' + s, down=-86, right=turn)
            p.level('foot' + s, down=-72, right=turn)
        self.lay_tail(p)

    def lay_tail(self, p, lifted=0.0):
        """The tail of a beast that lies: it hangs down the rump as far as the ground, and from there lies on it, curled round the haunch to the right.
        `lifted`: how far its end is thrown up against the flies, 0 to 1."""
        joints = [np.array(q) for q in self.j['tail']]
        round_ = [104.0, 84.0, 58.0, 40.0]
        for k, bone in enumerate(self.tail):
            v = (joints[k + 1] - joints[k]) * self.h
            long = float(np.linalg.norm(v))
            room = p.world(bone)[1][2] - 0.030 * self.h
            down = max(-0.25, min(1.0, room / long))                                # 1: hangs straight, 0: lies flat
            if k == len(self.tail) - 1:
                down -= 0.75 * lifted
            flat, a = math.sqrt(max(0.0, 1 - down * down)), math.radians(round_[min(k, 3)])
            p.point(bone, shortest((v[0], 0.0, v[1]), (flat * math.cos(a), flat * math.sin(a), -down)))

    def do_lie(self, p, t):
        self.lying(p, t)
        self.lay_tail(p, bump(t, 0.45, 0.24))
        self.carry(p, -4 + 1.5 * wave(t, 0.1), 2, right=-14 + 8 * math.sin(math.tau * t))
        self.flick(p, t)

    def flick(self, p, t):
        e = self.ways['ear']
        p.turn('earR', right=-24 * e * bump(t, 0.3, 0.15)).turn('earL', right=24 * e * bump(t, 0.75, 0.15))

    def do_chew(self, p, t):
        """Chewing the cud, two rounds of the jaw in a cycle: down, across and up."""
        self.lying(p, t)
        self.carry(p, -6, 1 + 1.2 * wave(t, 0.1, 2), right=-10)
        p.set('jaw', down=4.5 - 4.5 * wave(t, 0, 2), right=9 * math.sin(math.tau * 2 * t))
        self.flick(p, t)

    def do_sleep(self, p, t):
        """Asleep, lying, the head laid back against the flank."""
        self.lying(p, t)
        n = 0.8 * wave(t, 0.1)
        p.turn('neck', right=-62, down=24 + n).turn('nape', right=-66, down=18)
        p.level('head', down=16 + n, right=-152)
        self.flick(p, t)

    def do_down(self, p, t):
        """Lies down as cattle do: on to the wrists first, then the hind part sinks."""
        self._between(p, ease(t, 0.0, 0.55), ease(t, 0.42, 1.0), t)

    def do_up(self, p, t):
        """Gets up as cattle do: the hind part first, for a moment it kneels, then the forelegs."""
        self._between(p, 1 - ease(t, 0.45, 1.0), 1 - ease(t, 0.0, 0.55), 1 - t)

    def _between(self, p, fore, hind, t):
        """Between standing and lying: how far down the fore part and the hind part are."""
        from .pose import Pose
        a, c = Pose(self.rig), Pose(self.rig)
        self.do_stand(a, 0.0)
        self.do_lie(c, 0.0)
        w, h = self.ways, self.h
        long = self.j['shoulder'][0] - self.j['hip'][0]
        tilt = math.degrees(math.atan2((fore - hind) * w['lie'], long))
        p.move(z=-w['lie'] * h * hind)
        p.turn('root', down=tilt * 0.6, over=-w['lean'] * hind).turn('chest', down=tilt * 0.4, over=w['lean'] * 0.55 * hind)
        for bones, k in ((('armR', 'foreR', 'shinR', 'hoofR', 'armL', 'foreL', 'shinL', 'hoofL'), fore),
                         (('thighR', 'shankR', 'cannonR', 'footR', 'thighL', 'shankL', 'cannonL', 'footL', *self.tail), hind)):
            for bone in bones:
                n = self.rig.number[bone]
                p.local[n] = part_way(a.local[n], c.local[n], k)
        for s, x in (('R', 0.03), ('L', -0.05)):
            if hind < 0.02:                                     # hind feet stay where they stand while only the fore part sinks
                self.foot(p, 'foot' + s, x)
            else:                                               # and on the way no hoof goes into the ground
                sole = self.rig.soles['foot' + s][0]
                for _ in range(12):
                    if p.at('foot' + s, sole)[2] > 0.004 * h:
                        break
                    p.turn('thigh' + s, down=-4)
        self.carry(p, 14 * math.sin(math.pi * t) - 4 * hind, 8 * math.sin(math.pi * t), right=-14 * hind)

    # ---- shaking, licking, calling

    def do_shake(self, p, t):
        """A quick shake of head and ears against the flies."""
        self.plant(p, {'footR': (0.03, 0), 'footL': (-0.05, 0), 'hoofL': (0.035, 0)})
        k = math.sin(math.pi * t / 0.75) if t < 0.75 else 0.0
        a = math.sin(math.tau * 3 * t) * k
        self.carry(p, 8 * k, 5 * k, right=8 * a, over=20 * a)
        for s in 'RL':
            p.turn('ear' + s, over=27 * math.sin(math.tau * 3 * t - 0.9) * k)
        for i, bone in enumerate(self.tail):
            p.turn(bone, over=self.ways['tail'] * 2 * math.sin(math.tau * (t - 0.1 * i)))

    def do_scratch(self, p, t):
        """Licks its flank, the head laid round to the right."""
        p.turn('chest', right=9, down=1).turn('root', right=-3)
        self.plant(p, {'footR': (0.05, 0.02), 'footL': (-0.05, 0), 'hoofL': (0.05, 0)})
        lick = wave(t, 0, 2)
        p.turn('neck', right=62, down=13).turn('nape', right=66, down=12 + 2 * lick)
        p.level('head', down=2 + 9 * lick, right=158)
        p.set('jaw', down=7 + 5 * wave(t, 0.1, 2))
        self.idle(p, t, 0.8)

    def do_call(self, p, t):
        """Neck out, muzzle up, the mouth open for as long as the voice lasts."""
        voice = ease(t, 0.05, 0.25) * (1 - ease(t, 0.70, 0.95))
        p.turn('chest', down=-1.5 * voice)
        self.plant(p, {'footL': (-0.05, 0), 'hoofL': (0.03, 0)})
        self.carry(p, -6 * voice, self.ways['call'] * voice)
        p.set('jaw', down=self.ways['gape'] * voice * (0.85 + 0.15 * wave(t, 0, 5)))
        for s, q in (('R', 1), ('L', -1)):
            p.turn('ear' + s, right=q * 18 * voice)
        for k, bone in enumerate(self.tail):
            p.turn(bone, over=3 * (k + 1) * math.sin(math.tau * t))

    def do_swim(self, p, t):
        """Only head and back come out of the water: set `sunk` in the lives. The legs go as at a trot."""
        p.turn('root', down=-7).turn('chest', down=1)
        for s, late in (('L', 0.0), ('R', 0.5)):
            a = math.tau * (t - late)
            self.foot(p, 'foot' + s, 0.20 * math.cos(a) - 0.05, 0, 0.12 + 0.07 * math.sin(a), 25 + 20 * math.sin(a))
            self.foot(p, 'hoof' + s, -0.20 * math.cos(a), 0, 0.16 + 0.09 * math.sin(a), 30 + 20 * math.sin(a), bend=34 + 26 * math.sin(a))
        self.carry(p, -6, -16 + 1.5 * wave(t, 0, 2))
        for k, bone in enumerate(self.tail):
            p.turn(bone, down=40 if k == 0 else 6, over=6 * math.sin(math.tau * (t - 0.15 * k)))


def part_way(a, b, k):
    """The turning that lies the share k of the way from a to b."""
    from .pose import quaternion
    p, q = quaternion(a), quaternion(b)
    if p @ q < 0:
        q = -q
    x, y, z, w = (lambda v: v / np.linalg.norm(v))(p * (1 - k) + q * k)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
