# SPDX-License-Identifier: GPL-3.0-or-later
"""The letters: Gentium Book 7.000 of SIL Global, cut down to what the game needs and given a name of its own.

Why this family stands in docs/design/notes/interface-sheet.md, "Progress". Its licence (SIL Open Font Licence 1.1) lets anybody change it and
pass it on under the same licence, but a changed one must not bear the names "Gentium" and "SIL": the cut-down family is called "Steward".

The original is fetched once from its makers and checked against its known mark; it is kept in from-outside/, which is not part of the repository.
Needs fonttools and brotli (see requirements.txt).
"""
import hashlib
import io
import urllib.request
import zipfile
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'public' / 'ui'
FROM = 'https://software.sil.org/downloads/r/gentium/GentiumBook-7.000.zip'
MARK = 'fa4e35bcea62dd68befabf4bb7c2765aacd2691f51ec8ae008f5f913ef49f419'
NAME = 'Steward'
CUTS = {'regular': 'Regular', 'bold': 'Bold', 'italic': 'Italic'}

SIGNS = [
    (0x20, 0x7E), (0xA0, 0xFF),  # Latin, first part
    (0x100, 0x17F),  # Latin with accents: Central and Eastern Europe, Baltic, Turkish, Maltese, Welsh
    0x18F, 0x192, 0x1A0, 0x1A1, 0x1AF, 0x1B0, (0x1CD, 0x1DC), 0x1E6, 0x1E7, (0x1EA, 0x1EB), (0x1FA, 0x1FF), (0x200, 0x21B), 0x21E, 0x21F,
    (0x226, 0x233), 0x259, 0x253, 0x257, 0x199, 0x198, 0x181, 0x18A, 0x186, 0x190, 0x254, 0x25B, 0x14A, 0x14B, 0x1B4, 0x1B3,
    (0x1E00, 0x1EF9),  # Latin with accents below and above, among them the signs of Egyptian words: ḥ ḫ ẖ ṯ ḏ; and Vietnamese
    (0xA722, 0xA725),  # ꜣ and ꜥ, capital and small
    0x2BC, 0x2BB, 0x2BE, 0x2BF, 0x2C6, 0x2C7, (0x2D8, 0x2DD),
    0x300, 0x301, 0x302, 0x303, 0x304, 0x306, 0x307, 0x308, 0x309, 0x30A, 0x30B, 0x30C, 0x31B, 0x323, 0x324, 0x325, 0x326, 0x327, 0x328, 0x32D, 0x32E, 0x330, 0x331,
    (0x2002, 0x200B), 0x2010, 0x2011, 0x2012, 0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2020, 0x2021, 0x2022, 0x2026, 0x202F, 0x2030,
    0x2032, 0x2033, 0x2039, 0x203A, 0x2044, 0x2070, (0x2074, 0x2079), (0x2080, 0x2089), 0x20AC, 0x2116, 0x2122,
    (0x2153, 0x2154), (0x215B, 0x215E), (0x2190, 0x2193), 0x2212, 0x2248, 0x2260, 0x2264, 0x2265, 0x221E, 0x2713,
]
# Accents in their places, the forms some languages ask for, joined letters, fractions, raised figures, figures with and without tails.
FEATURES = ['kern', 'mark', 'mkmk', 'ccmp', 'locl', 'liga', 'frac', 'sups', 'subs', 'lnum', 'onum']
# Room above and below, so that capitals and figures stand in the middle of their line: on a label nothing has to be nudged.
ABOVE, BELOW = 0.93, 0.29


def original():
    kept = HERE / 'from-outside' / FROM.rsplit('/', 1)[1]
    if not kept.exists():
        kept.parent.mkdir(exist_ok=True)
        with urllib.request.urlopen(FROM, timeout=100) as answer:
            kept.write_bytes(answer.read())
    data = kept.read_bytes()
    if hashlib.sha256(data).hexdigest() != MARK:
        raise SystemExit(f'{kept} is not the file this was made with.')
    return zipfile.ZipFile(io.BytesIO(data))


def signs():
    for s in SIGNS:
        yield from (s,) if isinstance(s, int) else range(s[0], s[1] + 1)


def cut(box, ours, theirs):
    font = TTFont(io.BytesIO(box.read(f'GentiumBook-7.000/GentiumBook-{theirs}.ttf')), recalcTimestamp=False)
    options = subset.Options()
    options.layout_features = FEATURES
    options.hinting = False  # telephones and today's screens do not use it, and it is a third of the weight
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.name_languages = [0x409]
    options.notdef_outline = True
    options.glyph_names = False
    options.drop_tables += ['Silf', 'Sill', 'Feat', 'Glat', 'Gloc', 'DSIG', 'meta']
    small = subset.Subsetter(options)
    small.populate(unicodes=list(signs()))
    small.subset(font)

    names = font['name']
    style = {'regular': 'Regular', 'bold': 'Bold', 'italic': 'Italic'}[ours]
    for number, words in {
        1: NAME, 2: style, 3: f'{NAME} {style} 1.000', 4: f'{NAME} {style}', 5: 'Version 1.000; cut down from another family, see the copyright notice', 6: f'{NAME}-{style}',
    }.items():
        names.setName(words, number, 3, 1, 0x409)
    unit = font['head'].unitsPerEm
    up, down = round(ABOVE * unit), round(BELOW * unit)
    font['hhea'].ascent, font['hhea'].descent, font['hhea'].lineGap = up, -down, 0
    os2 = font['OS/2']
    os2.sTypoAscender, os2.sTypoDescender, os2.sTypoLineGap = up, -down, 0
    os2.usWinAscent, os2.usWinDescent = max(up, os2.usWinAscent), max(down, os2.usWinDescent)
    font.flavor = 'woff2'
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f'letters-{ours}.woff2'
    font.save(path)
    print(f'{path.name}: {path.stat().st_size} bytes, {len(font.getBestCmap())} signs')


def make():
    box = original()
    for ours, theirs in CUTS.items():
        cut(box, ours, theirs)
    (OUT / 'letters-licence.txt').write_bytes(
        b'The letters of the game, the family "Steward" (letters-*.woff2), are cut down from Gentium Book 7.000,\n'
        b'https://software.sil.org/gentium/ : fewer signs, other spacing of lines, no hinting. They stand under the same licence:\n\n'
        + box.read('GentiumBook-7.000/OFL.txt').replace(b'\r\n', b'\n')
    )


if __name__ == '__main__':
    make()
