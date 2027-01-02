# SPDX-License-Identifier: GPL-3.0-or-later
"""The modelling kit for the pictures of Civilization of the Nile.

Everything is given in the game's own ground coordinates: x runs east, y runs SOUTH (down the
screen), z runs up, one unit is one ground tile, and (0, 0) is the north-west corner of the
building's footprint. See art/README.md.
"""
from .beasts import *
from .materials import M, colour, custom
from .paint import *
from .parts import *
from .people import *
from .plants import *
from .props import *
from .shapes import *
from .stage import (building, core, dig, facing, fragile, growth, item, keep_off, level, litter, mirrored, model, only, paving, pile, post, rng, smoke, stage_at, state, variant, working)
