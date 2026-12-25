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
                w = min(chance.uniform(0.1, 0.23), long - u + 0.02)
                if chance.random() > 0.012:         # here and there a block has gone
                    out, d = chance.gauss(0, 0.007), deep * chance.uniform(0.9, 1.1)
                    m, hh = u + w / 2, h * chance.uniform(0.9, 1.03)
                    if side == 's':
                        st.block(x0 + m, y1 - d / 2 + out, z, w - 0.003, d, hh, chance.gauss(0, 1.0), 0.0035)
                    elif side == 'e':
                        st.block(x1 - d / 2 + out, y0 + m, z, d, w - 0.003, hh, chance.gauss(0, 1.0), 0.0035)
                    else:
                        st.block(x0 + d / 2 - out, y0 + m, z, d, w - 0.003, hh, chance.gauss(0, 1.0), 0.0035)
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
    slabs(CORE + ('ramptop',), x0, y0, x1, y1, z - 0.02, 0.15, 0.022, 'core2')
    st = Stones(CORE, f'top{z:.2f}')
    if x1 - x0 > 1.2:       # the next course, begun from the north; its front runs on by fits and starts
        n = 7
        for i in range(n):
            a, b = x0 + 0.03 + (x1 - x0 - 0.06) * i / n, x0 + 0.03 + (x1 - x0 - 0.06) * (i + 1) / n
            floor(st, a, y0 + 0.03, b, y0 + (y1 - y0) * part * st.chance.uniform(0.75, 1.15), z, 0.06, 0.15, 0.005, 0.0025, hole)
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
    st = Stones(TURA, 'skin')
    rows = [hh for z, hh in _giza_courses() if z >= z0 - 0.03]
    lean = SIDE / 2 - k
    smooth_body(TURA, x0, y0, x1, y1, z0, h, lean - 0.004, rows, length=0.22, wave=0.0015, salt='giza')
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
        smooth_body(TURA, x + k, y + k, x + s - k, y + s - k, z0, h - z0, s / 2 - k - 0.003, courses(h - z0, mean * 1.1, f'w{salt}', 0.25), length=0.16, wave=0.001, salt=salt)
    stage.mass(x, y, s, s, h * built, True)


def _levelling(done):
    """The rock cut down to one level in patches, first those of one colour of a chessboard, then the others."""
    x0, y0, x1, y1, cell = 0.12, 0.1, 9.98, 9.95, 0.82

    def flat(x, y):
        x, y = x + 0.05 * swell(x, y, 0.5, 11) + 0.09 * np.sin(np.floor((y - y0) / cell) * 2.4), y + 0.05 * swell(x, y, 0.5, 12)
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
            o, light = 0.34, ('pave1', 'tura2')
            slabs(light, PX - o, PY + SIDE - 0.05, PX + SIDE + o, PY + SIDE + o, 0.012, 0.15)
            if paved >= 1:
                slabs(light, PX - o, PY, PX + 0.05, PY + SIDE - 0.05, 0.012, 0.15)
                slabs(light, PX + SIDE - 0.05, PY, PX + SIDE + o, PY + SIDE - 0.05, 0.012, 0.15)
                slabs(light, PX - o, PY - o, PX + SIDE + o, PY, 0.012, 0.15)


def _set_out(k):
    """The square of the pyramid marked on the rock: a cord on stakes outside its foot, and the first course begun
    from the corners. Rows of small holes for older stakes stay in the rock."""
    pegs(PX - 0.13, PY - 0.13, PX + SIDE + 0.13, PY + SIDE + 0.13, 0.42, 0.09)
    chance = rng('holes')
    st = Stones(('clay',), 'holes')
    for i in range(20):
        u = 0.42 * i + 0.3
        for x, y in ((PX + u, PY + SIDE + 0.27), (PX - 0.3, PY + u), (PX + SIDE + 0.27, PY + u)):
            st.block(x + chance.gauss(0, 0.012), y + chance.gauss(0, 0.012), 0.012, 0.03, 0.026, 0.004)
    st.lay()
    scree([(chance.uniform(0.2, 9.9), chance.uniform(0.2, 9.9), 0.012) for _ in range(500)], salt='floor')
    st, h = Stones(CORE, 'first'), _giza_courses()[0][1]
    reach = SIDE * (0.06 + 0.44 * k)
    for (cx, dx), (cy, dy) in ((a, b) for a in ((PX, 1), (PX + SIDE, -1)) for b in ((PY, 1), (PY + SIDE, -1))):
        for row in range(1 + round(3 * k)):
            for way in 'xy':
                u = 0.05 + 0.13 * row
                while u < reach * chance.uniform(0.8, 1.05) - row * 0.3:
                    w = chance.uniform(0.12, 0.24)
                    a, b = u + w / 2, 0.12 + 0.135 * row
                    if way == 'x':
                        st.block(cx + dx * a, cy + dy * b, 0.012, w - 0.004, 0.128, h * chance.uniform(0.94, 1.04), chance.gauss(0, 1), 0.003)
                    else:
                        st.block(cx + dx * b, cy + dy * (a + 0.13), 0.012, 0.128, w - 0.004, h * chance.uniform(0.94, 1.04), chance.gauss(0, 1), 0.003)
                    u += w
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
        cx0, cy0, cx1, cy1 = TX + 0.38, TY + 0.13, TX + TW - 0.13, TY + TD - 0.13
        slabs(('basalt', 'basalt2'), cx0, cy0, cx1, cy1, 0.014, 0.13, 0.008, 'basalt')
    walls_at = [(TX, TY, TW, t), (TX, TY + TD - t, TW, t), (TX, TY + t, t, TD - 2 * t), (TX + TW - t, TY + t, t, TD / 2 - t - 0.17), (TX + TW - t, TY + TD / 2 + 0.17, t, TD / 2 - t - 0.17),
                (TX + 0.28, TY + t, 0.1, TD - 2 * t)]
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
    if k > 0.6:     # the pillars, square and thick, all round the court, a second row on the side of the pyramid
        rs = Stones(ROSE, 'pillars')
        g = 0.09        # the walk behind them
        spots = [(cx0 + g + (cx1 - cx0 - 2 * g) * i / 5, y) for i in range(6) for y in (cy0 + g, cy1 - g)]
        spots += [(x, cy0 + g + (cy1 - cy0 - 2 * g) * j / 9) for j in range(1, 9) for x in (cx0 + g, cx1 - g)]
        spots += [(TX + 0.21, cy0 + 0.2 + 0.2 * j) for j in range(6)]
        for x, y in spots:
            rs.block(x, y, 0.02, 0.066, 0.066, TH - 0.09, 0, 0.002)
        rs.lay()
        if roofed:      # the roof over the walk behind the pillars; the court itself is open to the sky
            z, r = TH - 0.05, g + 0.035
            for a in ((TX + 0.02, TY + 0.02, cx0 + r, TY + TD - 0.02), (cx0 + r, TY + 0.02, TX + TW - 0.02, cy0 + r), (cx0 + r, cy1 - r, TX + TW - 0.02, TY + TD - 0.02), (cx1 - r, cy0 + r, TX + TW - 0.02, cy1 - r)):
                slabs(('pave1', 'tura2'), *a, z, 0.17, 0.04, 'tura2')
            with core():        # slits that let light into the rooms behind
                for j in range(5):
                    box(TX + 0.2, TY + 0.3 + 0.34 * j, 0.05, 0.1, 0.004, 'dark', z=TH - 0.008, bevel=0)


def _causeway(k):
    """The covered way that comes up from the river temple, with the slit in its roof: a short piece of its 825 m."""
    x0, y0, x1 = TX + TW - 0.01, TY + TD / 2, 11.98
    if k <= 0:
        return
    tone = Stones(('tura2', 'pave1'), 'causeway')
    for q, y in ((-1, y0 - 0.16), (1, y0 + 0.16)):
        h = 0.36 if k >= 1 else 0.13
        long = x1 - x0 if k >= 1 else (x1 - x0) * min(1, 0.3 + k)
        n = max(1, round(long / 0.1))
        for i in range(n):
            for j in range(3 if k >= 1 else 1):
                tone.block(x1 - long * (i + 0.5) / n, y, h / (3 if k >= 1 else 1) * j, long / n - 0.002, 0.06, h / (3 if k >= 1 else 1) - 0.002, 0, 0.002)
        stage.mass(x1 - long, y - 0.03, long, 0.06, h, True)
        if k >= 1:
            for i in range(3):
                tone.block(x0 + (x1 - x0) * (i + 0.5) / 3, y - q * 0.055, h, (x1 - x0) / 3 - 0.002, 0.17, 0.035, 0, 0.002)
    tone.lay()
    if k >= 1:
        box(x0, y0 - 0.15, x1 - x0, 0.3, 0.2, 'dark', bevel=0)


def _ramp_line(z_top):
    """The middle line of the ramp up to the height z_top, in legs along the south face. Nobody knows what the true
    ramp was like: one plain bank of rubble, as steep as the slide that is left in Khufu's alabaster quarry."""
    w = 0.48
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

    out, w = [], 0.48
    for i, (p, q) in enumerate(zip(path, path[1:])):
        run = [p, q]
        if i > 0:       # the turning place at the end of the leg before
            d = -1 if q[0] < p[0] else 1
            run = [(p[0] - d * 0.27, p[1], p[2]), p, q]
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
        pegs(0.2, 0.16, 9.92, 9.9, 0.8)
    else:
        _platform(0 if at < 5.6 else 0.5 if not done else 1)
        if at < 2.3:
            _set_out(share(1))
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


# ---------------------------------------------------------------- the step pyramid
# One tile is about 20 m: the base 6 by 5.4 tiles (121 by 109 m), six steps, 3 tiles (60 m) in all.

ZX, ZY, ZW, ZD = 0.3, 1.02, 6.0, 5.4
LIFTS = (0.53, 0.51, 0.50, 0.50, 0.49, 0.47)
SET, LEAN = 0.38, 0.17
ZCX, ZCY = ZX + ZW / 2, ZY + ZD / 2


def _tier(j, body=None):
    """Ground rectangle and lower edge of a step; `body` (w, d) for the smaller monument inside."""
    w, d = body or (ZW, ZD)
    z = sum(LIFTS[:j])
    return ZCX - w / 2 + SET * j, ZCY - d / 2 + SET * j, ZCX + w / 2 - SET * j, ZCY + d / 2 - SET * j, z


def _step(j, part=1.0, white=False, body=None):
    """One step: thin level courses of small grey-brown stones, faces that lean in; or its white casing."""
    if part <= 0:
        return
    x0, y0, x1, y1, z = _tier(j, body)
    h = LIFTS[j] * part
    lean = LEAN * part
    base = z - 0.01 if j else 0
    if white:
        smooth_body(TURA, x0, y0, x1, y1, base, h, lean, courses(LIFTS[j], 0.036, f'cased{j}', 0.25), length=0.13, wave=0.0015, salt=f'step{j}')
        slabs(('pave1', 'tura2', 'tura1'), x0 + lean, y0 + lean, x1 - lean, y1 - lean, base + h - 0.012, 0.13, 0.012, 'tura2', salt=j)
        stage.mass(x0, y0, x1 - x0, y1 - y0, z + h, True)
        return
    solid(x0 + 0.012, y0 + 0.012, x1 - 0.012, y1 - 0.012, base, h - 0.006, lean, 'saq2')
    st = Stones(SAQQARA, f'step{j}{body}')
    rows = courses(LIFTS[j], 0.047, f'lift{j}', 0.3)
    n, zz = [], 0
    for r in rows:
        if zz + r > h + 0.012:
            break
        n.append(r)
        zz += r
    k = lean * zz / h if h else 0
    if n:
        ringed(st, x0, y0, x1, y1, base, zz, k, n, 'swe', length=0.085, gap=0.002, rough=0.005, deep=0.02)
        floor(st, x0 + k, y0 + k, x1 - k, y1 - k, base + zz - 0.012, 0.014, 0.12, 0.005, 0.004)
    st.lay()


def _shaft(k):
    """The burial shaft, seven metres square, sinking under its beams; what comes up is heaped beside it."""
    s = 0.44
    x, y = ZCX - s / 2, ZCY - s / 2
    with stage.paving():
        box(x - 0.1, y - 0.1, s + 0.2, s + 0.2, 0.03, 'pave2', bevel=0.004)
        st = Stones(('saq3', 'pave1'), 'rim')
        for a in ((x - 0.1, y - 0.1, x + s + 0.1, y), (x - 0.1, y + s, x + s + 0.1, y + s + 0.1), (x - 0.1, y, x, y + s), (x + s, y, x + s + 0.1, y + s)):
            floor(st, *a, 0.02, 0.035, 0.12, 0.006, 0.003)
        st.lay()
        # what is seen of its north side goes down into the dark
        shades = ('bedrock', 'rockrough', 'clay', 'dark')
        depth = 0.12 + 0.3 * k
        cut = [0, depth * 0.35, depth * 0.65, depth * 0.85, s]
        for m, a, b in zip(shades, cut, cut[1:]):
            box(x, y + a, s, max(0.004, b - a), 0.004, m, z=0.031, bevel=0)
    for i, dy in enumerate((0.1, 0.27)):
        rod((x - 0.16, y + dy, 0.075), (x + s + 0.18, y + dy + 0.01 * i, 0.075), 0.024, 'trunk')
    tube([(x + 0.2, y + 0.1, 0.1), (x + 0.2, y + 0.16, 0.05), (x + 0.21, y + 0.2, 0.034)], 0.006, 'rope', n=4)
    tube([(x + 0.2, y + 0.1, 0.1), (x + 0.23, y - 0.3, 0.05), (x + 0.3, y - 0.7, 0.02)], 0.006, 'rope', n=4)


def _bench(k):
    """The first monument: a square stone bench 63 m a side, cased in white; then widened twice, a little lower."""
    s, h = 3.15, 0.4
    x, y = ZCX - s / 2, ZCY - s / 2
    if k < 1:
        solid(x + 0.012, y + 0.012, x + s - 0.012, y + s - 0.012, 0, h * k - 0.006, 0.06 * k, 'saq2')
        st = Stones(SAQQARA, 'bench')
        ringed(st, x, y, x + s, y + s, 0, h * k, 0.06 * k, courses(h * k, 0.045, 'bench', 0.3), 'swe', length=0.09, gap=0.002, rough=0.005, deep=0.02)
        floor(st, x + 0.05, y + 0.05, x + s - 0.05, y + s - 0.05, h * k - 0.012, 0.014, 0.12, 0.006, 0.004, (ZCX - 0.24, ZCY - 0.24, ZCX + 0.24, ZCY + 0.24))
        floor(st, x + 0.08, y + 0.08, x + s - 0.08, y + 1.1, h * k, 0.045, 0.11, 0.006, 0.004)
        st.lay()
        return
    o = 0.2
    for q, hh, tones in ((o, h - 0.045, 'a'), (0, h, 'b')):
        a = (x - q, y - q, x + s + q + (0.42 if q else 0), y + s + q)
        smooth_body(TURA, *a, 0, hh, 0.06, courses(hh, 0.04, f'bench{q}', 0.25), length=0.13, wave=0.0015, salt=f'bench{q}')
        slabs(('pave1', 'pave2', 'tura2'), a[0] + 0.06, a[1] + 0.06, a[2] - 0.06, a[3] - 0.06, hh - 0.012, 0.13, 0.012, 'tura2', salt=q)
    stage.mass(x - o, y - o, s + 2 * o + 0.42, s + 2 * o, h, True)


def _step_ramps(top, body=None):
    """Banks of rubble from step to step up the south side, as far as the builders have come. [guess, kept plain]"""
    legs = []
    for j in range(6):
        z0, z1 = sum(LIFTS[:j]), sum(LIFTS[:j + 1])
        if z0 > top - 0.12:
            break
        x0, y0, x1, y1, _ = _tier(j, body)
        w = 0.36 if j == 0 else 0.22
        y = y1 + w / 2 - 0.02 if j == 0 else y1 + 0.095
        run = 2.1 if j == 0 else min(1.75, (x1 - x0) * 0.7)
        mid = ZCX + (0.5 if j % 2 == 0 else -0.35)
        a, b = (mid - run / 2, mid + run / 2) if j % 2 == 0 else (mid + run / 2, mid - run / 2)
        t = min(1.0, (top - z0) / (z1 - z0))
        p, q = (a, y, z0 + 0.012), (a + (b - a) * t, y - 0.1 * t, z0 + (z1 - z0) * t - 0.01)
        bank([p, q], w, 'rampside', batter=0.06, foot=z0 - 0.004, track='track' if j == 0 else None, kerb=0.03, chips=25, salt=f'z{j}')
        legs.append((p, q))
    return legs


def _precinct(k):
    """A stretch of the great wall, ribbed like the brick walls of the first kings but in fine white stone, with
    the one true way in near the south end of its east side; behind it hall, court and chapels."""
    if k <= 0:
        return
    h = 0.52
    st = Stones(('turawall',), 'precinct')

    def rise(u0, u1):           # it goes up in stretches, from the corner outwards
        def height(q):
            u = u0 + (u1 - u0) * q
            s = min(1.0, max(0.0, k * 1.35 - 0.35 * u))
            return h if s >= 1 else round(h * s / 0.13) * 0.13
        return height

    south = Ribbed(0.42, 7.64, 7.46, 's', 0.27, 0.155, 0.05, 0.05, 1)
    east = Ribbed(7.61, 1.3, 6.4, 'e', 0.27, 0.155, 0.05, 0.05, 2)
    coat = lambda q: 'turawall'  # noqa: E731
    gate = (5.42, 5.72)
    south.raise_(st, rise(1, 0), coat, 'pave1', 3)
    east.raise_(st, rise(1, 0), coat, 'pave1', 3, skip=gate)
    ends = [(south, -0.3, 0.02, h), (east, -0.3, 0.02, h), (east, gate[0] - 0.34, gate[0], h + 0.02), (east, gate[1], gate[1] + 0.34, h + 0.02)]
    if k >= 1:          # bastions: at the ends, beside the gate, and the false gates at uneven distances
        for wall, u0, u1, hh in ends:
            wall.lump(st, u0, u1, -0.02, 0.33, 0, hh, 'turawall')
            wall.lump(st, u0 + 0.01, u1 - 0.01, 0, 0.3, hh - 0.004, hh + 0.012, 'pave1')
            for t in (0.16, 0.5, 0.84):
                c = u0 + (u1 - u0) * t
                wall.lump(st, c - 0.035, c + 0.035, 0.3, 0.355, 0, hh, 'turawall')
        for u in (0.86, 2.62, 5.3):
            south.lump(st, u, u + 0.46, 0, 0.3, 0, h + 0.004, 'turawall')
            for c in (u + 0.05, u + 0.41):
                south.lump(st, c - 0.05, c + 0.05, 0.28, 0.345, 0, h, 'turawall')
            for c in (u + 0.165, u + 0.295):        # the two leaves of a door that is carved shut
                south.lump(st, c - 0.058, c + 0.058, 0.28, 0.315, 0, h - 0.1, 'tura3')
        stage.door(7.93, 6.88)
        box(7.6, 6.74, 0.3, 0.26, 0.014, 'pave1', bevel=0)
    st.lay()
    stage.mass(0.4, 7.62, 7.5, 0.3, h, True)
    if k < 0.75:
        return
    # the long entrance hall, forty ribbed columns under its flat roof, small windows high in its walls
    x0, x1, y0, y1, hh = 4.45, 7.6, 6.72, 7.06, 0.4
    smooth_body(TURA, x0, y0, x1, y1, 0, hh, 0.006, courses(hh, 0.04, 'hall', 0.2), length=0.13, wave=0.001, salt='hall')
    slabs(('pave1', 'tura2'), x0 - 0.01, y0 - 0.01, x1, y1 + 0.012, hh, 0.13, 0.03, 'tura2', salt='hall')
    stage.mass(x0, y0, x1 - x0, y1 - y0, hh, True)
    for i in range(20):
        box(x0 + 0.11 + 0.15 * i, y1 - 0.012, 0.03, 0.02, 0.05, 'dark', z=hh - 0.085, bevel=0)
    smooth_body(TURA, x0 - 0.42, y0 - 0.05, x0, y1 + 0.05, 0, hh + 0.03, 0.006, courses(hh, 0.04, 'hall2', 0.2), length=0.13, wave=0.001, salt='hall2')
    slabs(('pave1', 'tura2'), x0 - 0.43, y0 - 0.06, x0 + 0.01, y1 + 0.06, hh + 0.03, 0.13, 0.03, 'tura2', salt='hall2')
    box(x0 - 0.27, y1 + 0.045, 0.15, 0.012, 0.3, 'dark', bevel=0)
    # the festival court: two rows of narrow dummy chapels, some with arched roofs, solid rubble behind their fronts
    chance = rng('chapels')
    for col, (cx, w) in enumerate(((6.47, 0.3), (7.22, 0.3))):
        y = 2.0
        for i in range(13 if col == 0 else 12):
            d = 0.27 * chance.uniform(0.93, 1.07)
            hc = 0.36 + 0.05 * ((i + col) % 3 == 0)
            arched = (i * 5 + col * 2) % 3 != 0
            _chapel(cx, y, w, d - 0.02, hc, arched, 1 if col == 0 else -1)
            y += d + 0.012
    if k < 1:
        return
    # the great south court: two curved markers, the altar with its ramp, the wall of the cobras
    for x in (1.35, 3.3):
        for dx in (-0.075, 0.075):
            lathe(x + dx, 7.02, [(0.07, 0), (0.07, 0.12), (0.06, 0.125)], 'tura1', n=14, squash=0.8)
    box(2.2, 6.5, 0.3, 0.24, 0.1, 'tura2', bevel=0.004)
    mesh([(2.27, 6.74, 0), (2.43, 6.74, 0), (2.43, 6.74, 0.1), (2.27, 6.74, 0.1), (2.27, 7.0, 0), (2.43, 7.0, 0)], [(0, 1, 5, 4), (3, 2, 5, 4), (0, 3, 4), (1, 2, 5), (0, 1, 2, 3)], 'tura2', name='altar_ramp')
    smooth_body(TURA, 0.14, 6.84, 0.98, 7.16, 0, 0.4, 0.006, courses(0.4, 0.04, 'cobra', 0.2), length=0.13, wave=0.001, salt='cobra')
    slabs(('pave1', 'tura2'), 0.14, 6.84, 0.98, 7.16, 0.4, 0.13, 0.012, 'tura2', salt='cobra')
    for i in range(12):         # a row of cobras, heads raised, along its top
        x = 0.18 + 0.068 * i
        lathe(x, 7.13, [(0.018, 0), (0.026, 0.03), (0.027, 0.055), (0.012, 0.075), (0.014, 0.09), (0.004, 0.097)], 'tura3', 0.41, n=8, squash=0.6)
    _north_temple()


def _chapel(x, y, w, d, h, arched, way):
    """A dummy chapel: a narrow house of stone, its roof arched from front to back or curved like a mat."""
    n, out = 7, []
    for i in range(n + 1):
        t = i / n
        up = (h + 0.075 * math.sin(math.pi * (0.08 + 0.84 * t))) if arched else h + 0.05 * (1 - (t if way > 0 else 1 - t)) ** 0.7
        out.append((t, up))
    v, k = [], n + 1
    if arched:      # the arch springs from the side walls, so the ridge runs into the building
        for xx in (x, x + w):
            v += [(xx, y + d * t, 0) for t, _ in out] + [(xx, y + d * t, z) for t, z in out]
    else:
        for yy in (y, y + d):
            v += [(x + w * t, yy, 0) for t, _ in out] + [(x + w * t, yy, z) for t, z in out]
    f = []
    for i in range(n):
        f += [(i, i + 1, k + i + 1, k + i), (2 * k + i, 2 * k + i + 1, 3 * k + i + 1, 3 * k + i), (k + i, k + i + 1, 3 * k + i + 1, 3 * k + i)]
    f += [(0, k, 3 * k, 2 * k), (n, k + n, 3 * k + n, 2 * k + n)]
    mesh(v, f, 'tura1' if arched else 'tura2', name='chapel')
    front = x + w if way > 0 else x
    for t in (0.18, 0.5, 0.82):         # thin columns, half sunk in the front
        rod((front, y + d * t, 0), (front, y + d * t, h * 0.94), 0.012, 'tura3', n=6)


def _north_temple():
    """The king's temple against the north side: thick white walls, two small open courts, flat stone roofs."""
    x0, y0, x1, y1, h = 2.1, 0.1, 4.75, 0.98, 0.34
    parts = [(x0, y0, x1, y0 + 0.1), (x0, y0 + 0.1, x0 + 0.62, y1), (x0 + 1.02, y0 + 0.1, x0 + 1.5, y1), (x0 + 1.9, y0 + 0.1, x1, y1), (x0 + 0.6, y1 - 0.3, x0 + 1.92, y1)]
    with stage.paving():
        slabs(('pave1', 'pave2'), x0 + 0.5, y0 + 0.08, x0 + 2.0, y1 - 0.1, 0.0, 0.12, salt='nt')
    for i, a in enumerate(parts):
        smooth_body(TURA, *a, 0, h, 0.004, courses(h, 0.04, f'nt{i}', 0.2), length=0.13, wave=0.001, salt=f'nt{i}')
        slabs(('pave1', 'tura2', 'pave1'), *a, h, 0.12, 0.014, 'tura2', salt=f'nt{i}')
    stage.mass(x0, y0, x1 - x0, y1 - y0, h, True)
    for cx in (x0 + 0.62, x0 + 1.5):        # ribbed columns joined to the wall of each court
        for i in range(3):
            rod((cx + 0.08 + 0.12 * i, y0 + 0.115, 0), (cx + 0.08 + 0.12 * i, y0 + 0.115, h - 0.03), 0.018, 'tura3', n=8)


SAQQARA_STEPS = (0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.35, 4.7, 5.0, 5.3, 5.6, 5.85, 6.0)


@model('stepPyramid', 8, 8, ppt=64, steps=SAQQARA_STEPS, site=False, hurt=False, uneven=0.3, margin=(0.35, 0.6, 1.4, 0.35))
def stepPyramid():
    at = stage_at()
    if at < 1:
        k = share(0)

        def flat(x, y):
            return y < 0.7 + 6.2 * k + 0.4 * swell(x, y, 1.1, 21)

        with stage.paving():
            terrain(0.2, 0.8, 6.5, 6.7, lambda x, y: np.where(flat(x, y), 0.01 + 0.002 * swell(x, y, 0.3, 8), 0.045 + 0.045 * swell(x, y, 0.7, 5) + 0.03 * swell(x, y, 0.2, 6)),
                    lambda x, y: (np.where(flat(x, y), np.where(swell(x, y, 0.5, 9) > 0.1, 1, 0), 2), ('bedrock', 'pave2', 'rockrough')), 0.08)
        pegs(0.14, 0.74, 6.56, 6.76, 0.7)
    else:
        with stage.paving():
            terrain(0.2, 0.92, 6.5, 6.6, lambda x, y: 0.01 + 0.002 * swell(x, y, 0.3, 8), lambda x, y: (np.where(swell(x, y, 0.5, 9) > 0.1, 1, 0), ('bedrock', 'pave2')), 0.2)
    legs, top = [], 0.0
    inner = (4.5, 4.0)
    white = share(5, 0, 0.87)
    if 1 <= at < 2 or at == 2:
        _shaft(share(1))
    elif 2 < at < 3:
        _bench(share(2))
        _shaft_top(share(2) * 0.4)
        top = 0.0
    elif at >= 3 and at < 4:
        if at == 3:
            _bench(1)
        k = share(3) * 4
        for j in range(4):
            _step(j, min(1, k - j), body=inner)
        top = sum(LIFTS[:4]) * share(3)
        legs = _step_ramps(top, inner) if k > 0 else []
    elif at >= 4:
        k = share(4) * 6
        if k < 4.6:
            for j in range(4):
                _step(j, body=inner)
        for j in range(6):
            cased = white * 6 >= 6 - j - 0.001
            _step(j, min(1, k - j), white=cased)
        bare = 6 - int(white * 6 + 0.001)
        top = sum(LIFTS[:4]) if k <= 0.01 else sum(LIFTS) * share(4) if white <= 0 else sum(LIFTS[:bare])
        if at == 4:
            legs = _step_ramps(top, inner)
        elif bare > 0:
            legs = _step_ramps(min(top, sum(LIFTS[:5])))
    _precinct(share(5, 0.12, 0.95) if at < 6 else 1)
    _saqqara_yard(at, legs, top)


def _shaft_top(z):
    """The mouth of the shaft in the top of the bench, with the great plug of granite not yet let down."""
    s = 0.36
    for m, a, b in (('saq3', 0, 0.08), ('clay', 0.08, 0.16), ('dark', 0.16, s)):
        box(ZCX - s / 2, ZCY - s / 2 + a, s, b - a, 0.004, m, z=z + 0.004, bevel=0)


def _saqqara_yard(at, legs, top):
    if at >= 6:
        with working():
            person(2.35, 7.12, 'offer', 'n', wear='priest', holds='tray')
            person(2.75, 7.3, 'walk', 'w', wear='priest', phase=0.3)
            person(7.0, 5.9, 'walk', 'n', wear='priest', phase=0.7)
            person(6.95, 6.5, 'stroll', 'n', wear='long', phase=0.2)
            person(7.95, 7.35, 'watch', 'e', holds='staff')
            person(2.95, 0.55, 'offer', 'e', wear='priest')
        return
    spill(7.2, 6.9, 0.7, 260)
    if at < 5.2:
        spill(7.1, 2.4, 0.6, 180)
        heap(7.15, 1.5, 0.5, 0.18, 'chips', rough=0.16, seed=2)
    if at < 1:
        heap(7.2, 6.0, 0.5, 0.15, 'chips', rough=0.16, seed=5)
        with item():
            tools(6.9, 4.3)
        with working():
            y = 1.3 + 4.6 * at
            for x, dy, act, f in ((1.0, 0.0, 'hammer', 'e'), (1.5, 0.3, 'hammer', 'w'), (3.0, 0.15, 'hammer', 's'), (3.6, 0.5, 'chisel', 'w'), (5.2, 0.1, 'hammer', 'e'), (5.7, 0.4, 'hammer', 's')):
                person(x, y + dy, act, f, wear='loin')
            person(6.85, 3.3, 'yoke', 's', wear='loin', phase=0.2)
            person(6.95, 5.2, 'yoke', 'n', wear='loin', phase=0.6)
            person(4.4, 7.2, 'write', 'n', wear='long')
        return
    with item():
        tools(6.9, 7.45, 1)
        tall_jar(6.6, 7.4)
        tall_jar(6.68, 7.46)
    if at < 5.5:
        stock(0.6, 6.95, 14, (0.12, 0.09, 0.07), SAQQARA, 1, rows=7)
        stock(1.9, 7.2, 9, (0.12, 0.09, 0.07), SAQQARA, 2, rows=5)
    if at < 4.9:
        stock(7.0, 3.6, 12, (0.12, 0.09, 0.07), SAQQARA, 3, rows=4)
    if at >= 4.6 and at < 5.86:
        stock(4.6, 7.25, 8, (0.15, 0.1, 0.07), TURA, 4, rows=4)
    if at < 2.6:
        with working():
            z = 0.4 * share(2) if at > 2 else 0
            for x, y, act, f in ((ZCX - 0.55, ZCY + 0.1, 'pull', 'w'), (ZCX - 0.75, ZCY + 0.2, 'pull', 'w'), (ZCX + 0.62, ZCY, 'lift', 'w'), (ZCX + 0.15, ZCY + 0.62, 'watch', 'n')):
                person(x, y, act, f, wear='loin', z=z)
            person(5.6, 2.6, 'yoke', 'e', wear='loin', phase=0.2)
            person(6.3, 2.3, 'yoke', 'e', wear='loin', phase=0.7)
    if at < 2:
        heap(6.1, 2.0, 0.55, 0.12 + 0.12 * share(1), 'chips', rough=0.16, seed=3)
        spill(5.7, 2.3, 0.7, 260)
    haul(5.5, 7.1, heading=180, men=4, load=(0.14, 0.11, 0.08), tone='saq3' if at < 5 else 'tura2', gap=0.17)
    for i, (p, q) in enumerate(legs[:3]):
        t = 0.2 + 0.2 * i
        x, y, z = (p[k] + (q[k] - p[k]) * t for k in range(3))
        head = 0 if q[0] > p[0] else 180
        with working():
            for n in range(3 if i == 0 else 2):
                d = 0.3 * n * (1 if head == 0 else -1)
                person(x + d, y, 'shoulder' if (n + i) % 2 else 'yoke', head, wear='loin', z=z + d * (q[2] - p[2]) / (q[0] - p[0]), phase=(0.3 * n + 0.2 * i) % 1, holds='sack' if (n + i) % 2 else None)
    if 3 < at < 5 and top > 0:
        with working():
            for x, y, act, f in ((ZCX - 0.2, ZCY + 0.1, 'lay', 'n'), (ZCX + 0.25, ZCY - 0.1, 'lay', 'e'), (ZCX, ZCY + 0.3, 'lever', 'n')):
                person(x, y, act, f, wear='loin', z=top + 0.01)
    if 5 <= at:
        with working():
            for x, y, act, f in ((4.9, 7.05 if at < 5.7 else 7.42, 'polish', 's'), (4.4, 7.4, 'chisel', 'e'), (7.0, 6.45, 'write', 'w')):
                person(x, y, act, f, wear='long' if act == 'write' else 'loin')
