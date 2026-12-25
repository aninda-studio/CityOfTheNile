# SPDX-License-Identifier: GPL-3.0-or-later
"""Great works of stone at the desert's edge: the step pyramid and the great pyramid with its white skin."""
from models.works import *

# ---------------------------------------------------------------- the great pyramid
# One tile of this model is about 26 m: the base 9 tiles (230 m), the height 0.636 of it (146.6 m).

PX, PY, SIDE, TALL = 0.55, 0.5, 9.0, 5.72
SLOPE = SIDE / 2 / TALL                 # how far the face draws in for each tile of height
CX, CY = PX + SIDE / 2, PY + SIDE / 2


def _inset(z):
    return z * SLOPE


def _giza_courses():
    """The courses, unequal, thick ones low down and one thick course again a sixth of the way up."""
    rows = courses(TALL, 0.074, 'giza', 0.3, thin=0.72)
    z, out = 0.0, []
    for h in rows:
        if z < TALL * 0.17 <= z + h:
            h = min(0.12, TALL - z)
        h = min(h, TALL - z)
        if h > 0.004:
            out.append((z, h))
        z += h
    return out


def _core(top, low=0.0):
    """The core in level steps of rough blocks up to the height `top`; returns the height really reached."""
    st, chance = Stones(CORE, 'core'), rng('core')
    reach = 0.0
    for z, h in _giza_courses():
        if z + h > top + 0.03:
            break
        reach = z + h
        if reach < low - 0.2:
            continue
        k = _inset(z + h * 0.5) + 0.05
        x0, y0, x1, y1 = PX + k, PY + k, PX + SIDE - k, PY + SIDE - k
        if x1 - x0 < 0.12:
            break
        deep = 0.12
        for side, long in (('s', x1 - x0), ('e', y1 - y0), ('w', y1 - y0)):
            u = chance.uniform(-0.05, 0)
            while u < long - 0.02:
                w = min(chance.uniform(0.09, 0.19), long - u + 0.02)
                if chance.random() > 0.012:         # here and there a block has gone
                    out, d = chance.gauss(0, 0.007), deep * chance.uniform(0.9, 1.1)
                    m, hh = u + w / 2, h * chance.uniform(0.9, 1.03)
                    if side == 's':
                        st.block(x0 + m, y1 - d / 2 + out, z, w - 0.007, d, hh, chance.gauss(0, 1.5), 0.006)
                    elif side == 'e':
                        st.block(x1 - d / 2 + out, y0 + m, z, d, w - 0.007, hh, chance.gauss(0, 1.5), 0.006)
                    else:
                        st.block(x0 + d / 2 - out, y0 + m, z, d, w - 0.007, hh, chance.gauss(0, 1.5), 0.006)
                u += w
    st.lay()
    if reach > 0:
        k = 0.115
        solid(PX + k, PY + k, PX + SIDE - k, PY + SIDE - k, 0, reach - 0.012, min(_inset(reach), SIDE / 2 - k - 0.01), 'joint')
    return reach


def _working_top(z, part=0.45, hole=None):
    """The floor the builders stand on: a finished course, the next one begun from the north, blocks waiting."""
    k = _inset(z) + 0.1
    x0, y0, x1, y1 = PX + k, PY + k, PX + SIDE - k, PY + SIDE - k
    if x1 - x0 < 0.35:
        return
    st = Stones(CORE, f'top{z:.2f}')
    floor(st, x0, y0, x1, y1, z - 0.02, 0.022, 0.15, 0.006, 0.005, hole)
    if x1 - x0 > 1.2:
        floor(st, x0 + 0.03, y0 + 0.03, x1 - 0.03, y0 + (y1 - y0) * part, z, 0.062, 0.14, 0.008, 0.005, hole)
    st.lay()
    chance = rng(f'waiting{z:.2f}')
    if x1 - x0 > 1.6:
        for _ in range(int((x1 - x0) * 1.6)):
            st.block(chance.uniform(x0 + 0.3, x1 - 0.3), chance.uniform(y0 + (y1 - y0) * (part + 0.12), y1 - 0.25), z, 0.17, 0.12, 0.09, chance.uniform(-30, 30), 0.006)
        st.lay()
        scree([(chance.uniform(x0, x1), chance.uniform(y0, y1), z) for _ in range(int(60 * (x1 - x0)))], salt=f'top{z:.2f}')


def _skin(down_to):
    """The white casing from the capstone down to the height `down_to`: close joints, faces nearly but not quite even."""
    z0 = max(0.0, down_to)
    k = _inset(z0)
    x0, y0, x1, y1 = PX + k, PY + k, PX + SIDE - k, PY + SIDE - k
    h = TALL - z0
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (CX, CY, TALL)]
    eps = 0.02
    v = [(x0 + eps, y0 + eps, z0), (x1 - eps, y0 + eps, z0), (x1 - eps, y1 - eps, z0), (x0 + eps, y1 - eps, z0), (CX, CY, TALL - eps * 1.2)]
    mesh(v, [(0, 1, 2, 3), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'joint', name='under')
    st = Stones(TURA, 'skin')
    rows = [hh for z, hh in _giza_courses() if z >= z0 - 0.03]
    lean = SIDE / 2 - k
    ringed(st, x0, y0, x1, y1, z0, h, lean - 0.004, rows, 'swe', length=0.17, gap=0.0012, rough=0.0016, deep=0.022)
    if z0 > 0.05:       # below the finished part the casing is still going on: a broken edge
        q = 0.2
        zz = z0 - q
        kk = _inset(zz)
        a = (PX + kk, PY + SIDE - kk, zz), (PX + SIDE - kk, PY + SIDE - kk, zz), (x1, y1, z0), (x0, y1, z0)
        chance = rng(f'edge{z0:.2f}')
        rows2 = [0.066, 0.068, 0.066]
        for i in range(5):
            u0 = chance.uniform(0, 0.8)
            u1 = min(1, u0 + chance.uniform(0.08, 0.25))
            p = [np.array(c) for c in a]
            lo0, lo1 = p[0] + (p[1] - p[0]) * u0, p[0] + (p[1] - p[0]) * u1
            hi0, hi1 = p[3] + (p[2] - p[3]) * u0, p[3] + (p[2] - p[3]) * u1
            half = chance.choice((0.33, 0.66, 1.0))
            face(st, hi0 + (lo0 - hi0) * half, hi1 + (lo1 - hi1) * half, hi1, hi0, rows2[:max(1, round(half * 3))], length=0.16, gap=0.002, rough=0.003, deep=0.06)
    st.lay()
    # the capstone, one plain piece of the same white stone
    c = 0.085
    v = [(CX - c * SLOPE, CY - c * SLOPE, TALL - c), (CX + c * SLOPE, CY - c * SLOPE, TALL - c), (CX + c * SLOPE, CY + c * SLOPE, TALL - c), (CX - c * SLOPE, CY + c * SLOPE, TALL - c), (CX, CY, TALL + 0.004)]
    mesh(v, [(0, 1, 2, 3), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'tura3', name='capstone')


def _small_pyramid(x, y, s, h, built, white, salt, mean=0.055):
    """One of the queens' pyramids or the king's small extra one; (x, y) its north-west corner."""
    slope = s / 2 / h
    st, chance = Stones(CORE, f'small{salt}'), rng(f'small{salt}')
    z = 0.0
    bare = h * built if white <= 0 else h * (1 - white)
    for hh in courses(h, mean, f'small{salt}', 0.3):
        if z + hh > bare + 0.02 or s / 2 - z * slope < 0.07:
            break
        k = (z + hh / 2) * slope + 0.03
        for side in 'swe':
            u, long = chance.uniform(-0.04, 0), s - 2 * k
            while u < long:
                w = min(chance.uniform(0.07, 0.14), long - u + 0.01)
                o = chance.gauss(0, 0.005)
                p = {'s': (x + k + u + w / 2, y + s - k - 0.045 + o), 'e': (x + s - k - 0.045 + o, y + k + u + w / 2), 'w': (x + k + 0.045 - o, y + k + u + w / 2)}[side]
                st.block(*p, z, *((w - 0.006, 0.09) if side == 's' else (0.09, w - 0.006)), hh * chance.uniform(0.9, 1.03), 0, 0.005)
                u += w
        z += hh
    if z > 0 and white < 1:
        solid(x + 0.07, y + 0.07, x + s - 0.07, y + s - 0.07, 0, z - 0.006, min(z * slope, s / 2 - 0.08), 'core2')
    st.lay()
    if white > 0:
        z0 = h * (1 - white)
        k = z0 * slope
        v = [(x + k + .012, y + k + .012, z0), (x + s - k - .012, y + k + .012, z0), (x + s - k - .012, y + s - k - .012, z0), (x + k + .012, y + s - k - .012, z0), (x + s / 2, y + s / 2, h - 0.012)]
        mesh(v, [(0, 1, 2, 3), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'joint', name='under')
        st = Stones(TURA, f'skin{salt}')
        ringed(st, x + k, y + k, x + s - k, y + s - k, z0, h - z0, s / 2 - k - 0.003, courses(h - z0, mean * 1.1, f'w{salt}', 0.25), 'swe', length=0.13, gap=0.0012, rough=0.0016, deep=0.014)
        st.lay()
    stage.mass(x, y, s, s, h * built, True)


def _levelling(done):
    """The rock cut down to one level in patches, first those of one colour of a chessboard, then the others."""
    x0, y0, x1, y1, cell = 0.12, 0.1, 9.98, 9.95, 0.82

    def flat(x, y):
        i, j = np.floor((x - x0) / cell).astype(int), np.floor((y - y0) / cell).astype(int)
        first = (i + j) % 2 == 0
        order = (j + 0.35 * ((i * 7 + j * 3) % 5)) / 12.5       # they work from the north, not all equally fast
        return np.where(first, order < done * 2, order < done * 2 - 1)

    def height(x, y):
        rough = 0.055 + 0.05 * swell(x, y, 0.9, 5) + 0.035 * swell(x, y, 0.24, 6) + 0.02 * swell(x, y, 0.11, 7)
        return np.where(flat(x, y), 0.012 + 0.002 * swell(x, y, 0.3, 8), np.maximum(0.012, rough))

    def tone(x, y):
        return np.where(flat(x, y), np.where(swell(x, y, 0.5, 9) > 0.1, 1, 0), 2), ('bedrock', 'pave2', 'rockrough')

    with stage.paving():
        terrain(x0, y0, x1, y1, height, tone, 0.082)


def _platform(paved):
    """The levelled rock at the pyramid's foot, then the white pavement laid over it as far as the wall."""
    with stage.paving():
        terrain(0.12, 0.1, 9.98, 9.95, lambda x, y: 0.012 + 0.002 * swell(x, y, 0.3, 8), lambda x, y: (np.where(swell(x, y, 0.5, 9) > 0.1, 1, 0), ('bedrock', 'pave2')), 0.2)
        if paved > 0:
            st = Stones(PAVE + ('tura2',), 'pavement')
            o = 0.34
            floor(st, PX - o, PY + SIDE - 0.05, PX + SIDE + o, PY + SIDE + o, 0.012, 0.012, 0.17, 0.002, 0.002, part=1)
            if paved >= 1:
                floor(st, PX - o, PY, PX + 0.05, PY + SIDE - 0.05, 0.012, 0.012, 0.17, 0.002, 0.002)
                floor(st, PX + SIDE - 0.05, PY, PX + SIDE + o, PY + SIDE - 0.05, 0.012, 0.012, 0.17, 0.002, 0.002)
            st.lay()


def _stone_wall(x, y, w, d, h=0.17, salt=0):
    """A wall of small stones about the precinct."""
    box(x + 0.01, y + 0.01, w - 0.02, d - 0.02, h - 0.012, 'joint', bevel=0)
    st = Stones(('core3', 'pave1', 'tura2'), f'wall{salt}{x:.1f}{y:.1f}')
    rows = [1.1, 0.9, 1.0]
    ringed(st, x, y, x + w, y + d, 0, h, 0.008, rows, 'swe', length=0.11, gap=0.002, rough=0.003, deep=0.012)
    floor(st, x + 0.004, y + 0.004, x + w - 0.004, y + d - 0.004, h - 0.014, 0.018, 0.1, 0.003, 0.002)
    st.lay()
    stage.mass(x, y, w, d, h, True)


# where the upper temple stands: against the middle of the east side
TX, TY, TW, TD, TH = 10.08, 3.98, 1.6, 2.04, 0.5


def _upper_temple(k, roofed):
    """The temple before the east face: limestone walls, a court of black basalt, pillars of red granite."""
    if k <= 0:
        return
    h = TH * k
    st = Stones(TURA + PAVE, 'temple')
    t = 0.13
    with stage.paving():
        box(TX, TY, TW, TD, 0.014, 'pave1', bevel=0)
        cx0, cy0, cx1, cy1 = TX + 0.5, TY + 0.3, TX + TW - 0.2, TY + TD - 0.3
        bs = Stones(('basalt',), 'basalt')
        floor(bs, cx0, cy0, cx1, cy1, 0.014, 0.01, 0.12, 0.002, 0.0025)
        bs.lay()
    walls_at = [(TX, TY, TW, t), (TX, TY + TD - t, TW, t), (TX, TY + t, t, TD - 2 * t), (TX + TW - t, TY + t, t, TD / 2 - t - 0.17), (TX + TW - t, TY + TD / 2 + 0.17, t, TD / 2 - t - 0.17),
                (TX + 0.36, TY + t, 0.1, TD - 2 * t)]
    rows = courses(TH, 0.085, 'temple', 0.25)
    n, z = [], 0
    for r in rows:
        if z + r > h + 0.01:
            break
        n.append(r)
        z += r
    if not n:
        n = rows[:1]
    h = sum(n)
    for x, y, w, d in walls_at:
        box(x + 0.008, y + 0.008, w - 0.016, d - 0.016, h - 0.004, 'joint', bevel=0)
        ringed(st, x, y, x + w, y + d, 0, h, 0.006, n, 'swe', length=0.17, gap=0.0016, rough=0.002, deep=0.012)
        floor(st, x + 0.004, y + 0.004, x + w - 0.004, y + d - 0.004, h - 0.01, 0.014, 0.13, 0.002, 0.002)
        stage.mass(x, y, w, d, h, True)
    st.lay()
    if k > 0.6:     # the pillars, square and thick, a double row on the side of the pyramid
        rs = Stones(ROSE, 'pillars')
        r = 0.052
        spots = []
        for i in range(6):
            x = cx0 + 0.06 + (cx1 - cx0 - 0.12) * i / 5
            spots += [(x, cy0 + 0.05), (x, cy1 - 0.05)]
        for j in range(1, 8):
            y = cy0 + 0.05 + (cy1 - cy0 - 0.1) * j / 8
            spots += [(cx0 + 0.06, y), (cx1 - 0.06, y)]
        for j in range(5):
            spots.append((TX + 0.52 - 0.02, cy0 + 0.2 + 0.26 * j))
        for x, y in spots:
            rs.block(x, y, 0.02, r * 1.7, r * 1.7, TH - 0.09, 0, 0.002)
        rs.lay()
    if roofed:      # the roof over the walk behind the pillars, open to the sky over the court
        rf = Stones(PAVE + ('tura2',), 'roof')
        z = TH - 0.035
        for a in ((TX + 0.02, TY + 0.02, cx0 + 0.13, TY + TD - 0.02), (cx0 + 0.13, TY + 0.02, TX + TW - 0.02, cy0 + 0.11), (cx0 + 0.13, cy1 - 0.11, TX + TW - 0.02, TY + TD - 0.02), (cx1 - 0.12, cy0 + 0.11, TX + TW - 0.02, cy1 - 0.11)):
            floor(rf, *a, z, 0.045, 0.2, 0.002, 0.002)
        rf.lay()


def _causeway(k):
    """The covered way that comes up from the river temple, with the slit in its roof: a short piece of its 825 m."""
    x0, y0 = TX + TW - 0.02, TY + TD / 2
    x1 = 11.98
    if k <= 0:
        return
    long, wide = (x1 - x0) * k, 0.36
    dy = -0.1
    st = Stones(TURA + PAVE, 'causeway')
    h = 0.34 if k >= 1 else 0.12
    for q in (-1, 1):
        a, b = (x0, y0 + q * wide / 2), (x0 + long, y0 + q * wide / 2 + dy * k)
        t = 0.05
        p = [(a[0], a[1] + t, 0), (b[0], b[1] + t, 0), (b[0], b[1] + t, h), (a[0], a[1] + t, h)]
        solid(a[0], min(a[1], b[1]) - t * 0.4, b[0], max(a[1], b[1]) + t * 0.4, 0, h - 0.01, 0, 'joint')
        face(st, *p, [1, 0.9, 1.1], length=0.12, gap=0.002, rough=0.002, deep=0.05)
        if k >= 1:
            st.block((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - q * 0.05, h - 0.01, long, wide / 2 - 0.01, 0.03, 0, 0.002, 'pave1')
    st.lay()


def _ramp_line(z_top):
    """The middle line of the ramp up to the height z_top, in legs along the south face. Nobody knows what the true
    ramp was like: one plain bank of rubble, as steep as the slide that is left in Khufu's alabaster quarry."""
    w = 0.42
    foot_y = PY + SIDE

    def at(x, z, wide=w):
        return (x, foot_y - _inset(z) + wide * 0.5 - 0.02, z)

    legs = [(2.75, 0.62), (7.45, 2.15), (3.75, 3.45), (5.75, 4.3)]
    path = [(2.75, 11.72, 0.02), at(2.75, 0.62)]
    done = 0.62
    if z_top <= 0.62:
        k = max(0.06, z_top) / 0.62
        return [(2.75, 11.72, 0.02), (2.75, 11.72 - (11.72 - (foot_y - _inset(z_top) + 0.1)) * 1.0, max(0.06, z_top))] if k < 1 else path
    for (xa, za), (xb, zb) in zip(legs, legs[1:]):
        if z_top <= za + 0.02:
            break
        t = min(1.0, (z_top - za) / (zb - za))
        path.append(at(xa + (xb - xa) * t, za + (zb - za) * t))
        done = za + (zb - za) * t
    return path


def _ramp(z_top, busy=True):
    path = _ramp_line(z_top)
    foot_y = PY + SIDE

    def ground(x, y):       # the bank stands on the ground before the pyramid, or on the face itself
        return max(0.0, min(TALL, (foot_y - 0.05 - y) / SLOPE))

    out, w = [], 0.42
    for i, (p, q) in enumerate(zip(path, path[1:])):
        run = [p, q]
        if i > 0:       # the turning place at the end of the leg before
            d = -1 if q[0] < p[0] else 1
            run = [(p[0] - d * 0.24, p[1], p[2]), p, q]
        bank(run, w, batter=0.1, foot=ground if i else 0.0, track='track', kerb=0.05, chips=60, salt=i)
        out.append((p, q))
    # posts along the edges, round which the ropes ran
    chance = rng('posts')
    for i, (p, q) in enumerate(out):
        n = int(math.dist(p, q) / 0.62)
        for j in range(1, n):
            t = (j + chance.uniform(-.1, .1)) / n
            x, y, z = (p[k] + (q[k] - p[k]) * t for k in range(3))
            dx, dy = (0.19, 0) if i == 0 else (0, 0.17)
            rod((x + dx, y + dy, z - 0.05), (x + dx, y + dy, z + 0.13), 0.014, 'woodup')
    return out


def _boat_pits(state_):
    """Two long pits south of the pyramid, roofed with great slabs over a boat taken to pieces."""
    if state_ <= 0:
        return
    for i, x in enumerate((3.75, 6.0)):
        y, w, d = 10.32 + 0.03 * i, 1.5, 0.17
        st = Stones(('tura2', 'pave1', 'core3'), f'pit{i}')
        with stage.paving():
            box(x - 0.05, y - 0.05, w + 0.1, d + 0.1, 0.012, 'bedrock', bevel=0)
            box(x, y, w, d, 0.004, 'dark', z=0.011, bevel=0)
            n = 20
            for j in range(n):
                if state_ < 1 and j > n * (0.55 if i else 1.1):
                    break
                st.block(x + w * (j + 0.5) / n, y + d / 2 + st.chance.uniform(-.006, .006), 0.014, w / n - 0.006, d + 0.06, 0.03 * st.chance.uniform(0.8, 1.2), 0, 0.003)
        st.lay()


GIZA = (0.0, 0.5, 1.0, 1.5, 2.0, 2.35, 2.7, 3.0, 3.5, 4.0, 4.35, 4.7, 5.0, 5.3, 5.6, 5.85, 6.0)


@model('pyramid', 12, 12, ppt=64, steps=GIZA, site=False, hurt=False, uneven=0.25, margin=(0.35, 0.6, 1.4, 0.35))
def pyramid():
    at = stage_at()
    done = at >= 6
    level = share(0)
    high = (0.3 * share(2) + 0.16 * share(3) + 0.54 * share(4)) * TALL
    white = share(5, 0, 0.87)
    bare = TALL * (1 - white)
    if level < 1:
        _levelling(level)
        pegs(0.2, 0.16, 11.6, 9.95, 0.8)
    else:
        _platform(0 if at < 5.6 else 0.5 if not done else 1)
    # the great body
    if high > 0:
        if high >= TALL - 1e-6:
            if bare > 0:
                _core(bare + (0.0 if white > 0 else 1), 0)
            if white > 0:
                _skin(bare)
        else:
            hole = None
            if 3 <= at < 4:
                hole = (CX - 0.5, CY - 0.1, CX + 0.5, CY + 0.55)
            z = _core(high)
            _working_top(z, 0.4 + 0.3 * ((at * 7) % 1), hole)
            if hole:
                _chamber(z, hole, share(3))
    ramped = 0 < high and bare > 0.35
    legs = _ramp(min(high, bare) if high < TALL or white > 0 else 4.3) if ramped else []
    _causeway(1.0 if at >= 5.6 else 0.6 if at >= 2 else share(1) * 0.6)
    _upper_temple(share(5, 0.1, 0.8), at >= 5.85)
    # the queens' pyramids in a row, the king's small extra one before the corner
    for i, (y, s) in enumerate(((6.24, 1.8), (8.12, 1.8), (10.02, 1.72))):
        k = share(4, 0.12 + 0.22 * i, 0.62 + 0.18 * i)
        if k > 0:
            _small_pyramid(10.16 + 0.02 * i, y, s, s * 0.636, k, share(5, 0.12 + 0.12 * i, 0.55 + 0.12 * i), i)
    if share(5, 0.3, 0.8) > 0:
        _small_pyramid(8.72, 10.42, 0.85, 0.54, 1.0, share(5, 0.5, 0.84), 'extra', 0.045)
    _boat_pits(share(5, 0.3, 0.8))
    if at >= 5.85:
        for a in ((0.05, 10.0, 3.9, 0.09), (4.35, 10.0, 5.62, 0.09), (0.05, 0.12, 0.09, 9.9), (9.94, 6.1, 0.09, 3.95), (9.94, 0.12, 0.09, 3.8)):
            _stone_wall(*a)
    _giza_yard(at, high, bare, legs, done)


def _chamber(z, hole, k):
    """The king's chamber in the open: a room of red granite, then the great beams laid across it."""
    x0, y0, x1, y1 = hole
    st = Stones(ROSE, 'chamber')
    box(x0 - 0.02, y0 - 0.02, x1 - x0 + 0.04, y1 - y0 + 0.04, 0.012, 'joint', z=z - 0.02, bevel=0)
    t = 0.12
    h = 0.12 + 0.1 * k
    for a in ((x0, y0, x1, y0 + t), (x0, y1 - t, x1 - 0.2, y1), (x0, y0 + t, x0 + t, y1 - t), (x1 - t, y0 + t, x1, y1 - t)):
        floor(st, *a, z - 0.01, h, 0.17, 0.008, 0.003)
    if k > 0.3:
        n = 7
        for i in range(round(n * min(1, k * 0.9))):
            st.block(x0 + 0.07 + (x1 - x0 - 0.14) * (i + 0.5) / n, (y0 + y1) / 2 + st.chance.uniform(-.015, .015), z + h - 0.01, (x1 - x0 - 0.14) / n - 0.008, y1 - y0 - 0.1, 0.09, 0, 0.003)
    for i, (dx, dy) in enumerate(((1.0, 0.42), (1.16, 0.2), (1.34, 0.45))):
        st.block(x0 + 0.2 + dx, y1 + dy - 0.2, z, 0.12, 0.42, 0.1, 6 - 5 * i, 0.004)
    st.lay()


def _giza_yard(at, high, bare, legs, done):
    """What lies about, and who works where."""
    chance = rng('yard')
    if at < 1:
        spill(10.8, 2.4, 0.8, 260)
        spill(10.6, 8.0, 0.9, 320)
        spill(3.4, 10.9, 1.0, 360)
        heap(10.9, 2.3, 0.55, 0.16, 'chips', rough=0.16)
        heap(10.75, 8.1, 0.7, 0.2, 'chips', rough=0.16, seed=4)
        heap(3.2, 11.0, 0.8, 0.18, 'chips', rough=0.16, seed=6, squash=0.7)
        with item():
            tools(6.2, 10.6)
            tools(1.0, 10.5, 1)
        with working():
            y = 1.2 + 7.2 * at
            for i, (x, dy, act, f) in enumerate(((1.6, 0.1, 'hammer', 'e'), (2.05, 0.35, 'hammer', 'n'), (4.1, 0.9, 'hammer', 'w'), (4.6, 0.75, 'chisel', 's'), (6.9, 0.2, 'hammer', 'e'), (7.5, 0.6, 'hammer', 'w'), (8.6, 0.15, 'chisel', 'n'))):
                person(x, y + dy, act, f, wear='loin')
            person(3.1, y + 0.6, 'yoke', 's', wear='loin')
            person(5.6, y + 1.0, 'yoke', 's', wear='loin', phase=0.4)
            person(9.8, 5.2, 'yoke', 's', wear='loin', phase=0.2)
            person(6.0, 10.2, 'write', 'n', wear='long')
        return
    if not done:
        spill(2.0, 11.2, 1.2, 420, squash=0.5)
        spill(8.4, 11.4, 0.9, 260, squash=0.4)
        if at < 5.85:
            stock(4.4, 11.2, 11, salt=1, rows=4)
            stock(6.0, 11.45, 6, salt=2)
            stock(7.6, 11.1, 5, tones=TURA if at >= 4.7 else CORE, salt=3)
        if at < 4.1:
            stock(10.5, 8.6, 9, salt=4)
            spill(11.0, 9.6, 0.7, 160)
        if 1.4 < at < 3.6:      # granite from Aswan: the beams for the chamber
            stock(10.5, 7.2, 4, (0.44, 0.13, 0.13), ROSE, 5, rows=1, two=False)
        if at >= 1.5 and at < 5:
            stock(10.4, 2.6, 6, tones=PAVE, salt=6)
        with item():
            tools(3.5, 11.3, 2)
            tools(9.0, 11.2, 3)
            tall_jar(9.3, 11.0)
            tall_jar(9.38, 11.05)
        haul(3.55, 11.82, heading=180, men=0 if at >= 2 else 6, water=at < 2, behind=at < 2)
        haul(6.4, 10.9, heading=182, men=5, tone='core1')
    if at < 2 and not done:
        with working():
            for x, y, act, f in ((10.6, 5.2, 'lever', 's'), (10.9, 4.6, 'lever', 'n'), (11.3, 4.4, 'chisel', 'w'), (4.8, 10.8, 'chisel', 's'), (5.0, 11.7, 'polish', 'n')):
                person(x, y, act, f, wear='loin')
            person(9.2, 10.4, 'write', 'n', wear='long')
        return
    if legs:
        # a team on the way up each leg that is long enough
        for i, (p, q) in enumerate(legs[:3]):
            long = math.dist(p[:2], q[:2])
            if long < 1.9:
                continue
            t = 0.12 if i == 0 else 0.3
            x, y, z = (p[k] + (q[k] - p[k]) * t for k in range(3))
            head = math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))
            haul(x, y, z + 0.008, head, (q[2] - p[2]) / long, 5 if long > 2 else 4, water=i != 1, behind=i != 2)
    if 0 < high < TALL * 0.96:
        k = _inset(high) + 0.3
        with working():
            y1 = PY + SIDE - k
            wide = SIDE - 2 * k
            if wide > 1:
                for u, v, act, f in ((0.15, 0.1, 'lever', 'n'), (0.22, 0.3, 'lever', 'n'), (0.8, 0.2, 'lever', 'w'), (0.9, 0.5, 'chisel', 's'), (0.62, 0.12, 'yoke', 'n')):
                    person(PX + k + wide * u, y1 - min(0.8, wide * 0.3) * v * 2, act, f, wear='loin', z=high)
                person(PX + k + wide * 0.45, y1 - 0.1, 'stand', 'n', wear='long', holds='staff', z=high)
    if 5 <= at < 6:
        with working():
            for x, y, act, f in ((10.6, 9.0 if at < 5.1 else 6.05, 'chisel', 's'), (8.3, 11.0, 'polish', 'e'), (7.7, 11.6, 'chisel', 'n'), (9.5, 10.2, 'write', 'w')):
                person(x, y, act, f, wear='long' if act == 'write' else 'loin')
    if done:
        door_y = TY + TD / 2 - 0.1
        stage.door(11.96, door_y + 0.02)
        with working():
            person(11.86, 5.75, 'stroll', 'n', wear='priest')
            person(11.4, 6.12, 'walk', 'e', wear='priest', phase=0.2)
            person(11.05, 5.05, 'offer', 'w', wear='priest', holds='tray')
            person(5.0, 11.2, 'walk', 'e', wear='long', phase=0.3)
            person(4.6, 11.35, 'walk', 'e', phase=0.7, holds='jar')
            person(9.95, 11.3, 'watch', 's', wear='kilt', holds='staff')
