# SPDX-License-Identifier: GPL-3.0-or-later
"""Makes the living bodies of the game (art/README.md, "Moving bodies").

    python figures.py list                      what there is: skeletons, acts, bodies
    python figures.py make  [WHAT ...]          builds, checks, and puts it into the game's files; everything, if nothing is named
    python figures.py build [WHAT ...]          the same into the cache only (art/blender/out/live/)
    python figures.py join                      puts all pieces of the cache into the files
    python figures.py look  NAME [ACT ...]      a sheet of one body as the game shows it: art/blender/out/live-NAME.png
    python figures.py aboard BOAT [ACT ...]     a boat on the water with its crew: art/blender/out/aboard-BOAT.png
    python figures.py check                     tests the files that lie in the game
    python figures.py drop  NAME ...            takes bodies or skeletons out of the files

WHAT is a module (farm), a set (beasts), a skeleton (adult: with its acts and all bodies on it), an act (adult:reap) or
a body (ox: with nothing else). `--jobs 3` builds side by side. `look` takes `--coat NAME`, `--far`, `--with jar-head,hoe`,
`--ppt 240`, `--moments 8`, `--from 0,90` (the ways it faces, degrees).
"""
import glob
import importlib
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
os.environ.setdefault('OMP_NUM_THREADS', '1')
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')

from live import kit, look, pose, store  # noqa: E402

TOOLS = ('kit', 'mesh', 'pose', 'gaits', 'four', 'bird', 'folk', 'cloth', 'hulls', 'store', 'look', '__init__')
COATS = {}


def load():
    for path in sorted(glob.glob(os.path.join(HERE, 'live', '*.py'))):
        name = os.path.basename(path)[:-3]
        if name in TOOLS:
            continue
        m = importlib.import_module('live.' + name)
        for kind, rows in getattr(m, 'COATS', {}).items():
            COATS[kind] = rows


def jobs(names):
    """The pieces to build: ('rig' | 'act' | 'model', set, name)."""
    out = []
    module = lambda d: d['module'].split('.')[-1]
    found = set()
    for (group, rig), r in kit.RIGS.items():
        acts = {f'{rig}:{a}': d for a, d in r.acts.items()}
        whole = not names or group in names or rig in names
        for n in names:
            if n == group or n == rig or n in acts or any(module(d) == n for d in acts.values()):
                found.add(n)
        mine = [k for k, d in acts.items() if whole or k in names or module(d) in names]
        bodies = [(g, b) for (g, b), d in kit.BODIES.items() if d['rig'] is r]
        some = [b for g, b in bodies if whole or b in names or module(kit.BODIES[g, b]) in names]
        found |= {n for n in names for g, b in bodies if n == b or module(kit.BODIES[g, b]) == n}
        if mine or some:
            out.append(('rig', group, rig))
        out += [('act', group, k) for k in mine] + [('model', group, b) for b in some]
    lost = set(names) - found
    if lost:
        raise SystemExit(f'nothing is called {", ".join(sorted(lost))}; see: figures.py list')
    return out


def make_one(job):
    kind, group, name = job
    began = time.time()
    if kind == 'rig':
        data, say = kit.RIGS[group, name].bones, ''
    elif kind == 'act':
        rig, act = name.split(':')
        r = kit.RIGS[group, rig]
        data, found = pose.moments(r, act)
        say = ''
        if found['slide'][0] > 0.01 * r.height:
            say += f'  a planted foot SLIPS {found["slide"][0] / r.height * 100:.1f} hundredths of the height ({found["slide"][1]})'
        if found['short'][0] > 0.012 * r.height:
            say += f'  a foot or hand is {found["short"][0] / r.height * 100:.1f} hundredths SHORT of its place ({found["short"][1]})'
    else:
        data = kit.build(group, name)
        n, f = data['near'], data['far']
        say = f'  {len(n.tris)} triangles, {len(n.place)} points' + (f'; far {len(f.tris)}, {len(f.place)}' if f else '')
    store.keep(kind, group, name, data)
    return job, data, f'{kind} {group} {name}{say}  {time.time() - began:.1f} s'


def build(names, side=1):
    todo = jobs(names)
    done = []
    if side > 1:
        import multiprocessing
        with multiprocessing.get_context('fork').Pool(side) as pool:
            for job, data, say in pool.imap_unordered(make_one, sorted(todo, key=lambda j: j[0] != 'model')):
                done.append((*job, data))
                print(say, flush=True)
    else:
        for job in todo:
            _, data, say = make_one(job)
            done.append((*job, data))
            print(say, flush=True)
    return done


def coats():
    """The coats and plumages of every body in the game's files, for the lives to choose from: src/art/live-coats.json."""
    old = {}
    if os.path.exists(store.COATS):
        with open(store.COATS, encoding='utf-8') as f:
            old = json.load(f)['kinds']
    with open(store.LIST, encoding='utf-8') as f:
        bodies = {name for entry in json.load(f)['sets'].values() for name in entry['models']}
    kinds = {k: rows for k, rows in {**old, **COATS}.items() if k in bodies}
    store._put(store.COATS, store.tidy({'v': 1, 'kinds': {k: kinds[k] for k in sorted(kinds)}}).encode())


def tell(sizes):
    whole = 0
    for group, s in sizes.items():
        whole += s['all']
        print(f'{group}: {s["all"] / 1000:.0f} kB ({s["models"]} bodies: points {s["points"] / 1000:.0f}, triangles {s["indices"] / 1000:.0f}; {s["rigs"]} skeletons: poses {s["poses"] / 1000:.0f})')
    print(f'together {whole / 1e6:.2f} MB of {store.ROOM / 1e6:.0f}')


def option(args, name, otherwise=None, flag=False):
    if name not in args:
        return otherwise
    k = args.index(name)
    value = True if flag else args[k + 1]
    del args[k:k + (1 if flag else 2)]
    return value


def main(args):
    what = args.pop(0) if args else 'list'
    side = int(option(args, '--jobs', 1))
    load()
    if what == 'list':
        for (group, name), r in sorted(kit.RIGS.items()):
            print(f'{group} {name}: {len(r.bones)} bones; acts {" ".join(r.acts)}')
            print('    bodies ' + ' '.join(b for (g, b), d in kit.BODIES.items() if d['rig'] is r))
    elif what in ('make', 'build'):
        done = build(args, side)
        if what == 'make':
            tell(store.join(done))
            coats()
    elif what == 'join':
        tell(store.join())
        coats()
    elif what == 'drop':
        tell(store.join([], args))
    elif what == 'check':
        faults, remarks = store.check(kit.RIGS)
        for line in remarks:
            print('remark: ' + line)
        for line in faults:
            print('FAULT: ' + line)
        print(f'{len(faults)} faults, {len(remarks)} remarks')
        sys.exit(1 if faults else 0)
    elif what == 'look':
        coat, far = option(args, '--coat'), option(args, '--far', False, True)
        carried, ppt, moments = option(args, '--with', ''), int(option(args, '--ppt', 160)), int(option(args, '--moments', 6))
        sides = [float(v) for v in option(args, '--from', '35,145,215,325').split(',')]
        name = args[0]
        rows = COATS.get(name) or [dict(name='plain', colours=['#8a6a4c', '#2f2822', '#c9b48c', '#d8d0c2'], pied=0)]
        row = next((r for r in rows if r['name'] == coat), rows[0])
        path, low = look.sheet(name, row['colours'], row.get('pied', 0), acts=args[1:] or None, level='far' if far else 'near', ppt=ppt, moments=moments, headings=sides, carried=[c for c in carried.split(',') if c])
        print(path, f'  deepest point {low[0] * 460:.1f} cm in {low[1]} at {low[2]} ({low[3]})')
    elif what == 'aboard':
        coat, carried, ppt = option(args, '--coat'), option(args, '--with', ''), int(option(args, '--ppt', 150))
        sides, times = ([float(v) for v in option(args, n, d).split(',')] for n, d in (('--from', '0,90,180,270'), ('--at', '0')))
        roles, out, far = option(args, '--roles'), option(args, '--out'), option(args, '--far', False, True)
        name = args[0]
        rows = COATS[name]
        row = next((r for r in rows if r['name'] == coat), rows[0])
        print(look.aboard(name, (args[1:] or ['stand'])[0], row['colours'], [c for c in carried.split(',') if c], None if roles is None else roles.split(','), ppt, sides, times, out, 'far' if far else 'near'))
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
