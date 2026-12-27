# SPDX-License-Identifier: GPL-3.0-or-later
"""The children of the valley: two builds (builds.py), from seven to twelve years and from two to six, and the smallest, who is carried.

Until about the sixth year they went naked and later in a short wrap, a strap or a plain dress, often with a lock at the right side of a
shaven head: docs/research/visual/people-animals.md, part 1 ("children"). In this game, which children play too, every child wears a short
wrap or a dress.
"""
from . import cloth
from .builds import CHILD, YOUTH
from .kit import body

Y, C = YOUTH.rig, CHILD.rig
BIG, BIGGER = 1.24, 1.52                                          # how much larger the head is than a grown one of the same height


def _lad(b, f, head, **more):
    f.flesh(b, head=head, stout=0.98, arms=0.90, legs=0.90, **more)
    f.crop(b, head=head)


@body(Y, 'boy', near=560, far=165)
def boy(b):
    """Seven to twelve: hair cropped, a short wrap."""
    _lad(b, YOUTH, BIG)
    YOUTH.wrap(b, hem=0.300, top=0.566, wide=0.068)


@body(Y, 'boy-lock', near=580, far=170)
def boy_lock(b):
    """The same with the plaited lock on the right of a shaven head, m4 to m8."""
    YOUTH.flesh(b, head=BIG, stout=0.98, arms=0.90, legs=0.90)
    YOUTH.wrap(b, hem=0.300, top=0.566, wide=0.068)
    cloth.side_lock(YOUTH, b, k=BIG, long=0.085)


@body(Y, 'girl', near=600, far=175)
def girl(b):
    """A plain dress to the shin with two straps, hair to the nape."""
    YOUTH.flesh(b, woman=True, head=BIG, stout=0.97, arms=0.88, legs=0.88)
    cloth.gown(YOUTH, b, hem=0.170, top=0.712, straps='RL', slant=0.06, wide=0.060)
    cloth.bob(YOUTH, b, k=BIG, low=-0.004)


@body(Y, 'early-boy', near=560, far=170)
def early_boy(b):
    """m1 and m2: thick hair to the nape, a scrap of skin round the hips."""
    YOUTH.flesh(b, head=BIG, stout=0.98, arms=0.90, legs=0.90)
    YOUTH.wrap(b, hem=0.340, top=0.566, wide=0.070, room=0.010, part=3, knot=False)
    cloth.bushy(YOUTH, b, k=BIG, room=0.006, back=0)


@body(Y, 'early-girl', near=600, far=175)
def early_girl(b):
    """m1 and m2: a skirt of coarse linen, a skin over breast and one shoulder."""
    YOUTH.flesh(b, woman=True, head=BIG, stout=0.97, arms=0.88, legs=0.88)
    cloth.gown(YOUTH, b, hem=0.170, top=0.712, straps='L', slant=0.06, wide=0.060, part=3)
    cloth.bushy(YOUTH, b, k=BIG, room=0.007, back=-0.040)


@body(C, 'child', near=520, far=160)
def child(b):
    """Two to six: a big round head shaven but for a lock, a short wrap."""
    CHILD.flesh(b, head=BIGGER, stout=1.08, arms=0.96, legs=0.92, belly=0.25)
    CHILD.wrap(b, hem=0.250, top=0.520, wide=0.070, knot=False)
    cloth.side_lock(CHILD, b, k=BIGGER, long=0.070)


@body(C, 'child-girl', near=540, far=165)
def child_girl(b):
    """The same age: a little dress."""
    CHILD.flesh(b, head=BIGGER, stout=1.06, arms=0.94, legs=0.92)
    CHILD.crop(b, head=BIGGER)
    cloth.gown(CHILD, b, hem=0.150, top=0.668, straps='RL', slant=0.05, wide=0.064, stout=1.06)


@body(C, 'early-child', near=520, far=165)
def early_child(b):
    """m1 and m2."""
    CHILD.flesh(b, head=BIGGER, stout=1.08, arms=0.96, legs=0.92, belly=0.25)
    CHILD.wrap(b, hem=0.270, top=0.520, wide=0.072, room=0.010, part=3, knot=False)
    cloth.bushy(CHILD, b, k=BIGGER, room=0.004, back=0)
