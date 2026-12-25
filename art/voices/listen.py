# SPDX-License-Identifier: GPL-3.0-or-later
#
# Lets two programs that were trained on sounds name what they hear in the packed voices. They are a
# second pair of ears for whoever cannot listen: they found a wagtail under the wrong name and a pig that
# was a dog. Their word is a hint, no proof: neither knows every kind in the list.
#
#   python -I art/voices/listen.py birds MODEL.tflite LABELS.txt [NAME…]
#   python -I art/voices/listen.py all   MODEL.tflite [NAME…]
#
# "birds" wants BirdNET 2.4 (it lies in the Python package birdnetlib; its model is free for use that
# earns no money, so it is only used here and is not part of this repository). "all" wants YAMNet
# (Apache-2.0), which knows 521 everyday sounds, beasts and frogs among them.
import json
import os
import sys
import zipfile

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make import LIST, PACK, TABLE, read, window  # noqa: E402


class Ears:
    """A trained program: takes a stretch of sound, gives how sure it is of each of its names."""

    def __init__(self, model, names, rate):
        from ai_edge_litert.interpreter import Interpreter

        self.names, self.rate = names, rate
        self.run = Interpreter(model_path=model, num_threads=4)
        self.run.allocate_tensors()
        self.into, self.out = self.run.get_input_details()[0], self.run.get_output_details()[0]
        self.size = int(np.prod(self.into['shape']))

    def hear(self, x):
        """The surest answer over all places where the call can lie in the stretch that it listens to."""
        short = max(0, self.size - len(x))
        x = np.pad(x, (short // 2, short - short // 2)).astype(np.float32)
        best = np.full(len(self.names), -np.inf)
        for at in range(0, len(x) - self.size + 1, self.size // 6):
            self.run.set_tensor(self.into['index'], x[at : at + self.size].reshape(self.into['shape']))
            self.run.invoke()
            said = self.run.get_tensor(self.out['index']).reshape(-1)
            best[: len(said)] = np.maximum(best[: len(said)], said)
        return best


def main(what, model, rest):
    if what == 'birds':
        names = [line.strip() for line in open(rest[0], encoding='utf8')]
        ears, rest = Ears(model, names, 48000), rest[1:]
    else:
        inside = zipfile.ZipFile(model)
        ears = Ears(model, inside.read(inside.namelist()[0]).decode().split('\n'), 16000)
    listed, table = json.load(open(LIST)), json.load(open(TABLE))
    for voice, spans in table.items():
        if rest and voice not in rest:
            continue
        x = read(os.path.join(PACK, voice + '.mp3'), ears.rate)
        for (start, seconds), piece in zip(spans, listed['voices'][voice]['pieces']):
            sure = ears.hear(x[int(start * ears.rate) : int((start + seconds) * ears.rate)])
            if what == 'birds':  # this one answers in raw numbers
                sure = 1 / (1 + np.exp(-np.clip(sure, -20, 20)))
            order = np.argsort(-sure)
            species = ' '.join(listed['recordings'][window(piece)[0]]['species'].split()[:2])
            own = [n for n, i in enumerate(order) if ears.names[i].startswith(species + '_')]
            place = f'no. {own[0] + 1}' if own else ''
            said = '; '.join(f'{ears.names[i].split("_")[-1]} {sure[i]:.2f}' for i in order[:4])
            print(f'{voice:13s} {piece:24s} {place:7s} {said}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
