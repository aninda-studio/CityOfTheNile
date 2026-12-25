# SPDX-License-Identifier: GPL-3.0-or-later
"""Makes everything in public/ui/ again from nothing: paper, pen, labels, letters.

    pip install -r art/interface/requirements.txt
    python art/interface/make.py                 all of it
    python art/interface/make.py paper labels    only some
    python art/interface/measure.py              weights, and contrast of words on the finished pictures

The same input gives the same bytes. All chance comes from the names of the pieces (common.chance).
What it looks like in use: art/interface/sample.html.
"""
import sys


def main(names):
    for name in names or ['paper', 'pen', 'labels', 'letters']:
        __import__(name).make()


if __name__ == '__main__':
    main(sys.argv[1:])
