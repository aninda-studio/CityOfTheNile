# SPDX-License-Identifier: GPL-3.0-or-later
#
# The voices of the animals: cuts single calls out of field recordings, takes the noise of the place
# away, brings them to one loudness and packs them, one small file for each kind of animal.
#
#   python -I art/voices/make.py fetch RAW          fetches the recordings of voices.json into RAW
#   python -I art/voices/make.py make RAW [NAME…]   writes public/art/voices/*.mp3 and the two tables
#   python -I art/voices/make.py tones              measures the middle tone of every packed call once more
#   python -I art/voices/make.py look OUT.png       draws what is packed, as sound pictures
#   python -I art/voices/make.py check              tests what is packed against the tables
#
# Needs numpy, scipy, soundfile, imageio-ffmpeg and, to look, matplotlib. README.md says where the
# recordings come from and how they were chosen.
import hashlib
import json
import os
import subprocess
import sys
import time
import urllib.request

import numpy as np
from scipy.signal import butter, resample_poly, sosfiltfilt, stft, istft

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
LIST = os.path.join(HERE, 'voices.json')
PACK = os.path.join(ROOT, 'public', 'art', 'voices')
TABLE = os.path.join(ROOT, 'src', 'audio', 'calls.json')
CREDITS = os.path.join(ROOT, 'src', 'content', 'recordings.json')

WORK = 32000  # samples a second while cutting
RATE = 24000  # samples a second in the packed file: nothing above 9 kHz is kept
# A file holds its calls one after another with silence between, so that a reader that starts a few
# hundredths of a second early or late (each one treats the first moment of an MP3 file differently)
# never cuts into a call or runs into the next.
LEAD, GAP = 0.10, 0.25
BEFORE, AFTER = 0.02, 0.08
CLEAN = 12  # how far the noise of the place is pressed down, in dB, where the list says nothing else
LOUD = -21.0  # the loudest fifth of a second of every call, in dB below full scale, as the ear weighs it
PEAK = 0.89


def ffmpeg():
    import imageio_ffmpeg

    return imageio_ffmpeg.get_ffmpeg_exe()


def read(path, rate):
    """Any sound file as one channel of numbers from -1 to 1."""
    raw = subprocess.run(
        [ffmpeg(), '-v', 'error', '-i', path, '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def fetch(folder):
    """The recordings themselves are not kept in the repository; the list knows their fingerprints."""
    recordings = json.load(open(LIST))['recordings']
    os.makedirs(folder, exist_ok=True)
    for name, about in recordings.items():
        path = os.path.join(folder, name + os.path.splitext(about['file'])[1])
        if not os.path.exists(path):
            request = urllib.request.Request(about['file'], headers={'User-Agent': 'voices-of-animals/1.0'})
            with urllib.request.urlopen(request, timeout=60) as answer:
                open(path, 'wb').write(answer.read())
            time.sleep(1)  # the archive asks for no more than one request a second
        found = hashlib.sha256(open(path, 'rb').read()).hexdigest()
        print(name, 'as listed' if found == about['sha256'] else 'NOT THE LISTED FILE')


SIZE, STEP = 1024, 256


def noise_of(x, share):
    """
    The steady noise of a place, band by band: what is there in the quietest `share` of the time. For a
    noise, that level lies a known way below its mean.
    """
    _, _, Z = stft(x, WORK, nperseg=SIZE, noverlap=SIZE - STEP)
    return np.percentile(np.abs(Z) ** 2, share * 100, axis=1) / -np.log(1 - share) + 1e-14


def cleaned(x, noise, depth):
    """
    Takes away the steady noise of the place: a band is let through as far as it stands above that
    noise, and never pressed down by more than `depth` dB, so that the call keeps a little of the air it
    was made in. Two passes: the first finds what stands out, the second gives beginnings their edge
    back.
    """
    _, _, Z = stft(x, WORK, nperseg=SIZE, noverlap=SIZE - STEP)
    power = np.abs(Z) ** 2
    least = 10 ** (-depth / 20)
    before = np.zeros(power.shape[0])
    gain = np.empty_like(power)
    for i in range(power.shape[1]):
        over = power[:, i] / noise
        stands = 0.93 * before + 0.07 * np.maximum(over - 1, 0)
        pass_1 = stands / (1 + stands)
        before = pass_1**2 * over
        sure = before
        gain[:, i] = np.maximum(sure / (1 + sure), least)
    _, y = istft(Z * gain, WORK, nperseg=SIZE, noverlap=SIZE - STEP)
    return y[: len(x)]


def banded(x, low, high):
    x = sosfiltfilt(butter(3, low, 'highpass', fs=WORK, output='sos'), x)
    return sosfiltfilt(butter(3, min(high, WORK * 0.46), 'lowpass', fs=WORK, output='sos'), x)


def ear(x, rate):
    """The sound as the ear weighs it (the A curve), for measuring only."""
    f = np.fft.rfftfreq(len(x), 1 / rate)
    f2 = f**2
    a = 12194**2 * f2**2 / ((f2 + 20.6**2) * np.sqrt((f2 + 107.7**2) * (f2 + 737.9**2)) * (f2 + 12194**2))
    return np.fft.irfft(np.fft.rfft(x) * a * 1.2589, len(x))


def running(x, seconds, rate):
    """Loudness over time: the running mean of the power, as an amplitude."""
    n = max(1, int(seconds * rate))
    return np.sqrt(np.convolve(x**2, np.ones(n) / n, mode='same'))


def loudest(x, rate):
    """The loudest fifth of a second, in dB below full scale, as the ear weighs it."""
    pad = np.zeros(int(0.2 * rate))
    return 20 * np.log10(running(ear(np.concatenate([pad, x, pad]), rate), 0.2, rate).max() + 1e-9)


def cut(x, start, end, low, high, depth):
    """One call: cleaned, cut where it begins and ends, with soft edges, at the loudness of all."""
    around = 4.0
    a = max(0, int((start - around) * WORK))
    b = min(len(x), int((end + around) * WORK))
    # Where one call follows on the other there is no quiet time near by: then the whole recording tells.
    noise = np.minimum(noise_of(x[a:b], 0.25), noise_of(x, 0.10))
    y = banded(cleaned(x[a:b], noise, depth), low, high)
    i0, i1 = max(0, int(start * WORK) - a), min(len(y), int(end * WORK) - a)
    level = running(y[i0:i1], 0.012, WORK)
    heard = np.nonzero(level > level.max() * 10 ** (-24 / 20))[0]
    first, last = i0 + heard[0], i0 + heard[-1]
    # A call already under way where the recording or the window opens has to be faded in slowly.
    abrupt = level[: int(0.02 * WORK)].max() > level.max() * 10 ** (-14 / 20)
    p = max(i0, first - int(0.03 * WORK))
    q = min(len(y), last + int(0.12 * WORK))
    y = y[p:q].copy()
    rise, fall = int((0.18 if abrupt else 0.02) * WORK), int(0.10 * WORK)
    y[:rise] *= np.sin(np.linspace(0, np.pi / 2, rise)) ** 2
    y[-fall:] *= np.cos(np.linspace(0, np.pi / 2, fall)) ** 2
    y = resample_poly(y, 3, 4)  # 32,000 to 24,000
    y *= 10 ** ((LOUD - loudest(y, RATE)) / 20)
    top = np.abs(y).max()
    return y * min(1.0, PEAK / top)


def tone(x):
    """The middle tone of a call in kilohertz: half of its power lies below it, half above."""
    power = np.cumsum(np.abs(np.fft.rfft(x)) ** 2)
    return round(float(np.fft.rfftfreq(len(x), 1 / RATE)[np.searchsorted(power, power[-1] / 2)]) / 1000, 1)


def tones(table):
    """Each line of the table with the middle tone of its call, as the packed file has it."""
    whole = {}
    for voice, spans in table.items():
        x = read(os.path.join(PACK, voice + '.mp3'), RATE)
        whole[voice] = [[a, s, tone(x[int(a * RATE) : int((a + s) * RATE)])] for a, s, *_ in spans]
    return whole


def write(table):
    with open(TABLE, 'w') as out:
        out.write('{\n' + ',\n'.join(f'  {json.dumps(v)}: {json.dumps(table[v])}' for v in table) + '\n}\n')


def window(piece):
    name, times = piece.split('@')
    start, end = map(float, times.split('-'))
    return name, start, end


def make(raw, only):
    listed = json.load(open(LIST))
    table = json.load(open(TABLE)) if only and os.path.exists(TABLE) else {}
    files = {os.path.splitext(f)[0]: os.path.join(raw, f) for f in os.listdir(raw)}
    os.makedirs(PACK, exist_ok=True)
    total = 0
    for voice, about in listed['voices'].items():
        path = os.path.join(PACK, voice + '.mp3')
        if not only or voice in only:
            parts, spans, at = [np.zeros(int(LEAD * RATE))], [], LEAD
            for piece in about['pieces']:
                name, start, end = window(piece)
                y = cut(read(files[name], WORK), start, end, *about['band'], about.get('clean', CLEAN))
                spans.append([round(at - BEFORE, 3), round(len(y) / RATE + BEFORE + AFTER, 3)])
                parts += [y, np.zeros(int(GAP * RATE))]
                at += len(y) / RATE + int(GAP * RATE) / RATE
            sound = np.concatenate(parts).astype(np.float32)
            subprocess.run(
                [ffmpeg(), '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-']
                + ['-c:a', 'libmp3lame', '-q:a', '5', '-map_metadata', '-1', '-id3v2_version', '0', path],
                input=sound.tobytes(),
                check=True,
            )
            table[voice] = spans
        size = os.path.getsize(path)
        total += size
        print(f'{voice:13s} {size / 1000:6.1f} kB ', ' '.join(f'{span[1]:.2f}' for span in table[voice]))
    print(f'{len(listed["voices"])} voices, {total / 1000:.0f} kB')
    write(tones({voice: table[voice] for voice in sorted(listed['voices'])}))
    credit(listed)


def credit(listed):
    """What the game says about whose recordings it plays: one line for each animal and maker."""
    lines = []
    for about in listed['voices'].values():
        for name in dict.fromkeys(window(p)[0] for p in about['pieces']):
            r = listed['recordings'][name]
            lines.append(
                {
                    'animal': about['name'],
                    'by': r['by'],
                    'year': int(r['day'][:4]),
                    'land': r['place'],
                    'licence': r['licence'],
                    'page': r['page'].replace('https://www.', ''),
                }
            )
    lines.sort(key=lambda line: line['animal'])
    json.dump(lines, open(CREDITS, 'w'), indent=2, ensure_ascii=False)


def look(out):
    import matplotlib

    matplotlib.use('Agg')
    import matplotlib.pyplot as plt

    table = json.load(open(TABLE))
    columns, rows = 5, -(-len(table) // 5)
    fig, axes = plt.subplots(rows, columns, figsize=(columns * 4.2, rows * 1.9), dpi=80, squeeze=False)
    for ax in axes.flat:
        ax.axis('off')
    for ax, voice in zip(axes.flat, table):
        x = read(os.path.join(PACK, voice + '.mp3'), RATE)
        f, t, Z = stft(x, RATE, nperseg=512, noverlap=384, boundary=None, padded=False)
        L = 20 * np.log10(np.abs(Z) + 1e-7)
        high = json.load(open(LIST))['voices'][voice]['band'][1] * 1.25
        shown = f <= min(high, 12000)
        best = np.percentile(L[shown], 99.8)
        ax.axis('on')
        ax.imshow(
            L[shown],
            origin='lower',
            aspect='auto',
            extent=(0, len(x) / RATE, 0, f[shown][-1] / 1000),
            vmin=best - 55,
            vmax=best,
            cmap='magma',
        )
        for start, seconds, _ in table[voice]:
            ax.axvline(start, color='w', lw=0.6)
            ax.axvline(start + seconds, color='c', lw=0.6)
        ax.tick_params(labelsize=6)
        ax.set_title(voice, fontsize=8)
    fig.tight_layout(pad=0.3)
    fig.savefig(out)


def check():
    """Every call lies where the table says, at the loudness of all, and nothing is cut off."""
    listed, table, wrong = json.load(open(LIST)), json.load(open(TABLE)), 0
    for voice, spans in table.items():
        x = read(os.path.join(PACK, voice + '.mp3'), RATE)
        said = []
        if len(spans) != len(listed['voices'][voice]['pieces']):
            said.append('other calls than the list')
        for start, seconds, khz in spans:
            y = x[int(start * RATE) : int((start + seconds) * RATE)]
            if tone(y) != khz:
                said.append(f'its middle tone is {tone(y)}, not {khz}')
            if abs(loudest(y, RATE) - LOUD) > 1.5 and np.abs(y).max() < PEAK * 0.9:
                said.append(f'{loudest(y, RATE):.1f} dB at {start}')
            edge = max(np.abs(y[: int(0.008 * RATE)]).max(), np.abs(y[-int(0.008 * RATE) :]).max())
            if edge > 0.01:
                said.append(f'cut off at {start}: {edge:.3f}')
            if np.abs(y).max() > 0.98:
                said.append(f'too loud at {start}')
        if said:
            wrong += 1
            print(voice, '; '.join(said))
    print(f'{len(table)} voices, {wrong} with a fault')
    return wrong


if __name__ == '__main__':
    what, rest = sys.argv[1], sys.argv[2:]
    if what == 'fetch':
        fetch(rest[0])
    elif what == 'make':
        make(rest[0], rest[1:])
    elif what == 'tones':
        write(tones(json.load(open(TABLE))))
    elif what == 'look':
        look(rest[0])
    elif what == 'check':
        sys.exit(1 if check() else 0)
