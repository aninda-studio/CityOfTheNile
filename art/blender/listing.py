# SPDX-License-Identifier: GPL-3.0-or-later
"""The list of finished pictures that the game reads, and the putting together of shares of the work.
Needs nothing but Python itself.

    python listing.py join OUT FOLDER [FOLDER ...]

Each FOLDER holds b/*.webp and pictures.json as `bake.py bake` leaves them. OUT gets them all; the word
`game` for OUT means the game itself: public/art/b and src/art/pictures.json.
"""
import fcntl
import glob
import json
import os
import shutil
import sys

GAME = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
PICTURES = os.path.join(GAME, 'public', 'art', 'b')
LISTING = os.path.join(GAME, 'src', 'art', 'pictures.json')


def note(listing, name, entry, part, still=None):
    """Writes a model's entry into the list: whole, or (`part`) only the looks that were made afresh.
    `still`: the looks the model has now; others are dropped."""
    with open(listing + '.lock', 'w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        book = {}
        if os.path.exists(listing):
            with open(listing, encoding='utf-8') as f:
                book = json.load(f)
        if part and name in book:
            merged = {**book[name]['looks'], **entry['looks']}
            entry['looks'] = {k: v for k, v in merged.items() if still is None or k in still}
        book[name] = entry
        lines = []
        for k in sorted(book):
            head = {a: b for a, b in book[k].items() if a != 'looks'}
            rows = ',\n'.join(f"   {json.dumps(t)}: {json.dumps(r, separators=(',', ':'))}" for t, r in sorted(book[k]['looks'].items()))
            lines.append(f"{json.dumps(k)}: {json.dumps(head, separators=(',', ':'))[:-1]},\"looks\":{{\n{rows}\n }}}}")
        with open(listing, 'w', encoding='utf-8') as f:
            f.write('{\n' + ',\n'.join(lines) + '\n}\n')


def join(out, folders):
    pictures, listing = (PICTURES, LISTING) if out == 'game' else (os.path.join(out, 'b'), os.path.join(out, 'pictures.json'))
    os.makedirs(pictures, exist_ok=True)
    count = 0
    for folder in sorted(folders):
        if not os.path.exists(os.path.join(folder, 'pictures.json')):
            continue
        for path in glob.glob(os.path.join(folder, 'b', '*.webp')):
            shutil.copy(path, pictures)
            count += 1
        with open(os.path.join(folder, 'pictures.json'), encoding='utf-8') as f:
            for name, entry in json.load(f).items():
                note(listing, name, entry, True)
    if os.path.exists(listing + '.lock'):
        os.remove(listing + '.lock')
    print(count, 'pictures of', len(folders), 'shares')


def tidy():
    """Removes pictures that no look in the list uses any more."""
    with open(LISTING, encoding='utf-8') as f:
        book = json.load(f)
    used = set()
    for name, entry in book.items():
        for tag, rec in entry['looks'].items():
            file = name + ('-' + tag if tag else '')
            used |= {file + ('' if s == 'idle' else '-' + s) for s in rec['b']} | {file + '-' + k for k in ('low', 'low2', 'front') if k in rec}
    gone = [p for p in glob.glob(os.path.join(PICTURES, '*.webp')) if os.path.basename(p)[:-5] not in used]
    for p in gone:
        os.remove(p)
    print(len(used), 'pictures in use,', len(gone), 'old ones removed')


if __name__ == '__main__':
    if len(sys.argv) > 3 and sys.argv[1] == 'join':
        join(sys.argv[2], sys.argv[3:])
    elif len(sys.argv) == 2 and sys.argv[1] == 'tidy':
        tidy()
    else:
        sys.exit(__doc__)
