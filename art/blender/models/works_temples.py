# SPDX-License-Identifier: GPL-3.0-or-later
"""Great works for the gods: the sun temple with its squat obelisk of masonry, and the great temple."""
from models.works import *

# ---------------------------------------------------------------- the sun temple
# After Niuserre's at Abu Ghurab, turned so that its east side is the south side here, as all works of the game face
# south. One tile is about 14 m: base 3 tiles wide and 1 high, obelisk about twice as high.

CX, BX0, BY0, BS, BH = 3.26, 1.76, 0.62, 3.0, 1.0
OY, FOOT, SHAFT, POINT = BY0 + BS / 2, 1.24, 1.58, 0.44
T = 0.07                                            # the terrace the precinct stands on
QX0, QX1, QY0, QY1, WALL = 0.64, 5.88, 0.2, 7.5, 0.4


def _white(x0, y0, x1, y1, z, h, lean, salt, mean=0.075, top='tura2', **how):
    smooth_body(TURA, x0, y0, x1, y1, z, h, lean, courses(h, mean, salt, 0.25), length=0.17, wave=0.0012, salt=salt, top=top, **how)
    stage.mass(x0, y0, x1 - x0, y1 - y0, z + h, True)


def _rough(x0, y0, x1, y1, z, h, full, lean, salt, tones=CORE, mean=0.085):
    """A body going up in courses of unequal height: `full` its height in the end, `lean` at that height."""
    st, rows, zz = Stones(tones, f'rough{salt}'), [], 0.0
    for r in courses(full, mean, f'r{salt}', 0.3):
        if zz + r > h + 0.02:
            break
        rows.append(r)
        zz += r
    if not rows:
        return 0.0
    k = lean * zz / full
    solid(x0 + 0.016, y0 + 0.016, x1 - 0.016, y1 - 0.016, z, zz - 0.008, k, 'joint')
    ringed(st, x0, y0, x1, y1, z, zz, k, rows, 'swe', length=0.17, gap=0.0025, rough=0.006, deep=0.03)
    st.lay()
    slabs(tones, x0 + k, y0 + k, x1 - k, y1 - k, z + zz - 0.012, 0.16, 0.012, tones[0], salt=salt)
    return zz


def _sun_base(k, white):
    """The base: a pyramid cut off low, sides at 76 degrees, its lowest course of red granite."""
    lean = BH / math.tan(math.radians(76))
    if white:
        g = 0.09
        st = Stones(ROSE, 'granite')
        ringed(st, BX0, BY0, BX0 + BS, BY0 + BS, T, g, lean * g / BH, [1], 'swe', length=0.2, gap=0.0015, rough=0.0015, deep=0.03)
        st.lay()
        q = lean * g / BH
        _white(BX0 + q, BY0 + q, BX0 + BS - q, BY0 + BS - q, T + g, BH - g, lean - q, 'sunbase', 0.085, None)
        slabs(('pave2', 'ledge'), BX0 + lean, BY0 + lean, BX0 + BS - lean, BY0 + BS - lean, T + BH - 0.012, 0.2, 0.012, 'tura2')
        stage.mass(BX0, BY0, BS, BS, BH, True)
        return BH
    return _rough(BX0 + 0.02, BY0 + 0.02, BX0 + BS - 0.02, BY0 + BS - 0.02, T, BH * k, BH, lean, 'sunbase')


def _sun_obelisk(k, white):
    """The obelisk: short, thick, built of blocks. `white`: share of its height, from the top, that has its skin."""
    z, a = T + BH, FOOT / 2
    lean = 0.2
    whole = SHAFT + POINT
    if k < 1:
        return _rough(CX - a, OY - a, CX + a, OY + a, z, min(SHAFT, whole * k), SHAFT, lean, 'sunshaft')
    z1 = whole * (1 - white)
    if z1 > 0.05:
        _rough(CX - a + 0.02, OY - a + 0.02, CX + a - 0.02, OY + a - 0.02, z, min(z1, SHAFT), SHAFT, lean, 'sunshaft')
    if z1 < SHAFT:
        q = lean * z1 / SHAFT
        _white(CX - a + q, OY - a + q, CX + a - q, OY + a - q, z + z1, SHAFT - z1, lean - q, 'sunskin', 0.08, None)
    b = a - lean
    smooth_body(TURA, CX - b, OY - b, CX + b, OY + b, z + SHAFT, POINT, b - 0.004, courses(POINT, 0.075, 'point'), length=0.17, wave=0.001, salt='point')
    return whole


def _precinct_walls(k):
    """The walled court on its terrace: gatehouse, roofed corridors along two sides, long narrow store rooms."""
    if k <= 0:
        return
    h, t = WALL * k, 0.13
    done = k >= 1
    for i, a in enumerate(((QX0, QY0, QX1, QY0 + t), (QX0, QY0 + t, QX0 + t, QY1 - t), (QX1 - t, QY0 + t, QX1, QY1 - t), (QX0, QY1 - t, CX - 0.48, QY1), (CX + 0.48, QY1 - t, QX1, QY1))):
        s = min(1.0, k * 1.5 - 0.12 * i) if not done else 1
        if s <= 0.1:
            continue
        if done:
            _white(*a, T, WALL, 0.012, f'court{i}', 0.07, 'pave1')
        else:
            _rough(*a, T, WALL * s, WALL, 0.012, f'court{i}', TURA + PAVE, 0.07)
    if k < 0.55:
        return
    # the gatehouse in the middle of the front
    gx0, gx1, gy0, gy1 = CX - 0.48, CX + 0.48, 6.96, 7.72
    _white(gx0, gy0, gx1, gy1, 0, 0.6 if done else 0.3, 0.02, 'gatehouse', 0.075, 'tura2')
    if done:
        cornice(gx0 + 0.02, gy1 - 0.02, gx1 - gx0 - 0.04, 0.59, gy1 - gy0 - 0.04, 'tura2', h=0.06, out=0.035)
        doorway(CX - 0.16, gy1, 0.32, 0.43, 'limeplain')
        # corridors behind the front and along the west side, roofed with slabs, light let in through slits
        for i, a in enumerate(((QX0 + t, QY1 - t - 0.27, gx0, QY1 - t), (gx1, QY1 - t - 0.27, QX1 - t, QY1 - t), (QX0 + t, 2.72, QX0 + t + 0.27, QY1 - t - 0.27))):
            _white(*a, T, 0.35, 0.004, f'corridor{i}', 0.07, None)
            slabs(('pave2', 'pave1'), *a, T + 0.35, 0.15, 0.014, 'tura2', salt=i)
            w, d = a[2] - a[0], a[3] - a[1]
            for j in range(round(max(w, d) / 0.5)):
                u = 0.25 + 0.5 * j
                if u < max(w, d) - 0.1:
                    box(*((a[0] + u, a[1] + 0.1, 0.09, 0.03) if w > d else (a[0] + 0.12, a[1] + u, 0.03, 0.09)), 0.004, 'dark', z=T + 0.366, bevel=0)
        # the Room of the Seasons, through which the rising passage inside the base is entered
        _white(QX0 + t + 0.26, 2.72, BX0 + 0.1, 2.95, T, 0.35, 0.004, 'link', 0.07, 'pave1')
        _white(1.42, 2.05, 1.8, 2.96, T, 0.4, 0.004, 'seasons', 0.07, None)
        slabs(('pave1', 'tura2'), 1.41, 2.04, 1.84, 2.97, T + 0.4, 0.15, 0.016, 'tura2', salt='seasons')
        # store rooms: long, narrow, side by side
        chance = rng('stores')
        for i in range(8):
            y, hh = 1.0 + 0.32 * i, 0.31 + chance.uniform(-0.012, 0.012)
            _white(5.0, y, QX1 - t, y + 0.3, T, hh, 0.004, f'store{i}', 0.07, None)
            slabs(('pave1', 'pave2', 'tura2'), 5.0, y - 0.004, QX1 - t, y + 0.304, T + hh, 0.13, 0.012, 'pave1', salt=f'store{i}')
            box(4.985, y + 0.1, 0.02, 0.1, 0.24, 'dark', z=T, bevel=0)


def _altar(k):
    """The altar of white alabaster: a round middle and four pieces, each a loaf on a mat, that point to the four
    sides; and the row of round basins, each sunk in a square block."""
    y, z = 5.0, T + 0.012
    if k > 0.25:
        r = 0.115
        cylinder(CX, y, r, 0.13, 'alabaster', z=z, n=28)
        for a in range(4):
            c, s = round(math.cos(a * math.pi / 2)), round(math.sin(a * math.pi / 2))
            cx, cy = CX + c * 0.19, y + s * 0.19
            w, d = (0.13, 0.25) if c else (0.25, 0.13)
            box(cx - w / 2, cy - d / 2, w, d, 0.085, 'alabaster', z=z, bevel=0.006)
            lathe(CX + c * 0.235, y + s * 0.235, [(0.05, 0), (0.05, 0.045), (0.044, 0.05)], 'alabaster', z + 0.05, n=16)
        for a in ((CX - 0.62, y - 0.52, 1.24, 0.05), (CX - 0.62, y - 0.47, 0.05, 1.02), (CX + 0.57, y - 0.47, 0.05, 1.02), (CX - 0.62, y + 0.55, 0.42, 0.05), (CX + 0.2, y + 0.55, 0.42, 0.05)):
            box(*a, 0.13, 'tura2', z=T, bevel=0.004)
    n = round(9 * min(1.0, max(0.0, (k - 0.4) / 0.5)))
    for i in range(n):
        yy = 4.05 + 0.3 * i
        box(4.5, yy, 0.25, 0.25, 0.1, 'alabaster', z=z, bevel=0.008)
        lathe(4.625, yy + 0.125, [(0.1, 0), (0.105, 0.012), (0.088, 0.012), (0.07, 0.003), (0.002, 0.002)], 'alabaster', z + 0.1, n=20)
        cylinder(4.625, yy + 0.125, 0.078, 0.003, 'dimwater' if i % 3 else 'pave2', z=z + 0.106, n=18)
    if n >= 9:
        with stage.paving():        # channels cut in the paving, that lead to the basins
            for x in (4.18, 4.36):
                box(x, 4.0, 0.02, 2.6, 0.002, 'joint', z=T + 0.0135, bevel=0)
            for i in range(5):
                box(4.18, 4.1 + 0.55 * i, 0.32, 0.018, 0.002, 'joint', z=T + 0.0135, bevel=0)


def _brick_boat():
    """The great boat built of mud brick that lay beside the temple: a long hull, both ends drawn up."""
    x, y0, y1, n, m = 0.33, 2.6, 5.0, 18, 6
    v, f = [], []
    for i in range(n + 1):
        t = i / n
        u = 2 * t - 1
        w = 0.205 * max(0.03, 1 - abs(u) ** 2.6) ** 0.75
        top = 0.17 + 0.2 * abs(u) ** 4
        low = 0.0 + 0.16 * max(0, abs(u) - 0.78) / 0.22
        for q in range(m):
            s = [-1, -1.0, -0.8, 0.8, 1.0, 1][q]
            zz = [low, top, top, top, top, low][q]
            v.append((x + w * s * (0.72 if q in (0, 5) else 1), y0 + (y1 - y0) * t, zz if q not in (2, 3) else top - 0.05 * (1 - abs(u) ** 3)))
    for i in range(n):
        for q in range(m - 1):
            a = i * m + q
            f.append((a, a + 1, a + m + 1, a + m))
    f += [tuple(range(m)), tuple(n * m + q for q in range(m))]
    mesh(v, f, 'mud', name='boat')
    stage.mass(0.14, 3.0, 0.38, 1.6, 0.16)
    for yy in (3.4, 4.1):       # the places of two cabins on its deck
        box(x - 0.1, yy, 0.2, 0.26, 0.1, 'mudplain', z=0.12, bevel=0.006)


@model('sunTemple', 6, 8, ppt=96, steps=(0.0, 0.35, 0.7, 1.0, 1.4, 1.75, 2.0, 2.2, 2.4, 2.6, 2.8, 3.0, 3.35, 3.7, 4.0), site=False, hurt=False, uneven=0.3, margin=(0.3, 0.9, 1.6, 0.3))
def sunTemple():
    at = stage_at()
    laid, court_, shaft, last = share(0), share(1), share(2), share(3)
    if at < 1:
        pegs(QX0 - 0.14, QY0 - 0.1, QX1 + 0.05, QY1 + 0.1, 0.7)
        pegs(BX0, BY0, BX0 + BS, BY0 + BS, 0.8, 0.08)
    if laid > 0:                # the terrace, brick laid in bonded blocks from the north
        st, n = Stones(('mud', 'mudplain', 'mud'), 'terrace'), 13
        for j in range(n):
            if j / n < laid * 1.02:
                y = QY0 - 0.06 + (QY1 - QY0 + 0.1) * j / n
                for i in range(9):
                    if laid < 1 and j / n > laid - 0.12 and (i * 5 + j) % 9 > 5:
                        continue
                    x = QX0 - 0.08 + (QX1 - QX0 + 0.14) * i / 9
                    w, d = (QX1 - QX0 + 0.14) / 9, (QY1 - QY0 + 0.1) / n
                    st.block(x + w / 2, y + d / 2, 0, w - 0.002, d - 0.002, T * (st.chance.uniform(0.93, 1.0)), 0, 0.002)
        with stage.paving():
            st.lay()
    if court_ > 0:              # paved from the north with slabs of limestone
        with stage.paving():
            slabs(('pave2', 'ledge', 'ledge'), QX0 + 0.05, QY0 + 0.05, QX1 - 0.05, QY0 + 0.05 + (QY1 - QY0 - 0.1) * min(1, court_ * 1.1), T, 0.26, 0.012, 'ledge')
    _precinct_walls(court_)
    top = 0.0
    if shaft > 0:
        k = min(1.0, shaft / 0.4)
        top = _sun_base(k, at >= 3)
        if k >= 1 and shaft > 0.4:
            up = min(1.0, (shaft - 0.4) / 0.55)
            top = BH + _sun_obelisk(up, 0.0 if at < 3 else 0.55 if at == 3 else 1.0)
    if 2 < at < 3.7:
        _sun_ramps(top if at < 3.1 else BH * 0.62, at)
    _altar(last)
    if at >= 3.7:
        _brick_boat()
    if at >= 4:                 # the passage comes out on top of the base, before the obelisk
        box(CX - 0.07, OY + FOOT / 2 + 0.2, 0.14, 0.2, 0.004, 'dark', z=T + BH + 0.003, bevel=0)
    _sun_yard(at, top)


def _sun_ramps(top, at):
    """Slanting ramps of mud brick; such ramps were found still lying under the paving."""
    foot_y = BY0 + BS
    z = min(top, BH) + T
    lean = 0.25 * (z - T) / BH
    bank([(CX, 6.85, T + 0.02), (CX, foot_y - lean - 0.02, z), (CX, foot_y - lean - 0.16, z)], 0.55, 'mud', 'mudfoot', batter=0.07, foot=T, track='track', salt='s1')
    stage.mass(CX - 0.29, foot_y, 0.58, 0.8, 0.5)
    if top <= BH + 0.08:
        return
    # on the base the ramp goes on round the obelisk: along its south side, then its east side, hidden north, west
    z0, e = T + BH, FOOT / 2 + 0.2
    way = [(CX - 0.62, OY + e, z0 + 0.03), (CX + e, OY + e, z0 + 0.62), (CX + e, OY - e, z0 + 1.0), (CX - e + 0.03, OY - e, z0 + 1.32), (CX - e + 0.06, OY + e * 0.7, z0 + 1.62)]
    path = [way[0]]
    for p, q in zip(way, way[1:]):
        if q[2] <= z0 + (top - BH) + 0.05:
            path.append(q)
        else:
            t = max(0.05, min(1.0, (z0 + top - BH - p[2]) / (q[2] - p[2])))
            if t > 0.06:
                path.append(tuple(p[k] + (q[k] - p[k]) * t for k in range(3)))
            break
    if len(path) > 1:
        bank(path, 0.36, 'mud', 'mudfoot', batter=0.03, foot=z0, track=None, salt='s2')


def _sun_yard(at, top):
    chance = rng('yard')
    if at < 1:
        drying(0.75, 7.0, 18, 8)
        drying(4.4, 6.9, 13, 9, salt=1) if at < 0.9 else None
        lathe(3.3, 7.4, [(0.28, 0), (0.27, 0.03), (0.21, 0.035), (0.19, 0.012), (0.01, 0.01)], 'mudwet', n=22, squash=0.75)
        with item():
            tools(5.6, 7.7)
        with working():
            y = 0.7 + 6 * at
            for x, dy, act, f in ((1.4, 0, 'lay', 'n'), (2.3, 0.2, 'lay', 'n'), (4.4, 0.1, 'lay', 'n'), (3.3, 0.5, 'lift', 'e')):
                person(x, min(6.7, y + dy), act, f, wear='loin', z=0)
            for x, yy, act, f in ((1.0, 7.75, 'mould', 'e'), (3.3, 7.35, 'tread', 'e')):
                person(x, yy, act, f, wear='loin')
            person(2.6, 6.8, 'yoke', 'n', wear='loin', phase=0.2)
            person(3.9, 6.6, 'yoke', 'n', wear='loin', phase=0.7)
            person(5.4, 7.75, 'write', 'w', wear='long')
        return
    if at < 3.6:
        stock(0.95, 6.0, 8, salt=1, rows=3, z=T + 0.012 if at > 1 else T)
        stock(4.6, 5.9, 9, tones=TURA if at > 2.5 else CORE, salt=2, rows=4, z=T)
        spill(4.3, 6.5, 0.6, 160, z=T + 0.012)
        spill(1.7, 5.2, 0.6, 140, z=T + 0.012)
        if at > 1.9 and at < 3:
            stock(4.7, 4.9, 4, (0.24, 0.16, 0.1), ROSE, 3, rows=2, z=T)
    if at < 2.1:
        haul(3.9, 5.2, T + 0.012, 180, men=5, load=(0.2, 0.14, 0.11), tone='core1')
        with working():
            for x, y, act, f in ((1.2, 4.6, 'chisel', 'w'), (4.9, 4.4, 'chisel', 'e'), (1.3, 1.6, 'lay', 'w'), (2.4, 6.4, 'polish', 's')):
                person(x, y, act, f, wear='loin', z=T)
            person(3.2, 4.2, 'stand', 's', wear='long', holds='staff', z=T)
        return
    if at < 3.1:
        z = min(top, BH) + T
        lean = 0.25 * (z - T) / BH
        y1 = BY0 + BS - lean
        slope = (z - T) / max(0.4, 6.85 - y1)
        haul(CX, 6.3, T + 0.03 + (6.85 - 6.3) * slope, 270, slope, 5, (0.17, 0.13, 0.1), 'core3')
        with working():
            if top <= BH:
                for x, y, act, f in ((2.3, 2.6, 'lever', 'n'), (2.7, 2.2, 'lever', 'e'), (4.1, 1.9, 'lay', 'n')):
                    person(x, y, act, f, wear='loin', z=z)
            else:
                person(2.25, 2.95, 'lift', 'e', wear='loin', z=T + BH)
                person(CX, OY + 0.1, 'lay', 'e', wear='loin', z=T + top) if at < 2.9 else None
            for x, y, act, f in ((1.7, 5.7, 'chisel', 'w'), (4.4, 5.5, 'polish', 's'), (2.4, 6.7, 'pour', 'e')):
                person(x, y, act, f, wear='loin', z=T)
        return
    with working():
        if at < 4:
            for x, y, act, f in ((CX - 0.45, 5.05, 'polish', 'e'), (4.3, 4.4, 'polish', 'e'), (2.5, 4.4, 'yoke', 's'), (2.2, 5.2, 'hoe', 'n')):
                person(x, y, act, f, wear='loin', z=T)
            person(3.9, 6.3, 'write', 'n', wear='long', z=T)
        else:
            person(CX - 0.4, 5.25, 'offer', 'e', wear='priest', holds='tray', z=T)
            person(CX + 0.42, 4.75, 'pray', 'w', wear='priest', z=T)
            person(CX, 6.2, 'walk', 'n', wear='priest', phase=0.2, holds='jar', z=T)
            person(4.32, 5.3, 'pour', 'e', wear='priest', holds='jar', z=T)
            person(2.0, 6.5, 'lead', 'e', z=T)
            ox(1.62, 6.52, face=1, z=T)
    if at >= 4:
        with item():            # small red bowls and jars, as they lie about in such a court
            for i in range(5):
                bowl(CX - 0.42 + 0.07 * i, 5.42 + 0.02 * (i % 2), 0.03, 'pot', T + 0.012)
            jar(CX + 0.36, 5.38, 0.8, 'pot', T + 0.012)


# ---------------------------------------------------------------- the great temple
# Karnak in about 1470 BC, its front turned to the south. One tile is about 10.4 m; the depth is drawn together.

GW, GY0, GY1, GH, GLEAN = (0.95, 7.05), 6.0, 6.98, 2.3, 0.2      # the main gateway: its ends, back, front, height
DOOR = 0.86                                                   # the way between its towers
SAND = ('sandpale1', 'sandpale2')
MID = 4.0
PAINT = ('red', None, 'blue', None, 'green', None)


def _towers(x0, x1, gap, y0, y1, h, lean, k, white, salt, tones=TURA, foot=None):
    """Two towers of a gateway. While they go up their blocks are laid with rough faces; dressed smooth afterwards."""
    w = (x1 - x0 - gap) / 2
    for i, x in enumerate((x0, x1 - w)):
        if not white:
            zz = _rough(x, y0, x + w, y1, 0, h * k, h, lean, f'{salt}{i}', tones + PAVE, 0.1)
            if zz and k < 0.98:         # the next course begun, blocks stand waiting
                q = lean * zz / h
                st = Stones(tones + PAVE, f'next{salt}{i}{k:.2f}')
                floor(st, x + q, y0 + q, x + w * st.chance.uniform(0.45, 0.8), y1 - q, zz, 0.08, 0.18, 0.006, 0.0025)
                st.lay()
            continue
        smooth_body(tones, x, y0, x + w, y1, 0, h, lean, courses(h, 0.095, f'{salt}{i}', 0.3), length=0.24, wave=0.0015, salt=f'{salt}{i}')
        slabs(PAVE + (tones[1],), x + lean, y0 + lean, x + w - lean, y1 - lean, h - 0.012, 0.2, 0.012, tones[1], salt=f'{salt}{i}')
        stage.mass(x, y0, w, y1 - y0, h, True)
        for cx, sx in ((x, 1), (x + w, -1)):            # the round moulding up its corners
            rod((cx, y1, 0), (cx + sx * lean, y1 - lean, h), 0.017, tones[1])
        if foot:
            st = Stones(foot, f'foot{salt}{i}')
            g, q = 0.16, lean * 0.16 / h
            ringed(st, x - 0.006, y0, x + w + 0.006, y1 + 0.006, 0, g, q, [1, 1], 's', length=0.22, gap=0.0015, rough=0.001, deep=0.02)
            st.lay()
    return w


def _gate(x0, x1, y0, y1, h, painted, tones=TURA, salt='g', main=False):
    _white(x0 - 0.03, y0, x1 + 0.03, y1, 0, h, 0.0, f'gate{salt}', 0.09, tones[1])
    cornice(x0, y1, x1 - x0, h - 0.01, y1 - y0, tones[1], h=0.075, out=0.04, stripes=PAINT if painted else None)


def _brick_ramp(x0, x1, y, h, way, salt):
    """A bank of bricks against one face of a gateway, layers of reeds between them; it grows with the wall."""
    if h < 0.12:
        return
    out = min(1.7, 0.72 * h + 0.3)
    v, f, n = [], [], 12
    chance = rng(f'bank{salt}')
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        d = out * chance.uniform(0.93, 1.05)
        for yy, zz in ((y, 0), (y, h - 0.05), (y + way * 0.24, h - 0.06 + chance.uniform(-.01, .01)), (y + way * d, 0.05), (y + way * (d + 0.06), 0)):
            v.append((x, yy, zz))
    for i in range(n):
        for q in range(4):
            a = i * 5 + q
            f.append((a, a + 1, a + 6, a + 5))
    f += [tuple(range(5)), tuple(n * 5 + q for q in range(5))]
    mesh(v, f, 'mud', name='brickbank')
    stage.mass(x0, min(y, y + way * out), x1 - x0, out, 0.2)
    rows = []           # rows of slanting reeds that stick out between the layers
    m = max(2, round(h / 0.13))
    for j in range(1, m):
        t = j / m
        yy, zz = y + way * (0.24 + (out - 0.24) * (1 - t)), (h - 0.06) * t
        for i in range(round((x1 - x0) / 0.022)):
            x = x0 + 0.022 * i + chance.uniform(-.008, .008)
            rows.append(((x, yy, zz + 0.006), (x + chance.uniform(0.01, 0.03), yy + way * 0.05, zz + 0.002)))
    if way > 0:
        reeds(rows, 'thatch', 0.004, seed=f'rb{salt}')


def _old_temple(k):
    """At the back the old temple of white limestone, broad and low, a small open court in its middle."""
    x0, x1, y0, y1, h = 2.2, 5.8, 0.36, 2.2, 0.56
    if k < 1:
        t = 0.2
        for i, a in enumerate(((x0, y0, x1, y0 + t), (x0, y0 + t, x0 + t, y1), (x1 - t, y0 + t, x1, y1), (x0 + 1.05, y0 + t, x0 + 1.2, y1), (x1 - 1.2, y0 + t, x1 - 1.05, y1), (x0 + t, 1.2, x1 - t, 1.34), (x0 + t, y1 - 0.2, 3.7, y1), (4.3, y1 - 0.2, x1 - t, y1))):
            _rough(*a, 0, h * k, h, 0.01, f'old{i}', TURA + PAVE, 0.08)
        return
    cx0, cx1, cy0, cy1 = 3.45, 4.55, 1.0, 1.62
    for i, a in enumerate(((x0, y0, x1, cy0), (x0, cy0, cx0, cy1), (cx1, cy0, x1, cy1), (x0, cy1, x1, y1))):
        _white(*a, 0, h, 0.0, f'old{i}', 0.08, None)
        slabs(('tura2', 'pave1', 'tura1'), *a, h, 0.2, 0.014, 'tura2', salt=f'old{i}')
    with stage.paving():
        slabs(PAVE, cx0, cy0, cx1, cy1, 0, 0.16)
    for i in range(6):
        box(cx0 + 0.06 + 0.186 * i, cy0 + 0.02, 0.055, 0.055, h, 'tura3', bevel=0.003)
    cornice(x0, y1, x1 - x0, h + 0.005, y1 - y0, 'tura2', h=0.06, out=0.035)
    for x in (2.5, 2.95, 5.0, 5.45):
        for y in (0.62, 1.3):
            box(x, y, 0.1, 0.045, 0.004, 'dark', z=h + 0.015, bevel=0)


def _sanctuary(k):
    """Small rooms of sandstone, and among them the shrine for the god's boat: red quartzite on dark granite."""
    if k <= 0:
        return
    x0, x1, y0, y1, h = 1.95, 6.05, 2.45, 3.92, 0.66
    s0, s1 = MID - 0.34, MID + 0.34
    boxes = [(x0, y0, 2.9, 3.15), (x0, 3.15, 2.75, y1), (2.9, y0, s0 - 0.12, 3.3), (2.75, 3.3, s0 - 0.12, y1), (s1 + 0.12, y0, 5.2, 3.05), (s1 + 0.12, 3.05, 5.05, y1), (5.2, y0, x1, 3.4), (5.05, 3.4, x1, y1)]
    for i, a in enumerate(boxes):
        hh = h - 0.05 * (i % 3 == 1)
        if k < 1:
            t = 0.09
            for q, b in enumerate(((a[0], a[1], a[2], a[1] + t), (a[0], a[1] + t, a[0] + t, a[3]), (a[2] - t, a[1] + t, a[2], a[3]))):
                _rough(*b, 0, hh * k, hh, 0.0, f'room{i}{q}', SAND, 0.08)
            continue
        smooth_body(SAND, *a, 0, hh, 0.0, courses(hh, 0.08, f'room{i}', 0.25), length=0.18, wave=0.001, salt=f'room{i}')
        slabs(SAND, *a, hh, 0.17, 0.014, 'sandpale1', salt=f'room{i}')
        stage.mass(a[0], a[1], a[2] - a[0], a[3] - a[1], hh, True)
        box((a[0] + a[2]) / 2, (a[1] + a[3]) / 2, 0.08, 0.04, 0.004, 'dark', z=hh + 0.015, bevel=0)
    if k > 0.4:         # the shrine is brought in and set up before the rooms close round it
        sy0, sy1, sh = 2.5, 3.88, 0.7
        box(s0 - 0.07, sy0 - 0.03, s1 - s0 + 0.14, sy1 - sy0 + 0.06, 0.1, 'basalt', bevel=0.006)
        smooth_body(('quartzite',), s0 + 0.03, sy0, s1 - 0.03, sy1, 0.1, sh - 0.1, 0.02, courses(sh - 0.1, 0.12, 'shrine'), length=0.3, wave=0.001, salt='shrine', top='quartzite')
        cornice(s0 + 0.05, sy1 - 0.02, s1 - s0 - 0.1, sh - 0.01, sy1 - sy0 - 0.04, 'quartzite', h=0.05, out=0.03)


def _hall(k):
    """The narrow hall behind the main gateway: statues of the king along its walls, five gilded columns, a roof of wood
    over its two ends, the middle open to the sky, and in it the two obelisks of Hatshepsut."""
    if k <= 0:
        return
    x0, x1, y0, y1, h = 0.8, 7.2, 4.78, 5.98, 1.18
    up = min(1.0, k / 0.7)
    for i, a in enumerate(((x0, y0, 2.35, y0 + 0.13), (5.65, y0, x1, y0 + 0.13), (x0, y0 + 0.13, x0 + 0.13, y1), (x1 - 0.13, y0 + 0.13, x1, y1))):
        if up < 1:
            _rough(*a, 0, h * up, h, 0.01, f'hall{i}', TURA + PAVE, 0.09)
        else:
            _white(*a, 0, h, 0.01, f'hall{i}', 0.09, 'pave1')
    if up < 1:          # earth heaped in with the courses, on which the drums of the columns are drawn up
        mesh([(x0 + .1, y0 + .1, h * up * 0.8), (x1 - .1, y0 + .1, h * up * 0.8), (x1 - .1, y1, 0.02), (x0 + .1, y1, 0.02), (x0 + .1, y0 + .1, 0), (x1 - .1, y0 + .1, 0)], [(0, 1, 2, 3), (0, 4, 3), (1, 5, 2), (0, 1, 5, 4), (4, 5, 2, 3)], 'mudfoot', name='fill')
        for i in range(5):
            cylinder(2.8 + 0.6 * i, y0 + 0.4, 0.07, 0.14, 'woodpale', z=h * up * 0.55, n=14)
        return
    with stage.paving():
        slabs(PAVE, x0 + 0.1, y0 + 0.1, x1 - 0.1, y1, 0, 0.2)
    for i in range(5):
        column(2.72 + 0.64 * i, y0 + 0.36, h - 0.03, 0.062, 'papyrus', 'gold')
    for x in (1.1, 1.45, 1.8, 2.15, 2.55, 3.1, 4.9, 5.45, 5.85, 6.2, 6.55, 6.9):
        _king_statue(x, y0 + 0.2)
    if k >= 1:
        for a, b in ((x0, 2.6), (5.4, x1)):
            for i in range(6):
                rod((a, y0 + 0.1 + 0.2 * i, h + 0.0), (b + 0.03, y0 + 0.1 + 0.2 * i, h + 0.0), 0.03, 'wood')
            n = round((b - a) / 0.09)
            for i in range(n):
                box(a + (b - a) * i / n + 0.003, y0 + 0.02 + 0.012 * (i % 2), (b - a) / n - 0.006, y1 - y0 - 0.06, 0.02, 'woodup' if i % 4 == 1 else 'woodpale', z=h + 0.03, bevel=0)
        for x in (MID - 0.72, MID + 0.72):
            _obelisk(x, 5.52, 2.78, gold=0.5)


def _king_statue(x, y, h=0.3):
    """A statue of the king standing wrapped, arms crossed, against the wall."""
    s = h / 0.3
    lathe(x, y, [(0.036 * s, 0), (0.04 * s, 0.1 * s), (0.05 * s, 0.2 * s), (0.02 * s, 0.225 * s), (0.028 * s, 0.25 * s), (0.026 * s, 0.28 * s), (0.012 * s, 0.33 * s), (0.004, 0.35 * s)], 'sandpale1', n=10)


def _obelisk(x, y, h, gold=0.0):
    w = h / 12 / 2
    k, b = h * 0.9, w * 0.735
    box(x - w * 1.5, y - w * 1.5, w * 3, w * 3, 0.07, 'polished', bevel=0.004)
    z = 0.07
    parts = [(0, 1, 'polished')] if not gold else [(0, (1 - gold) / 0.9, 'polished'), ((1 - gold) / 0.9, 1, 'electrum')]
    for p, q, m in parts:
        a, c = w + (b - w) * p, w + (b - w) * q
        box(x - a, y - a, 2 * a, 2 * a, k * (q - p), m, z=z + k * p, lean=a - c, bevel=0.003)
    v = [(x - b, y - b, z + k), (x + b, y - b, z + k), (x + b, y + b, z + k), (x - b, y + b, z + k), (x, y, z + h)]
    mesh(v, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'electrum' if gold else 'polished', name='point')
    stage.mass(x - w, y - w, 2 * w, 2 * w, h, True)


def _boat_chapel(x, y):
    """A small white chapel where the god's boat rested on its way: square pillars, a ramp at each end."""
    w, d, h = 0.62, 0.66, 0.42
    box(x, y, w, d, 0.08, 'tura2', bevel=0.004)
    for j in range(4):
        for px in (x + 0.02, x + w - 0.1):
            box(px, y + 0.02 + (d - 0.12) * j / 3, 0.08, 0.08, h, 'tura3', z=0.08, bevel=0.003)
    slabs(('tura1', 'tura2'), x - 0.01, y - 0.01, x + w + 0.01, y + d + 0.01, h + 0.08, 0.2, 0.05, 'tura2', salt='chapel')
    cornice(x, y + d, w, h + 0.11, d, 'tura3', h=0.05, out=0.03)
    for yy, s in ((y, -1), (y + d, 1)):
        mesh([(x + 0.16, yy, 0), (x + w - 0.16, yy, 0), (x + w - 0.16, yy, 0.08), (x + 0.16, yy, 0.08), (x + 0.16, yy + s * 0.32, 0), (x + w - 0.16, yy + s * 0.32, 0)], [(0, 1, 5, 4), (3, 2, 5, 4), (0, 3, 4), (1, 2, 5), (0, 1, 2, 3)], 'tura2', name='ramp')
    stage.mass(x, y, w, d, h, True)


def _enclosure(k):
    """The stone wall round the holy rooms."""
    if k <= 0:
        return
    h = 0.72
    for i, a in enumerate(((0.8, 0.12, 7.2, 0.25), (0.8, 0.25, 0.93, 4.8), (7.07, 0.25, 7.2, 4.8))):
        if k < 1:
            _rough(*a, 0, h * min(1, k * 1.3 - 0.15 * i), h, 0.01, f'ring{i}', SAND + ('pave1',), 0.09)
        else:
            _white(*a, 0, h, 0.012, f'ring{i}', 0.09, 'pave1')


def _front_court(k):
    """The open court before the gateway; the people came no farther. Its own great front gateway is left out."""
    if k <= 0:
        return
    x0, x1, y1, h, t = 0.62, 7.38, 9.66, 0.52, 0.13
    for i, a in enumerate(((x0, GY1 - 0.1, x0 + t, y1 - t), (x1 - t, GY1 - 0.1, x1, y1 - t), (x0, y1 - t, MID - 0.42, y1), (MID + 0.42, y1 - t, x1, y1))):
        if k < 1:
            _rough(*a, 0, h * k, h, 0.008, f'fore{i}', TURA + PAVE, 0.085)
        else:
            _white(*a, 0, h, 0.01, f'fore{i}', 0.085, 'pave1')
    if k < 1:
        return
    for q in (-1, 1):
        cx = MID + q * 0.31
        _white(cx - 0.12, y1 - 0.24, cx + 0.12, y1 + 0.06, 0, 0.72, 0.012, f'jamb{q}', 0.085, 'tura2')
    _white(MID - 0.2, y1 - 0.2, MID + 0.2, y1 + 0.03, 0.5, 0.22, 0.0, 'lintel', 0.085, 'tura2')
    cornice(MID - 0.42, y1 + 0.05, 0.84, 0.71, 0.26, 'tura2', h=0.07, out=0.035, stripes=PAINT)
    doorway(MID - 0.18, y1 + 0.03, 0.36, 0.47, 'limeplain')
    with stage.paving():
        slabs(('pave1', 'pave2'), MID - 0.34, GY1 + 0.02, MID + 0.34, y1 - 0.2, 0, 0.22, 0.012, salt='way')


KARNAK = (0.0, 0.5, 1.0, 1.35, 1.7, 2.0, 2.35, 2.7, 3.0, 3.25, 3.5, 3.75, 4.0, 4.35, 4.7, 5.0)


@model('greatTemple', 8, 10, ppt=64, steps=KARNAK, site=False, hurt=False, uneven=0.25, margin=(0.35, 0.9, 1.7, 0.35))
def greatTemple():
    at = stage_at()
    if at < 1:
        _plan(share(0))
    else:
        with stage.paving():
            slabs(PAVE, 1.0, 0.25, 7.0, 4.8, 0, 0.24, 0.01)
    if at >= 1:
        _old_temple(share(1, 0, 0.7))
    _sanctuary(share(1, 0.5, 1.0))
    _enclosure(share(2, 0.0, 0.7))
    # the second gateway, limestone with red granite at its foot, then the hall
    two = share(2, 0, 0.7)
    if two > 0:
        _towers(2.25, 5.75, 0.5, 4.02, 4.74, 1.82, 0.13, two, two >= 1, 'second', TURA, ROSE if two >= 1 else None)
        if two >= 1:
            _gate(MID - 0.25, MID + 0.25, 4.1, 4.68, 0.95, at >= 5, salt='second')
            for x in (2.25, 4.25):
                cornice(x + 0.13, 4.74 - 0.13, 1.5 - 0.26, 1.81, 0.72 - 0.26, 'tura2', h=0.08, out=0.045, stripes=PAINT if at >= 5 else None)
        else:
            _brick_ramp(2.3, 3.7, 4.74 - 0.13 * two, 1.82 * two, 1, 'two')
            _brick_ramp(4.3, 5.7, 4.74 - 0.13 * two, 1.82 * two, 1, 'twob')
    _hall(share(2, 0.3, 1.0))
    main = share(3)
    if main > 0:
        white = at >= 4.35
        _towers(GW[0], GW[1], DOOR, GY0, GY1, GH, GLEAN, main, white, 'main')
        w = (GW[1] - GW[0] - DOOR) / 2
        if white:
            for x in (GW[0], GW[1] - w):
                cornice(x + GLEAN, GY1 - GLEAN, w - 2 * GLEAN, GH - 0.005, GY1 - GY0 - 2 * GLEAN, 'tura2', h=0.1, out=0.055, stripes=PAINT if at >= 4.7 else None)
        if main > 0.5:
            _gate(MID - DOOR / 2, MID + DOOR / 2, GY0 + 0.14, GY1 - 0.06, 1.2, at >= 4.7, salt='main')
            doorway(MID - 0.24, GY1 - 0.06, 0.48, 0.92, 'limeplain', leaf='yellow')
            if at >= 5:
                winged_disc(MID, GY1 - 0.02, 0.7, 1.04)
                for x in (MID - 0.36, MID + 0.29):
                    signs(x, GY1 - 0.022, 0.07, 0.12, 0.78, size=0.045)
        ramp = GH * main if at <= 4 else GH * 0.45 if at < 4.6 else 0
        if ramp:
            for i, x in enumerate((GW[0], GW[1] - w)):
                _brick_ramp(x + 0.04, x + w - 0.04, GY1 - GLEAN * ramp / GH, ramp, 1, f'main{i}')
        _dress_front(at, w)
    _front_court(share(4, 0.0, 0.6))
    if at >= 4.7:
        for x in (MID - 0.66, MID + 0.66):              # the two older pairs of granite, one behind the other
            _obelisk(x, 7.5, 1.87)
        for x in (MID - 0.98, MID + 0.98):
            _obelisk(x, 8.12, 2.6)
    if at >= 5:
        _boat_chapel(1.2, 8.3)
    _temple_yard(at, main)


def _plan(k):
    """Trenches filled with clean sand mark the walls to come, the first blocks laid in them."""
    lines = [(2.2, 0.36, 5.8, 0.56), (2.2, 0.56, 2.4, 2.2), (5.6, 0.56, 5.8, 2.2), (2.2, 2.05, 5.8, 2.25), (1.95, 2.45, 2.1, 3.92), (5.9, 2.45, 6.05, 3.92), (0.8, 0.12, 7.2, 0.25), (0.8, 0.25, 0.93, 4.8), (7.07, 0.25, 7.2, 4.8),
             (2.25, 4.02, 5.75, 4.74), (0.8, 5.0, 0.93, 5.98), (7.07, 5.0, 7.2, 5.98), (0.95, 6.0, 7.05, 6.98)]
    st = Stones(PAVE + TURA, 'first')
    with stage.paving():
        for i, (x0, y0, x1, y1) in enumerate(lines):
            if i / len(lines) < 0.25 + k * 0.8:
                box(x0 - 0.05, y0 - 0.05, x1 - x0 + 0.1, y1 - y0 + 0.1, 0.012, 'mudfoot', bevel=0.004)
                box(x0, y0, x1 - x0, y1 - y0, 0.004, 'sand', z=0.0105, bevel=0)
                if i / len(lines) < k * 0.9 - 0.05:
                    floor(st, x0 + 0.03, y0 + 0.03, x1 - 0.03, y1 - 0.03, 0.012, 0.05, 0.16, 0.004, 0.003, part=0.9)
        st.lay()
    pegs(0.6, 0.06, 7.4, 7.16, 0.7)


def _dress_front(at, w):
    """The front of the towers: scenes carved and painted, and four flag poles in their channels."""
    if at < 4.35:
        return
    back, f = GLEAN / GH, GY1
    xs = (GW[0], GW[1] - w)
    for i, x in enumerate(xs):
        part = 2 if at >= 5 else 1 if at >= 4.7 and i == 0 else 0
        for u in (0.3, 0.7):            # upright channels for the poles
            c = x + w * u
            mesh([(c - 0.055, f + 0.003, 0), (c + 0.055, f + 0.003, 0), (c + 0.055, f - GLEAN * 0.8 + 0.003, GH * 0.8), (c - 0.055, f - GLEAN * 0.8 + 0.003, GH * 0.8)], [(0, 1, 2, 3)], 'joint', name='channel')
        if part:
            a = x + w * 0.3 + 0.07
            relief(a, f, w * 0.4 - 0.14, 0.5, 1.12, 'offering', 'e' if i == 0 else 'w', back=back)
            for a0, wide in ((x + 0.13, w * 0.3 - 0.2), (x + w * 0.7 + 0.07, w * 0.3 - 0.22)):
                relief(a0 + 0.02, f, wide, 0.52, 0.52, 'bearers', 'e' if i == 0 else 'w', back=back)
            bands(x + 0.1, f, w - 0.2, 0.42, ('red', 'yellow', 'blue'), back=back)
            bands(x + GLEAN * 0.8, f, w - GLEAN * 1.6, 1.98, ('blue', 'yellow', 'red'), back=back)
        if at >= 5:
            with fragile():
                for j, u in enumerate((0.3, 0.7)):
                    c = x + w * u
                    box(c - 0.06, f + 0.0, 0.12, 0.12, 0.09, 'polished', bevel=0.005)
                    _pole(c, f + 0.05, 2.95, ('red', 'linen')[(i + j) % 2], i * 2 + j)
                    for z in (0.9, 1.6):    # wooden clamps that hold them to the wall
                        box(c - 0.045, f - back * z - 0.01, 0.09, 0.07 + back * z, 0.045, 'wood', z=z, bevel=0)
        elif at >= 4.7 and i == 1:
            poles(x + 0.1, x + w - 0.1, f + 0.02, 1.9, 4, salt='paint')
    if at == 4.35:
        poles(GW[0] + 0.1, GW[0] + w - 0.1, f + 0.55, 1.2, 2, salt='dress') if False else None


def _pole(x, y, h, cloth_, n):
    """A single tall trunk, tapering, its tip in pale gold, with a long pointed pennant in the wind."""
    rod((x, y, 0.05), (x, y, h), 0.028, 'woodup', r2=0.017)
    rod((x, y, h), (x, y, h + 0.09), 0.02, 'electrum', r2=0.002)
    v, f, long, m = [], [], 0.72 + 0.06 * (n % 3), 14
    for i in range(m + 1):
        t = i / m
        wave = 0.035 * math.sin(t * 7 + n) * t
        for q in (0, 1):
            v.append((x + long * t, y - 0.03 * t + wave, h - 0.02 - 0.13 * t ** 1.4 - q * 0.17 * (1 - t) - 0.002))
    f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(m)]
    mesh(v, f, cloth_, smooth=True, name='pennant')


def _temple_yard(at, main):
    chance = rng('yard')
    if at < 5:
        spill(5.8, 8.6, 0.8, 260)
        with item():
            tools(6.9, 9.4)
            tall_jar(6.6, 9.5)
            tall_jar(6.7, 9.46)
    if at < 1:
        drying(1.0, 8.2, 16, 14)
        lathe(2.8, 8.7, [(0.34, 0), (0.33, 0.03), (0.27, 0.035), (0.25, 0.012), (0.01, 0.01)], 'mudwet', n=22, squash=0.75)
        heap(5.6, 8.2, 0.5, 0.2, 'sand', rough=0.1)
        stock(3.8, 9.0, 8, (0.22, 0.15, 0.11), PAVE + TURA, 1, rows=4)
        with working():
            for x, y, act, f in ((3.0, 0.95, 'lever', 'n'), (4.6, 1.0, 'lever', 'n'), (1.4, 3.0, 'hoe', 'w'), (6.6, 3.4, 'hoe', 'e'), (2.8, 8.65, 'tread', 'e'), (1.3, 9.3, 'mould', 'n')):
                person(x, y, act, f, wear='loin')
            person(5.0, 7.6, 'yoke', 'n', wear='loin', phase=0.2)
            person(4.4, 5.4, 'yoke', 'n', wear='loin', phase=0.6)
            person(4.0, 3.0, 'stand', 'n', wear='long', holds='staff')
        return
    if at < 5:
        big = (0.24, 0.16, 0.12)
        stock(1.3, 8.6, 9, big, SAND if at < 2.2 else PAVE + TURA, 2, rows=3)
        stock(5.0, 9.2, 7, big, PAVE + TURA, 3, rows=4)
        if at < 1.9:
            stock(6.3, 7.6, 4, (0.34, 0.2, 0.14), ('quartzite',), 4, rows=2, two=False)
        if at < 4.3:
            drying(2.6, 9.1, 14, 10)
            haul(4.6, 8.2, heading=180, men=6, load=(0.24, 0.16, 0.13), tone='tura2')
        if 1.9 < at < 3:
            logs(5.7, 7.5, 1.2, 0.035, 3)       # cedar for the roof and the columns
    with working():
        if at < 2.1:
            h = 0.56 * share(1, 0, 0.7)
            for x, y, act, f in ((2.9, 2.6, 'lift', 'n'), (4.0, 2.7, 'lever', 'n'), (6.4, 2.0, 'chisel', 'w'), (1.6, 1.4, 'chisel', 'e'), (4.0, 5.2, 'yoke', 'n'), (3.4, 5.9, 'polish', 'e')):
                person(x, y, act, f, wear='loin')
            person(6.0, 5.0, 'stand', 'w', wear='long', holds='staff')
        elif at < 3.1:
            for x, y, act, f in ((1.5, 3.4, 'chisel', 'w'), (6.5, 3.0, 'polish', 'e'), (3.0, 6.6, 'saw', 'e'), (5.9, 7.1, 'chisel', 'n'), (4.0, 6.7, 'yoke', 'n')):
                person(x, y, act, f, wear='loin')
            person(5.0, 6.9, 'stand', 'n', wear='long', holds='staff')
        elif at < 4.1:
            z = GH * main
            w = (GW[1] - GW[0] - DOOR) / 2
            if main < 1:
                for x, act, f in ((GW[0] + w * 0.55, 'lever', 'w'), (GW[0] + w * 0.75, 'lever', 'w'), (GW[1] - w * 0.35, 'lay', 'w')):
                    person(x, GY1 - 0.45, act, f, wear='loin', z=z)
            for x, y, act, f in ((2.6, 8.45, 'chisel', 'w'), (2.9, 8.8, 'polish', 'n'), (5.6, 9.6, 'write', 'w'), (4.0, 7.7, 'yoke', 'n')):
                person(x, y, act, f, wear='long' if act == 'write' else 'loin')
        elif at < 5:
            for x, y, act, f in ((5.0, 7.22, 'reach', 'n'), (6.2, 7.22, 'reach', 'n'), (2.4, 8.2, 'polish', 'w'), (3.0, 9.0, 'chisel', 's'), (4.0, 8.4, 'yoke', 's')):
                person(x, y, act, f, wear='loin')
            person(5.4, 8.6, 'write', 'n', wear='long')
        else:
            person(3.9, 7.5, 'walk', 'n', wear='priest', phase=0.2, holds='tray')
            person(4.12, 7.85, 'walk', 'n', wear='priest', phase=0.6)
            person(1.5, 9.25, 'offer', 'n', wear='priest')
            person(3.8, 8.7, 'walk', 's', wear='priest', phase=0.4)
            person(5.9, 8.9, 'pray', 'n', woman=True)
            person(6.25, 9.0, 'pray', 'n')
            person(4.5, 9.86, 'watch', 's', holds='staff')
    if at >= 5:
        smoke(MID, 3.2, 0.8, 0.7)
