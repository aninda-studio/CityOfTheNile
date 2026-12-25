// SPDX-License-Identifier: GPL-3.0-or-later
//
// The development page for the sound (dev-audio.html): a button for every effect and for the voice of every
// animal, the scene's dials (season, flood, closeness, ma'at), the two volumes, and buttons that put the
// app away and bring it back. It is not part of the shipped app. Its wording is written here, not in the
// text tables, because no player ever sees it.
//
// Nobody can hear a pull request, so the page can also measure. It renders the same sound into memory
// (far faster than it would play), and reports for each scene, each effect and each call of an animal how
// high the peaks are, how loud it is, and how its energy is spread between low, middle and high pitches.
// The script scripts/dev/check-audio.mjs calls these functions through `window.__audioDev` and checks the
// numbers.
import type { AudioScene, SoundId } from '../app/contract';
import { createAudio, createSoundscape } from '../audio';
import table from '../audio/calls.json';
import type { Call } from '../life/types';
import { reachOf, UNSEEN, VOICES } from '../life/voices';

const SOUNDS: readonly SoundId[] = [
  'tap',
  'open',
  'close',
  'place',
  'paint',
  'refuse',
  'demolish',
  'built',
  'upgrade',
  'harvest',
  'flood',
  'card',
  'goal',
  'won',
  'lost',
  'alert',
];

const SEASON_NAMES = ['Flood', 'Growing', 'Harvest', 'Feast days'] as const;

function scene(over: Partial<AudioScene>): AudioScene {
  return { playing: true, paused: false, season: 1, flood: 0.1, closeness: 0.5, maat: 80, ...over };
}

/** The scenes that are measured: the three seasons as they usually are, and the edges. */
const SCENES: Record<string, AudioScene> = {
  flood: scene({ season: 0, flood: 1 }),
  growing: scene({ season: 1, flood: 0.1 }),
  harvest: scene({ season: 2, flood: 0 }),
  'low-maat': scene({ season: 1, flood: 0.1, maat: 10 }),
  'near-harvest': scene({ season: 2, flood: 0, closeness: 1 }),
  'near-flood-peak': scene({ season: 0, flood: 1, closeness: 1 }),
  menu: scene({ playing: false, season: 0, flood: 0.3, closeness: 0, maat: 60 }),
};

type Layers = 'all' | 'music' | 'background' | 'none';

/** For each voice where its calls lie in the file, as src/audio/calls.ts reads it. */
const CALLS = table as unknown as Readonly<Record<string, readonly (readonly [number, number])[]>>;

/** A call as it arrives from an animal somewhere in the middle of the picture, when the map is seen from near. */
function call(voice: string, nth: number, over: Partial<Call> = {}): Call {
  return { voice, nth, pitch: 1, heard: 60, far: 40, aside: 0, who: 1, ...over };
}

/** What is measured of one stretch of rendered sound. Powers are mean squares; 1 is full scale. */
interface Measure {
  /** The largest sample, 0 to 1. */
  peak: number;
  /** The power of the whole, and of its loudest and its quietest window. */
  power: number;
  loudest: number;
  quietest: number;
  /** Energy under 250 Hz, from 250 Hz to 4 kHz, and above 4 kHz. */
  bands: [number, number, number];
  /** The same energy by octaves: under 250 Hz, up to 500, 1,000, 2,000, 4,000 and 8,000 Hz, and above. */
  octaves: number[];
  /** The largest jump from one sample to the next: a click shows as a large one. */
  step: number;
  /** Seconds from the start until the sound has fallen below a three-hundredth of full scale for good. */
  length: number;
  /** Sound sources started, and the most sounding together. */
  sources: number;
  together: number;
  /** Milliseconds it took to render, and the seconds of sound rendered. */
  renderMs: number;
  seconds: number;
}

const RATE = 44100;
const FFT_SIZE = 4096;
const LOW_BELOW = 250;
const HIGH_ABOVE = 4000;
const OCTAVES = [250, 500, 1000, 2000, 4000, 8000];
/** Sound below this is counted as over when the length of an effect is measured. */
const OVER_BELOW = 0.003;
/** As in the engine: what comes next is handed over every quarter of a second, a little over a second ahead. */
const TICK = 0.25;
const LOOK_AHEAD = 1.2;
/** Effects are started this long into the render, to show that they start from silence. */
const EFFECT_AT = 0.05;

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`The page has no element with the id ${id}.`);
  return el as T;
}

// ---------------------------------------------------------------- measuring

/** The spectrum of `re` (with `im` zero on entry), in place: the usual fast Fourier transform. */
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j] as number, re[i] as number];
      [im[i], im[j]] = [im[j] as number, im[i] as number];
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    const angle = (-2 * Math.PI) / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < size / 2; k++) {
        const cos = Math.cos(angle * k);
        const sin = Math.sin(angle * k);
        const a = start + k;
        const b = a + size / 2;
        const bre = (re[b] as number) * cos - (im[b] as number) * sin;
        const bim = (re[b] as number) * sin + (im[b] as number) * cos;
        re[b] = (re[a] as number) - bre;
        im[b] = (im[a] as number) - bim;
        re[a] = (re[a] as number) + bre;
        im[a] = (im[a] as number) + bim;
      }
    }
  }
}

/** Energy in the low, middle and high bands and by octaves, summed over overlapping windows of one channel. */
function addBands(data: Float32Array, bands: [number, number, number], octaves: number[]): void {
  const re = new Float64Array(FFT_SIZE);
  const im = new Float64Array(FFT_SIZE);
  const lowBin = Math.round((LOW_BELOW / RATE) * FFT_SIZE);
  const highBin = Math.round((HIGH_ABOVE / RATE) * FFT_SIZE);
  const octaveOf = Array.from({ length: FFT_SIZE / 2 }, (_, bin) => {
    const over = OCTAVES.findIndex((top) => (bin / FFT_SIZE) * RATE < top);
    return over < 0 ? OCTAVES.length : over;
  });
  for (let start = 0; start + FFT_SIZE <= data.length; start += FFT_SIZE / 2) {
    for (let i = 0; i < FFT_SIZE; i++) {
      const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / FFT_SIZE);
      re[i] = (data[start + i] as number) * window;
      im[i] = 0;
    }
    fft(re, im);
    for (let bin = 1; bin < FFT_SIZE / 2; bin++) {
      const energy = (re[bin] as number) ** 2 + (im[bin] as number) ** 2;
      bands[bin < lowBin ? 0 : bin < highBin ? 1 : 2] += energy;
      const octave = octaveOf[bin] as number;
      octaves[octave] = (octaves[octave] ?? 0) + energy;
    }
  }
}

/** The power of every window of `seconds`, a quarter of a window apart, over both channels. */
function windowPowers(channels: Float32Array[], seconds: number): number[] {
  const size = Math.floor(seconds * RATE);
  const hop = Math.max(1, Math.floor(size / 4));
  const length = (channels[0] as Float32Array).length;
  const powers: number[] = [];
  for (let start = 0; start + size <= length; start += hop) {
    let sum = 0;
    for (const data of channels) for (let i = start; i < start + size; i++) sum += (data[i] as number) ** 2;
    powers.push(sum / (size * channels.length));
  }
  return powers;
}

function measure(buffer: AudioBuffer, window: number): Omit<Measure, 'sources' | 'together' | 'renderMs'> {
  const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const bands: [number, number, number] = [0, 0, 0];
  const octaves = [0, ...OCTAVES.map(() => 0)];
  let peak = 0;
  let step = 0;
  let sum = 0;
  let lastLoud = 0;
  for (const data of channels) {
    addBands(data, bands, octaves);
    let before = 0;
    for (let i = 0; i < data.length; i++) {
      const value = data[i] as number;
      const size = Math.abs(value);
      if (size > peak) peak = size;
      if (size > OVER_BELOW && i > lastLoud) lastLoud = i;
      if (Math.abs(value - before) > step) step = Math.abs(value - before);
      sum += value * value;
      before = value;
    }
  }
  const powers = windowPowers(channels, window);
  return {
    peak,
    step,
    bands,
    octaves,
    power: sum / (buffer.length * 2),
    loudest: Math.max(...powers),
    quietest: Math.min(...powers),
    length: lastLoud / RATE,
    seconds: buffer.length / RATE,
  };
}

// ---------------------------------------------------------------- rendering into memory

interface Take {
  seconds: number;
  seed: number;
  layers: Layers;
  /** The loudest and quietest stretches are looked for in windows of this many seconds. */
  window: number;
  /** Is given the finished sound, for whatever else there is to measure. */
  look?: (sound: AudioBuffer) => void;
  scene: AudioScene;
  /** Effects to start, and when. */
  effects: readonly (readonly [SoundId, number])[];
  /** Animals to be heard, and when; to the quarter of a second, since that is how often the render stops. */
  calls?: readonly (readonly [Call, number])[];
}

/**
 * Renders a take with the game's own sound code, at full volume, and measures the result. The render
 * stops every quarter of a second of sound to be given what comes next, just as the engine's timer
 * does in play, so that no more nodes exist at any moment than would in the game.
 */
async function render(take: Take): Promise<Measure> {
  const ctx = new OfflineAudioContext(2, Math.floor(take.seconds * RATE), RATE);
  const scape = createSoundscape(ctx, {
    seed: take.seed,
    music: take.layers === 'all' || take.layers === 'music',
    background: take.layers === 'all' || take.layers === 'background',
  });
  scape.setVolumes(1, 1, true);
  scape.setScene(take.scene, true);
  scape.scheduleUntil(LOOK_AHEAD);
  /** While the render stands still its clock does too, so a recording that has to be fetched is not late. */
  const hear = async (t: number): Promise<void> => {
    for (const [heard, at] of take.calls ?? []) if (at >= t && at < t + TICK) scape.call(heard);
    await scape.settled();
  };
  for (let t = TICK; t < take.seconds; t += TICK) {
    void ctx.suspend(t).then(async () => {
      scape.scheduleUntil(t + LOOK_AHEAD);
      for (const [sound, at] of take.effects) if (at >= t && at < t + TICK) scape.play(sound, at);
      await hear(t);
      void ctx.resume();
    });
  }
  for (const [sound, at] of take.effects) if (at < TICK) scape.play(sound, at);
  await hear(0);
  const began = performance.now();
  const buffer = await ctx.startRendering();
  const renderMs = performance.now() - began;
  take.look?.(buffer);
  return {
    ...measure(buffer, take.window),
    sources: scape.ledger.started,
    together: scape.ledger.mostTogether,
    renderMs,
  };
}

function renderScene(name: string, layers: Layers, seed: number, seconds = 20): Promise<Measure> {
  const chosen = SCENES[name];
  if (!chosen) throw new Error(`There is no scene called ${name}.`);
  return render({ seconds, seed, layers, window: 0.4, scene: chosen, effects: [] });
}

/** One effect alone, with neither music nor background. */
async function renderEffect(sound: SoundId, seed: number): Promise<Measure> {
  const effects = [[sound, EFFECT_AT]] as const;
  const measured = await render({ seconds: 5, seed, layers: 'none', window: 0.1, scene: scene({}), effects });
  return { ...measured, length: Math.max(0, measured.length - EFFECT_AT) };
}

/**
 * The farthest place from which this voice is still heard: at the edge of hearing, or in the farthest corner of the
 * widest picture. Where several kinds share a recording, that of the one that is heard from farthest.
 */
function fromFar(voice: string): Partial<Call> {
  const CORNER = 340;
  const those = [...Object.values(VOICES), ...Object.values(UNSEEN)].filter((v) => v.of === voice);
  const widest = those.reduce((a, b) => (reachOf(b) > reachOf(a) ? b : a));
  const far = Math.min(CORNER, reachOf(widest));
  return { far, heard: widest.loud - 20 * Math.log10(far) };
}

interface CallMeasure extends Measure {
  /** Seconds that the piece in the file is long. */
  piece: number;
  /** Seconds from the start of the piece until the voice is there (30 dB below its loudest). */
  enters: number;
  /** The power of the first and of the last hundredth of a second of the piece: a cut through a sound shows here. */
  begins: number;
  ends: number;
}

/**
 * One call of one animal alone, from near by or from as far as it can be heard. The browser unpacks the file itself,
 * so this also shows that it finds the place.
 */
async function renderCall(voice: string, nth: number, from: 'near' | 'far' = 'near'): Promise<CallMeasure> {
  const piece = CALLS[voice]?.[nth]?.[1];
  if (!piece) throw new Error(`There is no call ${nth} of ${voice}.`);
  /** As in src/audio/calls.ts: a call asked for now starts this many seconds on. */
  const starts = 0.005;
  const own = { enters: 0, begins: 0, ends: 0 };
  const measured = await render({
    seconds: piece + 1.5,
    seed: 1,
    layers: 'none',
    window: 0.1,
    scene: scene({}),
    effects: [],
    calls: [[call(voice, nth, from === 'far' ? fromFar(voice) : {}), 0]],
    look(sound) {
      const channels = [sound.getChannelData(0), sound.getChannelData(1)];
      const power = (start: number, seconds: number): number => {
        const first = Math.max(0, Math.round(start * RATE));
        const last = Math.min(sound.length, first + Math.round(seconds * RATE));
        let sum = 0;
        for (const data of channels) for (let i = first; i < last; i++) sum += (data[i] as number) ** 2;
        return sum / ((last - first) * channels.length);
      };
      const loudest = Math.max(...windowPowers(channels, 0.1));
      while (own.enters < piece && power(starts + own.enters, 0.01) < loudest / 1000) own.enters += 0.01;
      own.begins = power(starts, 0.01);
      own.ends = power(starts + piece - 0.01, 0.01);
    },
  });
  return { ...measured, ...own, piece };
}

/**
 * A lively stretch of a scene: every second and a half another animal, near and far, on both sides. More than ever
 * come together in the living town (src/life/voices.ts), where there are at most a dozen in a minute.
 */
function renderValley(name: string, layers: Layers, seed: number): Promise<Measure> {
  const names = Object.keys(CALLS);
  const calls = Array.from({ length: 12 }, (_, i) => {
    const voice = names[(seed * 7 + i * 11) % names.length] as string;
    const heard = 40 + ((i * 17) % 32);
    const over = { heard, far: 220 - heard * 2.6, aside: ((i * 5) % 9) / 4 - 1 };
    return [call(voice, i % (CALLS[voice] as readonly unknown[]).length, over), 0.5 + i * 1.5] as const;
  });
  const chosen = SCENES[name];
  if (!chosen) throw new Error(`There is no scene called ${name}.`);
  return render({ seconds: 20, seed, layers, window: 0.4, scene: chosen, effects: [], calls });
}

/**
 * The worst moment there could be: the busiest scene, seen from close by, with the four loudest
 * effects that the limit lets start together falling on the same instant, three times over, and as many
 * animals crying out at once close to the ear.
 */
function renderCrowd(seed: number): Promise<Measure> {
  const together: readonly SoundId[] = ['place', 'demolish', 'built', 'goal'];
  const effects = [1, 4, 7].flatMap((at) => together.map((sound) => [sound, at] as const));
  effects.push(['won', 8], ['flood', 8], ['lost', 8.01]);
  const near = { heard: 80, far: 12 };
  const calls = [1, 4, 7, 8].flatMap((at) =>
    ['donkey', 'cow', 'dog', 'hippo', 'goose', 'crane'].map((voice) => [call(voice, 0, near), at] as const),
  );
  return render({
    seconds: 12,
    seed,
    layers: 'all',
    window: 0.4,
    scene: SCENES['near-harvest'] as AudioScene,
    effects,
    calls,
  });
}

/**
 * A change in the middle: the background alone, low water in the growing season, then at four seconds
 * the flood at its peak, and at ten seconds the sound volume turned from full to a third. Returns
 * the power of each second and the largest jump between samples, to show that changes are eased.
 */
async function renderChange(seed: number): Promise<{ perSecond: number[]; step: number }> {
  const seconds = 14;
  const ctx = new OfflineAudioContext(2, seconds * RATE, RATE);
  const scape = createSoundscape(ctx, { seed, music: false });
  scape.setVolumes(1, 1, true);
  scape.setScene(SCENES.growing as AudioScene, true);
  void ctx.suspend(4).then(() => {
    scape.setScene(SCENES.flood as AudioScene);
    void ctx.resume();
  });
  void ctx.suspend(10).then(() => {
    scape.setVolumes(1, 0.33);
    void ctx.resume();
  });
  const buffer = await ctx.startRendering();
  const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const perSecond = windowPowers(channels, 1).filter((_, i) => i % 4 === 0);
  return { perSecond, step: measure(buffer, 1).step };
}

// ---------------------------------------------------------------- the page

const engine = createAudio();
const current: AudioScene = scene({});
const volumes = { music: 0.6, sound: 0.8 };

function say(text: string): void {
  byId('status').textContent = text;
}

function button(parent: HTMLElement, label: string, onPress: () => void): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  el.addEventListener('click', onPress);
  parent.append(el);
  return el;
}

/** A slider with its name and its value shown. */
function slider(
  parent: HTMLElement,
  name: string,
  max: number,
  value: number,
  onChange: (v: number) => void,
) {
  const label = document.createElement('label');
  const input = document.createElement('input');
  const shown = document.createElement('span');
  input.type = 'range';
  input.min = '0';
  input.max = String(max);
  input.step = String(max / 100);
  input.value = String(value);
  shown.textContent = String(value);
  input.addEventListener('input', () => {
    shown.textContent = input.value;
    onChange(Number(input.value));
  });
  label.append(name, input, shown);
  parent.append(label);
}

function tick(parent: HTMLElement, name: string, value: boolean, onChange: (v: boolean) => void): void {
  const label = document.createElement('label');
  const input = document.createElement('input');
  label.className = 'tick';
  input.type = 'checkbox';
  input.checked = value;
  input.addEventListener('change', () => onChange(input.checked));
  label.append(input, ` ${name}`);
  parent.append(label);
}

function sendScene(): void {
  engine.setScene({ ...current });
}

function buildControls(): void {
  byId('unlock').addEventListener('click', () => {
    engine.unlock();
    say('Sound is on. The music begins after a moment and leaves long rests.');
  });
  byId('suspend').addEventListener('click', () => {
    engine.suspend();
    say('The app is put away: silence.');
  });
  byId('resume').addEventListener('click', () => {
    engine.resume();
    say('Back again.');
  });
  for (const sound of SOUNDS) button(byId('effects'), sound, () => engine.play(sound));
  for (const [voice, pieces] of Object.entries(CALLS)) {
    let nth = -1;
    button(byId('voices'), voice, () => {
      nth = (nth + 1) % pieces.length;
      engine.call(call(voice, nth));
    });
  }

  const seasons = SEASON_NAMES.map((name, i) =>
    button(byId('seasons'), name, () => {
      current.season = i as AudioScene['season'];
      for (const [j, el] of seasons.entries()) el.setAttribute('aria-pressed', String(i === j));
      sendScene();
    }),
  );
  seasons[current.season]?.setAttribute('aria-pressed', 'true');

  const dials = byId('dials');
  const set = (key: 'flood' | 'closeness' | 'maat') => (v: number) => {
    current[key] = v;
    sendScene();
  };
  slider(dials, 'Flood', 1, current.flood, set('flood'));
  slider(dials, 'Closeness', 1, current.closeness, set('closeness'));
  slider(dials, 'Ma’at', 100, current.maat, set('maat'));
  const flag = (key: 'playing' | 'paused') => (v: boolean) => {
    current[key] = v;
    sendScene();
  };
  tick(byId('ticks'), 'On the play screen', current.playing, flag('playing'));
  tick(byId('ticks'), 'Paused', current.paused, flag('paused'));

  const sendVolumes = () => engine.setVolumes(volumes.music, volumes.sound);
  slider(byId('volumes'), 'Music', 1, volumes.music, (v) => {
    volumes.music = v;
    sendVolumes();
  });
  slider(byId('volumes'), 'Sounds', 1, volumes.sound, (v) => {
    volumes.sound = v;
    sendVolumes();
  });
  sendVolumes();
  sendScene();
}

function decibels(power: number): string {
  return power > 0 ? (10 * Math.log10(power)).toFixed(1).padStart(6) : '  -inf';
}

function line(name: string, m: Measure): string {
  const total = m.bands[0] + m.bands[1] + m.bands[2] || 1;
  const shares = m.bands.map((b) => `${Math.round((b / total) * 100)}`.padStart(3)).join(' ');
  return `${name.padEnd(28)} peak ${m.peak.toFixed(3)}  loud ${decibels(m.power)} dB  low/mid/high ${shares} %`;
}

/** The button on the page: a short form of what the script prints. */
async function measureAll(): Promise<void> {
  const out = byId('report');
  out.textContent = 'Measuring…\n';
  for (const name of Object.keys(SCENES)) {
    for (const layers of ['all', 'music', 'background'] as const)
      out.textContent += `${line(`${name} (${layers})`, await renderScene(name, layers, 1))}\n`;
  }
  for (const sound of SOUNDS) out.textContent += `${line(sound, await renderEffect(sound, 1))}\n`;
  for (const [voice, pieces] of Object.entries(CALLS)) {
    for (const nth of pieces.keys())
      out.textContent += `${line(`${voice} ${nth + 1}`, await renderCall(voice, nth))}\n`;
  }
  out.textContent += `${line('everything at once', await renderCrowd(1))}\n`;
}

const dev = {
  ready: true,
  engine,
  sounds: SOUNDS,
  scenes: Object.keys(SCENES),
  voices: Object.entries(CALLS).map(([voice, pieces]) => [voice, pieces.length] as const),
  renderScene,
  renderEffect,
  renderCall,
  renderValley,
  renderCrowd,
  renderChange,
};

declare global {
  interface Window {
    __audioDev?: typeof dev;
  }
}

buildControls();
byId('measure').addEventListener('click', () => void measureAll());
window.__audioDev = dev;
