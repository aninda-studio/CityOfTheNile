// SPDX-License-Identifier: GPL-3.0-or-later
//
// The development page for the sound (dev-audio.html): a button for every effect, the scene's dials
// (season, flood, closeness, ma'at), the two volumes, and buttons that put the app away and bring it
// back. It is not part of the shipped app. Its wording is written here, not in the text tables,
// because no player ever sees it.
//
// Nobody can hear a pull request, so the page can also measure. It renders the same sound into memory
// (far faster than it would play), and reports for each scene and each effect how high the peaks are,
// how loud it is, and how its energy is spread between low, middle and high pitches. The script
// scripts/dev/check-audio.mjs calls these functions through `window.__audioDev` and checks the numbers.
import type { AudioScene, SoundId } from '../app/contract';
import { createAudio, createSoundscape } from '../audio';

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

/** Energy in the low, middle and high bands, summed over overlapping windows of one channel. */
function addBands(data: Float32Array, bands: [number, number, number]): void {
  const re = new Float64Array(FFT_SIZE);
  const im = new Float64Array(FFT_SIZE);
  const lowBin = Math.round((LOW_BELOW / RATE) * FFT_SIZE);
  const highBin = Math.round((HIGH_ABOVE / RATE) * FFT_SIZE);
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
  let peak = 0;
  let step = 0;
  let sum = 0;
  let lastLoud = 0;
  for (const data of channels) {
    addBands(data, bands);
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
  scene: AudioScene;
  /** Effects to start, and when. */
  effects: readonly (readonly [SoundId, number])[];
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
  for (let t = TICK; t < take.seconds; t += TICK) {
    void ctx.suspend(t).then(() => {
      scape.scheduleUntil(t + LOOK_AHEAD);
      for (const [sound, at] of take.effects) if (at >= t && at < t + TICK) scape.play(sound, at);
      void ctx.resume();
    });
  }
  for (const [sound, at] of take.effects) if (at < TICK) scape.play(sound, at);
  const began = performance.now();
  const buffer = await ctx.startRendering();
  const renderMs = performance.now() - began;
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
 * The worst moment there could be: the busiest scene, seen from close by, with the four loudest
 * effects that the limit lets start together falling on the same instant, three times over.
 */
function renderCrowd(seed: number): Promise<Measure> {
  const together: readonly SoundId[] = ['place', 'demolish', 'built', 'goal'];
  const effects = [1, 4, 7].flatMap((at) => together.map((sound) => [sound, at] as const));
  effects.push(['won', 8], ['flood', 8], ['lost', 8.01]);
  return render({
    seconds: 12,
    seed,
    layers: 'all',
    window: 0.4,
    scene: SCENES['near-harvest'] as AudioScene,
    effects,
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
  out.textContent += `${line('everything at once', await renderCrowd(1))}\n`;
}

const dev = {
  ready: true,
  engine,
  sounds: SOUNDS,
  scenes: Object.keys(SCENES),
  renderScene,
  renderEffect,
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
