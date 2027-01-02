# SPDX-License-Identifier: GPL-3.0-or-later
"""The four builds of people, and which acts each takes up.

    adult   men and women from thirteen years on; women are drawn a little smaller by the game (1.61 to 1.68 m and 1.50 to 1.54 m)
    old     the same bones with a stoop: it comes with age, not with rank
    youth   seven to twelve
    child   two to six

The measures: docs/research/visual/people-animals.md, part 1 ("body", "children").
"""
from . import craft, field, going, house, manners, play, shore  # noqa: F401  (they register the acts)
from .folk import Folk

ADULT = Folk('adult', 1.65)
OLD = Folk('old', 1.62, stoop=15)
# Taller head, shorter legs: the shares of a child of nine and one of four.
YOUTH = Folk('youth', 1.24, arms=0.96, joints=dict(
    root=(0.0, 0.0, 0.505), waist=(0.004, 0.0, 0.585), chest=(-0.004, 0.0, 0.673), neck=(-0.012, 0.0, 0.797), head=(-0.006, 0.0, 0.845), crown=(-0.004, 0.0, 1.0),
    arm=(-0.010, 0.098, 0.772), thigh=(0.0, 0.050, 0.502), shin=(0.006, 0.054, 0.266), foot=(-0.012, 0.055, 0.040)))
CHILD = Folk('child', 0.94, arms=0.90, joints=dict(
    root=(0.0, 0.0, 0.455), waist=(0.004, 0.0, 0.540), chest=(-0.004, 0.0, 0.632), neck=(-0.010, 0.0, 0.752), head=(-0.006, 0.0, 0.795), crown=(-0.004, 0.0, 1.0),
    arm=(-0.008, 0.096, 0.728), thigh=(0.0, 0.050, 0.452), shin=(0.006, 0.054, 0.240), foot=(-0.012, 0.055, 0.042)))

BEAR = 'head shoulder yoke hands tray bag tool hip'               # each with its `-still`
ADULT.acts('stand walk stroll run staff staff-still lead drive drive-still pull pull-still sling plough sow swim wade ' + ' '.join(f'{b} {b}-still' for b in BEAR.split()))
ADULT.acts('sit squat stool lean sleep talk greet bow prostrate humble shade cover cower shiver fan pray offer mourn dance clap flute harp drink eat')
ADULT.acts('hoe reap reap-up pluck pluck-up glean bind winnow sieve sweep fork pour fill draw shaduf pick')
ADULT.acts('lift lever heave chisel hammer beat polish saw adze chop mould tread lay turn blow mend write write-up count')
ADULT.acts('grind quern pound knead bake stir stir-vat spin weave loom wash milk feed feed-low')
ADULT.acts('haul angle spear row paddle paddle-left pole pole-still sound steer steer-left helm helms braces split')
OLD.acts('stand stroll staff staff-still sit squat stool lean sleep talk greet cover cower shiver pray drink eat mend spin split')
YOUTH.acts('stand walk run sit squat sleep head head-still hands hands-still bag bag-still drive drive-still swim talk greet cover shiver eat sweep glean juggle jump toss wave')
CHILD.acts('stand walk run sit squat sleep cover shiver eat jump toss dig wave')
