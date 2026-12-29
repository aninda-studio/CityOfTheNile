# SPDX-License-Identifier: GPL-3.0-or-later
"""The files of the living bodies: public/art/live/*.bin and their list src/art/live.json.

What a module makes is kept piece by piece (a skeleton, an act, a body) in a cache folder that is not part
of the repository. `join` puts pieces into the four files and leaves everything else in them as it was, so
that several people can add bodies at the same time. The shape of the files is Contract 2 of
docs/design/notes/living-town.md and src/art/live-types.ts.
"""
import contextlib
import fcntl
import hashlib
import json
import os
import pickle

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
CACHE = os.path.join(HERE, '..', 'out', 'live')
FILES = os.path.join(ROOT, 'public', 'art', 'live')
LIST = os.path.join(ROOT, 'src', 'art', 'live.json')
COATS = os.path.join(ROOT, 'src', 'art', 'live-coats.json')

# How many tiles the 16-bit places of points can reach from the middle, set by set.
REACH = {'people': 1, 'beasts': 2, 'boats': 10, 'things': 2}
SETS = tuple(REACH)

POINT = np.dtype([('place', '<i2', 3), ('wind', '<i2'), ('normal', 'i1', 3), ('shade', 'i1'), ('one', 'u1'), ('two', 'u1'), ('weight', 'u1'), ('part', 'u1')])
OWN = 4                  # parts 0 to 3 take the figure's own colours


class Mesh:
    """A finished body at one fineness: arrays with one row for each point, and triangles.

    place (n, 3) tiles; wind (n) 0..1; normal (n, 3); shade (n) 0..1; bones (n, 2); weight (n) 0..1 of the
    first bone; part (n): 0 to 3, or 4 and more counted in `colours`; tris (k, 3).
    """

    def __init__(self, place, wind, normal, shade, bones, weight, part, tris, colours=()):
        self.place, self.wind, self.normal, self.shade = (np.asarray(a, float) for a in (place, wind, normal, shade))
        self.bones, self.weight, self.part = np.asarray(bones, int), np.asarray(weight, float), np.asarray(part, int)
        self.tris, self.colours = np.asarray(tris, int), list(colours)


# ---------------------------------------------------------------- pieces in the cache

def keep(kind, group, name, data):
    """kind: 'rig', 'act' (name: skeleton:act) or 'model'."""
    folder = os.path.join(CACHE, group)
    os.makedirs(folder, exist_ok=True)
    path = os.path.join(folder, f'{kind}-{name.replace(":", "-")}.piece')
    spare = f'{path}.{os.getpid()}'
    with open(spare, 'wb') as f:
        pickle.dump((kind, group, name, data), f, protocol=4)
    os.replace(spare, path)


def kept():
    """Every piece in the cache."""
    out = []
    for group in SETS:
        folder = os.path.join(CACHE, group)
        for file in sorted(os.listdir(folder)) if os.path.isdir(folder) else ():
            if file.endswith('.piece'):
                with open(os.path.join(folder, file), 'rb') as f:
                    out.append(pickle.load(f))
    return out


# ---------------------------------------------------------------- to and from bytes

def _points(mesh, reach, colours):
    """A mesh as rows of 16 bytes. `colours`: the set's list, to which the mesh's own are added."""
    out = np.zeros(len(mesh.place), POINT)
    if np.abs(mesh.place).max() > reach:
        raise ValueError(f'a point lies {np.abs(mesh.place).max():.2f} tiles out: the set reaches {reach}')
    out['place'] = np.round(mesh.place / reach * 32767)
    out['wind'] = np.round(np.clip(mesh.wind, 0, 1) * 32767)
    size = np.linalg.norm(mesh.normal, axis=1, keepdims=True)
    # Those that were read from a file are right already but for the rounding, and must not be rounded once more.
    size[np.abs(size - 1) < 0.01] = 1
    out['normal'] = np.round(mesh.normal / np.maximum(size, 1e-9) * 127)
    out['shade'] = np.round(np.clip(mesh.shade, 0, 1) * 127)
    out['one'], out['two'] = mesh.bones[:, 0], mesh.bones[:, 1]
    out['weight'] = np.round(np.clip(mesh.weight, 0, 1) * 255)
    table = np.arange(OWN + len(mesh.colours))
    for k, colour in enumerate(mesh.colours):
        if colour not in colours:
            colours.append(colour)
        table[OWN + k] = OWN + colours.index(colour)
    out['part'] = table[mesh.part]
    return out


def _mesh(points, tris, reach, colours):
    part = points['part'].astype(int)
    used = sorted({int(p) for p in part if p >= OWN})
    table = {p: OWN + k for k, p in enumerate(used)}
    return Mesh(points['place'] / 32767 * reach, points['wind'] / 32767, points['normal'] / 127, points['shade'] / 127,
                np.stack([points['one'], points['two']], 1), points['weight'] / 255,
                [table.get(int(p), int(p)) for p in part], tris, [colours[p - OWN] for p in used])


def read():
    """All that the files hold now: {set: {'rigs': …, 'acts': …, 'models': …}}, in the form of the pieces."""
    out = {}
    if not os.path.exists(LIST):
        return out
    with open(LIST, encoding='utf-8') as f:
        listing = json.load(f)
    for group, s in listing['sets'].items():
        with open(os.path.join(ROOT, 'public', s['file']), 'rb') as f:
            raw = f.read()
        points = np.frombuffer(raw, POINT, s['points'][1], s['points'][0])
        indices = np.frombuffer(raw, '<u2', s['indices'][1], s['indices'][0])
        poses = np.frombuffer(raw, '<f2', s['poses'][1] * 4, s['poses'][0]).reshape(-1, 4)
        have = out[group] = {'rigs': {}, 'acts': {}, 'models': {}}
        for name, r in s['rigs'].items():
            n = len(r['bones'])
            have['rigs'][name] = r['bones']
            for act, (at, moments, stride, ms, once) in r['acts'].items():
                have['acts'][f'{name}:{act}'] = dict(moves=poses[at:at + moments * n * 2].reshape(moments, n, 2, 4), stride=stride, ms=ms, once=once)
        for name, m in s['models'].items():
            def part(span):
                p0, pn, i0, i_n = span
                return _mesh(points[p0:p0 + pn], indices[i0:i0 + i_n].reshape(-1, 3), s['reach'], s['colours'])
            have['models'][name] = dict(rig=m['rig'], kind=m['kind'], box=m['box'], ahead=m.get('ahead', 0.0), seats=m.get('seats', []), near=part(m['near']), far=part(m['far']) if 'far' in m else None)
    return out


@contextlib.contextmanager
def _alone():
    """Only one at a time may read, change and write the files."""
    os.makedirs(CACHE, exist_ok=True)
    with open(os.path.join(CACHE, 'lock'), 'w') as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        yield


def join(pieces=None, drop=()):
    """Puts pieces (all of the cache, if none are given) into the files; `drop`: names of bodies, skeletons or
    skeleton:act to take out."""
    with _alone():
        have = read()
        for kind, group, name, data in kept() if pieces is None else pieces:
            have.setdefault(group, {'rigs': {}, 'acts': {}, 'models': {}})[kind + 's'][name] = data
        for s in have.values():
            for name in drop:
                for k in ('rigs', 'acts', 'models'):
                    s[k].pop(name, None)
                for key in [k for k in s['acts'] if k.startswith(name + ':')]:
                    s['acts'].pop(key)
        return _write(have)


def _write(have):
    listing, sizes = {'v': 2, 'sets': {}}, {}
    os.makedirs(FILES, exist_ok=True)
    for group in SETS:
        s = have.get(group)
        if not s or not s['rigs']:
            continue
        reach, colours = REACH[group], []
        points, indices, poses = [], [], []
        np_, ni, nt = 0, 0, 0
        rigs, models, seen = {}, {}, {}
        for name in sorted(s['rigs']):
            bones = list(s['rigs'][name])
            acts = {}
            for key in sorted(k for k in s['acts'] if k.split(':')[0] == name):
                a = s['acts'][key]
                moves = np.asarray(a['moves'], '<f2')
                if moves.shape[1:] != (len(bones), 2, 4):
                    raise ValueError(f'{group} {key}: made for {moves.shape[1]} bones, the skeleton has {len(bones)}; run: figures.py make {name}')
                raw = moves.tobytes()
                if raw not in seen:                             # an act under a second name takes no room
                    seen[raw] = nt
                    poses.append(raw)
                    nt += moves.size // 4
                acts[key.split(':')[1]] = [seen[raw], len(moves), _short(a['stride']), int(a['ms']), int(a['once'])]
            if 'stand' not in acts and any(m['rig'] == name for m in s['models'].values()):
                raise ValueError(f'{group}: the skeleton {name} has no act "stand"')
            rigs[name] = {'bones': bones, 'acts': acts}
        lies = {}
        for name in sorted(s['models']):
            m = s['models'][name]
            if m['rig'] not in rigs:
                raise ValueError(f'{group} {name}: there is no skeleton {m["rig"]}')
            entry = {'rig': m['rig'], 'kind': m['kind']}
            for level in ('near', 'far'):
                mesh = m.get(level)
                if mesh is None:
                    continue
                p, i = _points(mesh, reach, colours), np.asarray(mesh.tris, '<u2').ravel()
                _check(f'{group} {name} {level}', p, i, len(rigs[m['rig']]['bones']))
                raw = p.tobytes(), i.tobytes()
                if raw not in lies:                             # nor does a body under a second name, which only wears other colours
                    lies[raw] = [np_, len(p), ni, len(i)]
                    points.append(raw[0])
                    indices.append(raw[1])
                    np_, ni = np_ + len(p), ni + len(i)
                entry[level] = lies[raw]
            entry['box'] = [_short(v) for v in m['box']]
            if m.get('ahead'):
                entry['ahead'] = _short(m['ahead'])
            if m.get('seats'):
                entry['seats'] = [[role, *(_short(v) for v in place)] for role, *place in m['seats']]
            models[name] = entry
        raw = b''.join(points)
        at_i = len(raw)
        raw += b''.join(indices)
        raw += b'\0' * (-len(raw) % 16)
        at_p = len(raw)
        raw += b''.join(poses)
        file = f'art/live/{group}.bin'
        _put(os.path.join(ROOT, 'public', file), raw)
        sizes[group] = dict(all=len(raw), points=at_i, indices=ni * 2, poses=nt * 8, models=len(models), rigs=len(rigs))
        listing['sets'][group] = {
            'file': file, 'mark': hashlib.sha1(raw).hexdigest()[:8], 'reach': reach, 'points': [0, np_], 'indices': [at_i, ni], 'poses': [at_p, nt],
            'colours': colours, 'rigs': rigs, 'models': models}
    _put(LIST, tidy(listing).encode())
    return sizes


def _short(v):
    """A number of the list: four places are a twentieth of a millimetre."""
    v = round(float(v), 4)
    return int(v) if v == int(v) else v


def _put(path, raw):
    """Writes a file in one stroke, and leaves it untouched when nothing has changed."""
    if os.path.exists(path):
        with open(path, 'rb') as f:
            if f.read() == raw:
                return
    spare = f'{path}.{os.getpid()}'
    with open(spare, 'wb') as f:
        f.write(raw)
    os.replace(spare, path)


def _check(who, p, i, bones):
    """What the graphics chip would not forgive."""
    if len(p) > 65535:
        raise ValueError(f'{who}: too many points')
    if len(i) % 3 or (len(i) and i.max() >= len(p)):
        raise ValueError(f'{who}: a triangle names a point that is not there')
    if max(p['one'].max(), p['two'].max()) >= bones:
        raise ValueError(f'{who}: a point hangs on a bone that is not there')
    size = np.linalg.norm(p['normal'].astype(float), axis=1) / 127
    if np.abs(size - 1).max() > 0.02:
        raise ValueError(f'{who}: a normal is not of length one ({size.min():.2f} to {size.max():.2f})')


ROOM = 4_000_000         # bytes for all four files; the same limit stands in scripts/check-weight.mjs
MOST = {'people': 700, 'beasts': 700, 'boats': 2500, 'things': 2500}


def check(rigs):
    """Reads the files as the game does and looks for whatever would be seen as a fault. `rigs`: the skeletons the modules know,
    {(set, name): Rig}. Gives (faults, remarks)."""
    from . import pose
    faults, remarks, whole = [], [], 0
    with open(LIST, encoding='utf-8') as f:
        raw = f.read()
    listing = json.loads(raw)
    if raw != tidy(listing):
        faults.append('src/art/live.json is not laid out as the formatter wants it')
    for group, s in listing['sets'].items():
        with open(os.path.join(ROOT, 'public', s['file']), 'rb') as f:
            data = f.read()
        whole += len(data)
        if hashlib.sha1(data).hexdigest()[:8] != s['mark']:
            faults.append(f'{group}: the mark in the list is not that of the file')
    for group, have in read().items():
        for name, m in have['models'].items():
            for level in ('near', 'far'):
                mesh = m[level]
                if mesh is None:
                    continue
                who = f'{group} {name} {level}'
                if not np.isfinite(mesh.place).all() or np.abs(np.linalg.norm(mesh.normal, axis=1) - 1).max() > 0.02:
                    faults.append(f'{who}: a point or a normal is wrong')
                if mesh.tris.max() >= len(mesh.place) or mesh.bones.max() >= len(have['rigs'][m['rig']]):
                    faults.append(f'{who}: an index is out of range')
                if len(mesh.tris) > MOST[group]:
                    faults.append(f'{who}: {len(mesh.tris)} triangles, {MOST[group]} are allowed')
                p = mesh.place[mesh.tris]
                area = np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1)
                if (area < 1e-9).any():
                    remarks.append(f'{who}: {int((area < 1e-9).sum())} triangles without any breadth')
                if m['kind'] == 'body' and np.einsum('ij,ij->', p[:, 0], np.cross(p[:, 1], p[:, 2])) <= 0:
                    faults.append(f'{who}: inside out')
                if len(mesh.tris) > 260 and level == 'far':
                    remarks.append(f'{who}: {len(mesh.tris)} triangles are many for a far body')
        for key, a in have['acts'].items():
            who, rows = f'{group} {key}', a['moves'].astype(float)
            if not np.isfinite(rows).all():
                faults.append(f'{who}: a pose is not a number')
                continue
            if np.abs(np.linalg.norm(rows[:, :, 1], axis=-1) - 1).max() > 0.004:
                faults.append(f'{who}: a turning is not of length one')
            after = rows[1:] if a['once'] else np.roll(rows, -1, 0)
            turn = (rows[:len(after), :, 1] * after[:, :, 1]).sum(-1)
            if (turn < 0).any():
                faults.append(f'{who}: a turning changes its sign between two moments')
            elif turn.size and turn.min() < 0.80:
                remarks.append(f'{who}: a bone turns {2 * np.degrees(np.arccos(turn.min())):.0f} degrees between two moments')
            if bool(a['stride']) == bool(a['ms']):
                faults.append(f'{who}: an act has either a stride or a time')
            rig = rigs.get((group, key.split(':')[0]))
            if rig is None:
                remarks.append(f'{who}: no module knows this skeleton any more')
            else:
                gone, where = pose.slide(rig, a, rows)
                if gone > 0.01 * rig.height:
                    faults.append(f'{who}: a planted foot slips by {gone / rig.height:.3f} of the height ({where})')
        for name in have['rigs']:
            if f'{name}:stand' not in have['acts']:
                faults.append(f'{group} {name}: there is no act "stand"')
    if whole > ROOM:
        faults.append(f'the files together have {whole} bytes, {ROOM} are allowed')
    return faults, remarks


# ---------------------------------------------------------------- the list as the repository's formatter writes it

def tidy(value):
    return _tidy(value, 0, 0) + '\n'


def _tidy(value, depth, before):
    """`before`: letters on the line ahead of the value. Objects open on lines of their own; an array stays on one line when it fits."""
    if isinstance(value, dict):
        if not value:
            return '{}'
        pad = '  ' * (depth + 1)
        rows = [f'{pad}{json.dumps(k)}: {_tidy(v, depth + 1, len(pad) + len(json.dumps(k)) + 2)}' for k, v in value.items()]
        return '{\n' + ',\n'.join(rows) + '\n' + '  ' * depth + '}'
    flat = json.dumps(value, ensure_ascii=False)
    if not isinstance(value, list) or before + len(flat) + 1 <= 110 and not any(isinstance(v, dict) for v in value):
        return flat
    pad = '  ' * (depth + 1)
    return '[\n' + ',\n'.join(pad + _tidy(v, depth + 1, len(pad)) for v in value) + '\n' + '  ' * depth + ']'
