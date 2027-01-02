// SPDX-License-Identifier: GPL-3.0-or-later
//
// Hears the game's sound by measuring it, since a script has no ears. It opens the sound test page
// (dev-audio.html) in a headless browser, has the page render 20 seconds of each scene, every effect
// and every call of every animal into memory with the game's own sound code, and prints for each:
//
//   peak       the largest sample; 1.0 is the most a device can play, and above it sound crackles
//   loud       loudness in decibels below full scale (dB): the whole, and the loudest short stretch
//   quiet      the quietest two seconds of a scene (a scene must never fall silent)
//   low/mid/high   the share of the energy under 250 Hz, from 250 Hz to 4 kHz, and above 4 kHz
//   step       the largest jump between two neighbouring samples: a click would show here
//   length     for an effect, how long it lasts
//   enters     for a call, how long after its beginning the voice is there
//   begins/ends    for a call, how far its first and last hundredth of a second lie under its loudest
//                  tenth: a recording cut through the middle of a sound would show here
//
// It then checks the numbers against the limits below, and checks on the live engine that nothing
// is started before the first touch and that putting the app away stops the audio clock.
//
//   node scripts/dev/check-audio.mjs            everything
//   node scripts/dev/check-audio.mjs --seeds 5  more renderings of each scene (the music differs by seed)
//
// It starts the Vite development server itself (port 5193) and stops it again. The numbers are also
// written to test-results/audio/report.json. Nothing here is part of the shipped app.
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'test-results/audio');
const PORT = 5193;
const PAGE = `http://localhost:${PORT}/dev-audio.html`;

/** The limits. Levels are in dB below full scale; shares are of the energy. */
const LIMITS = {
  /** No sample may reach this, even with everything sounding at once. */
  peak: 0.9,
  /** In an ordinary scene or a single effect the guard must not even be touched. */
  peakOrdinary: 0.5,
  /** The quietest two seconds of a scene, and each layer of it as a whole, must be above these. */
  sceneQuietest: -60,
  musicFloor: -45,
  backgroundFloor: -55,
  /** The background must sit at least this far under the music. */
  backgroundUnderMusic: 6,
  /** The loudest tenth of a second of every effect must be above this... */
  effectFloor: -36,
  /** ...and at least this far above the loudness of the loudest scene's music. */
  effectOverMusic: 6,
  /** Share of the energy that must lie under 4 kHz. */
  under4kScene: 0.9,
  under4kEffect: 0.75,
  /** Share of an effect's energy that must lie above 250 Hz: a phone's small speaker plays little below. */
  over250Effect: 0.3,
  /** The largest jump between neighbouring samples. */
  step: 0.2,
  /** Seconds an effect may last: the two ends of a mission, the flood, the others. */
  lengthLong: 4,
  lengthFlood: 1.8,
  lengthShort: 1.3,
  /**
   * A call that arrives with 60 dB: its loudest tenth of a second lies between these, whoever calls. (All recordings
   * are equally loud to the ear, which hears deep tones less well; so by the plain power measured here a cow is
   * some 9 dB above a kite.)
   */
  callFloor: -30,
  callCeiling: -18,
  /** Its first and last hundredth of a second lie at least this far under its loudest tenth. */
  callEdges: 12,
  /** The voice is there this many seconds after the call began. */
  callEnters: 0.25,
  /**
   * From as far as it can be heard a call is still as loud as the background of every season in that octave where it
   * stands out most. The ear needs less: it picks a tone out of a noise that is some 9 dB louder in its octave.
   */
  callOverBackground: 0,
  /** High voices make large steps by themselves; in the others one shows a click. */
  callHigh: 0.5,
  /** A lively stretch with many animals is louder than the same without them by no more than this. */
  valleyLouder: 6,
};

const SEASON_SCENES = ['flood', 'growing', 'harvest'];
const LONG_EFFECTS = ['won', 'lost'];

function startServer(extra = []) {
  const child = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', ...extra], {
    cwd: ROOT,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (d) => {
    log += d;
  });
  child.stderr.on('data', (d) => {
    log += d;
  });
  return { child, log: () => log };
}

function stopServer(server) {
  if (server.child.exitCode !== null || !server.child.pid) return;
  try {
    process.kill(-server.child.pid, 'SIGTERM');
  } catch {
    server.child.kill('SIGTERM');
  }
}

/** Resolves to true once the page is being served, or to false if the server stopped instead. */
async function waitForServer(server) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (server.child.exitCode !== null) return false;
    try {
      const res = await fetch(PAGE);
      if (res.ok) return true;
    } catch {
      // Not listening yet.
    }
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error(`The server did not answer within a minute:\n${server.log()}`);
}

/**
 * Starts the server and waits for it. Vite refuses to start while another development server runs for
 * the same checkout; it is then started again with the flag Vite itself names for that case. This
 * script only reads from the server, so the two do not clash.
 */
async function serve() {
  let server = startServer();
  if (await waitForServer(server)) return server;
  if (!server.log().includes('--bypass-lock')) throw new Error(`The server stopped early:\n${server.log()}`);
  console.log('Another Vite server is running for this checkout; starting beside it.');
  server = startServer(['--bypass-lock']);
  if (await waitForServer(server)) return server;
  throw new Error(`The server stopped early:\n${server.log()}`);
}

/**
 * Vite's browser client reloads the page whenever a source file is saved. Other people are saving
 * files while this runs, and a reload in the middle of a measurement loses it, so the page is given
 * a client that does nothing.
 */
const QUIET_CLIENT = `
const hot = { accept() {}, dispose() {}, prune() {}, on() {}, off() {}, invalidate() {}, send() {}, data: {} };
export const createHotContext = () => hot;
export const updateStyle = () => {};
export const removeStyle = () => {};
export const injectQuery = (url) => url;
export class ErrorOverlay {}
`;

/** Keeps every audio context the page makes where this script can find it. */
function watchContexts() {
  window.__contexts = [];
  const Real = window.AudioContext;
  window.AudioContext = class extends Real {
    constructor(...args) {
      super(...args);
      window.__contexts.push(this);
    }
  };
}

const dB = (power) => (power > 0 ? 10 * Math.log10(power) : Number.NEGATIVE_INFINITY);
const fixed = (value, digits = 1, width = 6) => value.toFixed(digits).padStart(width);

/** Several renderings of the same thing as one: the worst peak and step, the powers and bands averaged. */
function combine(measures) {
  const mean = (pick) => measures.reduce((sum, m) => sum + pick(m), 0) / measures.length;
  const bands = [0, 1, 2].map((i) => mean((m) => m.bands[i]));
  const total = bands[0] + bands[1] + bands[2] || 1;
  return {
    peak: Math.max(...measures.map((m) => m.peak)),
    step: Math.max(...measures.map((m) => m.step)),
    loud: dB(mean((m) => m.power)),
    loudest: dB(Math.max(...measures.map((m) => m.loudest))),
    quietest: dB(Math.min(...measures.map((m) => m.quietest))),
    low: bands[0] / total,
    mid: bands[1] / total,
    high: bands[2] / total,
    octaves: measures[0].octaves.map((_, i) => mean((m) => m.octaves[i]) / total),
    length: Math.max(...measures.map((m) => m.length)),
    sources: Math.max(...measures.map((m) => m.sources)),
    together: Math.max(...measures.map((m) => m.together)),
    // How many times faster than it plays the sound was made: a rough sign of how little it costs.
    speed: mean((m) => (m.seconds * 1000) / m.renderMs),
  };
}

function row(name, r, withLength) {
  const share = (v) => `${Math.round(v * 100)}`.padStart(3);
  const tail = withLength
    ? `length ${fixed(r.length, 2, 5)} s`
    : `quiet ${fixed(r.quietest)}  sources ${String(r.sources).padStart(3)} (${String(r.together).padStart(2)} at once)  x${Math.round(r.speed)}`;
  return (
    `${name.padEnd(30)} peak ${fixed(r.peak, 3, 5)}  loud ${fixed(r.loud)}  loudest ${fixed(r.loudest)}  ` +
    `low/mid/high ${share(r.low)} ${share(r.mid)} ${share(r.high)} %  step ${fixed(r.step, 3, 5)}  ${tail}`
  );
}

/** Checks the live engine: silent until the first touch, a running clock after it, stopped when put away. */
async function checkLive(page, problems) {
  const state = () => page.evaluate(() => window.__contexts.map((c) => c.state));
  await page.evaluate(() => {
    const { engine } = window.__audioDev;
    engine.play('tap');
    engine.fx({ k: 'won' });
    engine.resume();
    engine.setVolumes(1, 1);
  });
  if ((await state()).length !== 0) problems.push('An audio context was made before the first touch.');
  await page.click('#unlock');
  await page.waitForTimeout(600);
  const afterTouch = await state();
  if (afterTouch.length !== 1)
    problems.push(`After the touch there are ${afterTouch.length} audio contexts, not 1.`);
  if (afterTouch[0] !== 'running')
    problems.push(`After the touch the audio is ${afterTouch[0]}, not running.`);
  await page.click('#unlock');
  await page.click('#effects button');
  if ((await state()).length !== 1) problems.push('A second touch made a second audio context.');
  await page.click('#suspend');
  await page.waitForTimeout(400);
  const away = await state();
  if (away[0] !== 'suspended') problems.push(`With the app put away the audio is ${away[0]}, not suspended.`);
  const frozen = await page.evaluate(async () => {
    const before = window.__contexts[0].currentTime;
    await new Promise((done) => setTimeout(done, 300));
    return window.__contexts[0].currentTime - before;
  });
  if (frozen !== 0) problems.push('The audio clock went on running with the app put away.');
  await page.click('#resume');
  await page.waitForTimeout(400);
  const back = await state();
  if (back[0] !== 'running') problems.push(`Back again, the audio is ${back[0]}, not running.`);
  console.log(`Live engine: no audio before the first touch; then ${afterTouch[0]}, ${away[0]}, ${back[0]}.`);
}

async function measureScenes(page, seeds) {
  const scenes = await page.evaluate(() => window.__audioDev.scenes);
  const results = {};
  for (const scene of scenes) {
    for (const layers of ['all', 'music', 'background']) {
      const measures = [];
      for (const seed of seeds)
        measures.push(
          await page.evaluate(([s, l, n]) => window.__audioDev.renderScene(s, l, n), [scene, layers, seed]),
        );
      results[`${scene} (${layers})`] = combine(measures);
    }
  }
  return { scenes, results };
}

async function measureEffects(page) {
  const sounds = await page.evaluate(() => window.__audioDev.sounds);
  const results = {};
  for (const sound of sounds)
    results[sound] = combine([await page.evaluate((s) => window.__audioDev.renderEffect(s, 1), sound)]);
  return results;
}

/** Every call of every voice as it arrives with 60 dB, and the first of each from as far as it can be heard. */
async function measureCalls(page) {
  const voices = await page.evaluate(() => window.__audioDev.voices);
  const near = {};
  const far = {};
  const take = async (voice, nth, from) => {
    const m = await page.evaluate(([v, n, f]) => window.__audioDev.renderCall(v, n, f), [voice, nth, from]);
    const under = (power) => dB(m.loudest) - dB(power);
    return {
      ...combine([m]),
      piece: m.piece,
      enters: m.enters,
      begins: under(m.begins),
      ends: under(m.ends),
    };
  };
  for (const [voice, calls] of voices) {
    for (let nth = 0; nth < calls; nth++) near[`${voice} ${nth + 1}`] = await take(voice, nth, 'near');
    far[voice] = await take(voice, 0, 'far');
  }
  return { near, far };
}

/** The same scene and music, without any animal and with one every second and a half. */
async function measureValley(page, seeds) {
  const results = {};
  for (const scene of ['growing', 'near-harvest']) {
    const quiet = [];
    const lively = [];
    for (const seed of seeds) {
      quiet.push(await page.evaluate(([s, n]) => window.__audioDev.renderScene(s, 'all', n), [scene, seed]));
      lively.push(
        await page.evaluate(([s, n]) => window.__audioDev.renderValley(s, 'all', n), [scene, seed]),
      );
    }
    results[`${scene}, nobody calls`] = combine(quiet);
    results[`${scene}, 12 calls`] = combine(lively);
  }
  return results;
}

function callRow(name, r) {
  const share = (v) => `${Math.round(v * 100)}`.padStart(3);
  return (
    `${name.padEnd(20)} peak ${fixed(r.peak, 3, 5)}  loudest ${fixed(r.loudest)}  ` +
    `low/mid/high ${share(r.low)} ${share(r.mid)} ${share(r.high)} %  step ${fixed(r.step, 3, 5)}  ` +
    `piece ${fixed(r.piece, 2, 4)} s  enters ${fixed(r.enters, 2, 4)} s  begins ${fixed(r.begins, 0, 4)}  ends ${fixed(r.ends, 0, 4)}`
  );
}

/** How far a call's loudest moment stands above a background, in that octave above 250 Hz in which it does so most. */
function standsOut(call, background) {
  const over = call.octaves.map((share, i) => dB(share) - dB(background.octaves[i]));
  return call.loudest - background.loud + Math.max(...over.slice(1));
}

function checkCalls({ near, far }, backgrounds, problems) {
  for (const [name, r] of Object.entries(near)) {
    if (r.peak >= LIMITS.peakOrdinary) problems.push(`${name}: the peak is ${r.peak.toFixed(3)}.`);
    if (r.loudest < LIMITS.callFloor || r.loudest > LIMITS.callCeiling)
      problems.push(`${name}: its loudest tenth of a second is at ${r.loudest.toFixed(1)} dB.`);
    if (r.begins < LIMITS.callEdges) problems.push(`${name}: it begins in the middle of a sound.`);
    if (r.ends < LIMITS.callEdges) problems.push(`${name}: it is cut off at its end.`);
    if (r.enters > LIMITS.callEnters) problems.push(`${name}: silence for ${r.enters.toFixed(2)} s first.`);
    if (r.mid + r.high < LIMITS.over250Effect)
      problems.push(`${name}: ${Math.round(r.low * 100)} % of the energy is under 250 Hz, lost on a phone.`);
    if (r.step > LIMITS.step && r.high < LIMITS.callHigh)
      problems.push(`${name}: a jump of ${r.step.toFixed(3)} between samples (a click?).`);
  }
  for (const [voice, r] of Object.entries(far)) {
    const over = Math.min(...backgrounds.map((background) => standsOut(r, background)));
    if (over < LIMITS.callOverBackground)
      problems.push(`${voice}: from afar it is lost in the background (${over.toFixed(1)} dB).`);
  }
}

function checkValley(valley, problems) {
  for (const [name, r] of Object.entries(valley))
    if (r.peak >= LIMITS.peakOrdinary) problems.push(`${name}: the peak is ${r.peak.toFixed(3)}.`);
  for (const scene of ['growing', 'near-harvest']) {
    const more = valley[`${scene}, 12 calls`].loud - valley[`${scene}, nobody calls`].loud;
    if (more > LIMITS.valleyLouder)
      problems.push(`${scene}: the animals make it ${more.toFixed(1)} dB louder.`);
  }
}

function checkScenes({ scenes, results }, problems) {
  for (const scene of scenes) {
    const all = results[`${scene} (all)`];
    const music = results[`${scene} (music)`];
    const background = results[`${scene} (background)`];
    if (all.peak >= LIMITS.peakOrdinary) problems.push(`${scene}: the peak is ${all.peak.toFixed(3)}.`);
    if (all.quietest < LIMITS.sceneQuietest)
      problems.push(`${scene}: it falls silent (${all.quietest.toFixed(1)} dB).`);
    if (music.loud < LIMITS.musicFloor)
      problems.push(`${scene}: the music is too quiet (${music.loud.toFixed(1)} dB).`);
    if (background.loud < LIMITS.backgroundFloor)
      problems.push(`${scene}: the background is too quiet (${background.loud.toFixed(1)} dB).`);
    if (music.loud - background.loud < LIMITS.backgroundUnderMusic)
      problems.push(
        `${scene}: the background is only ${(music.loud - background.loud).toFixed(1)} dB under the music.`,
      );
    for (const r of [all, music, background]) {
      if (r.low + r.mid < LIMITS.under4kScene)
        problems.push(`${scene}: ${Math.round(r.high * 100)} % of the energy is above 4 kHz.`);
      if (r.step > LIMITS.step)
        problems.push(`${scene}: a jump of ${r.step.toFixed(3)} between samples (a click?).`);
    }
  }
}

function checkEffects(effects, musicLoud, problems) {
  for (const [sound, r] of Object.entries(effects)) {
    const longest = LONG_EFFECTS.includes(sound)
      ? LIMITS.lengthLong
      : sound === 'flood'
        ? LIMITS.lengthFlood
        : LIMITS.lengthShort;
    if (r.peak >= LIMITS.peakOrdinary) problems.push(`${sound}: the peak is ${r.peak.toFixed(3)}.`);
    if (r.loudest < LIMITS.effectFloor) problems.push(`${sound}: too quiet (${r.loudest.toFixed(1)} dB).`);
    if (r.loudest - musicLoud < LIMITS.effectOverMusic)
      problems.push(`${sound}: only ${(r.loudest - musicLoud).toFixed(1)} dB above the music.`);
    if (r.low + r.mid < LIMITS.under4kEffect)
      problems.push(`${sound}: ${Math.round(r.high * 100)} % of the energy is above 4 kHz.`);
    if (r.mid + r.high < LIMITS.over250Effect)
      problems.push(`${sound}: ${Math.round(r.low * 100)} % of the energy is under 250 Hz, lost on a phone.`);
    if (r.step > LIMITS.step)
      problems.push(`${sound}: a jump of ${r.step.toFixed(3)} between samples (a click?).`);
    if (r.length > longest) problems.push(`${sound}: it lasts ${r.length.toFixed(2)} s.`);
    if (r.length < 0.02) problems.push(`${sound}: it is silent.`);
  }
}

/**
 * A change of scene must be heard over seconds and a change of volume within a fraction of one,
 * neither as a jump. The background is rendered alone: low water, then at 4 s the flood's peak, then
 * at 10 s the volume from full to a third (which is 19 dB less).
 */
function checkChange(change, problems) {
  const levels = change.perSecond.map(dB);
  console.log('\nA change: low water, the flood at 4 s, the volume turned down at 10 s (dB for each second)');
  console.log(levels.map((v) => v.toFixed(1)).join('  '));
  const before = levels[3];
  const settled = levels[9];
  const rise = settled - before;
  if (rise < 2) problems.push(`The river hardly rises with the flood (${rise.toFixed(1)} dB).`);
  if (levels[4] - before > rise * 0.6) problems.push('The scene changes too suddenly.');
  if (settled - levels[7] > 1.5) problems.push('The scene is still changing four seconds on.');
  if (settled - levels[12] < 15) problems.push('The volume did not follow within two seconds.');
  if (change.step > LIMITS.step / 4)
    problems.push(`A change makes a jump of ${change.step.toFixed(3)} (a click?).`);
}

async function run(page, seeds, problems) {
  await checkLive(page, problems);

  const scenes = await measureScenes(page, seeds);
  console.log(`\nScenes: 20 seconds each, full volume, ${seeds.length} renderings with different music`);
  for (const [name, r] of Object.entries(scenes.results)) console.log(row(name, r, false));
  checkScenes(scenes, problems);

  const effects = await measureEffects(page);
  console.log('\nEffects: each alone, full volume (loudest = the loudest tenth of a second)');
  for (const [name, r] of Object.entries(effects)) console.log(row(name, r, true));
  const musicLoud = Math.max(...SEASON_SCENES.map((scene) => scenes.results[`${scene} (music)`].loud));
  checkEffects(effects, musicLoud, problems);

  const calls = await measureCalls(page);
  console.log('\nCalls of the animals: each alone, full volume, as it arrives with 60 dB');
  for (const [name, r] of Object.entries(calls.near)) console.log(callRow(name, r));
  const backgrounds = SEASON_SCENES.map((scene) => scenes.results[`${scene} (background)`]);
  console.log('\nThe first of each from as far as it can be heard; over = above the background, by season');
  for (const [name, r] of Object.entries(calls.far))
    console.log(`${callRow(name, r)}  over ${backgrounds.map((b) => fixed(standsOut(r, b), 0, 4)).join('')}`);
  checkCalls(calls, backgrounds, problems);

  const valley = await measureValley(page, seeds);
  console.log('\nA lively stretch: 20 seconds with music and background, without the animals and with them');
  for (const [name, r] of Object.entries(valley)) console.log(row(name, r, false));
  checkValley(valley, problems);

  const crowd = combine([await page.evaluate(() => window.__audioDev.renderCrowd(1))]);
  console.log(
    '\nThe worst moment: the busiest scene from close by, every loud effect and six animals on the same instant',
  );
  console.log(row('everything at once', crowd, false));
  if (crowd.peak >= LIMITS.peak) problems.push(`Everything at once: the peak is ${crowd.peak.toFixed(3)}.`);

  const change = await page.evaluate(() => window.__audioDev.renderChange(1));
  checkChange(change, problems);

  const loudestEffect = Math.max(...Object.values(effects).map((r) => r.loudest));
  const quietestEffect = Math.min(...Object.values(effects).map((r) => r.loudest));
  console.log(
    `\nMusic at its loudest season: ${musicLoud.toFixed(1)} dB. Effects: ${quietestEffect.toFixed(1)} to ${loudestEffect.toFixed(1)} dB.`,
  );
  const heard = Object.values(calls.near).map((r) => r.loudest);
  console.log(
    `Calls that arrive with 60 dB: ${Math.min(...heard).toFixed(1)} to ${Math.max(...heard).toFixed(1)} dB.`,
  );
  return { limits: LIMITS, scenes: scenes.results, effects, calls, valley, crowd, change };
}

async function main() {
  const seedsAt = process.argv.indexOf('--seeds');
  const seedCount = seedsAt > 0 ? Number(process.argv[seedsAt + 1]) || 3 : 3;
  const seeds = Array.from({ length: seedCount }, (_, i) => 101 + i * 7919);
  await mkdir(OUT, { recursive: true });
  const server = await serve();
  const problems = [];
  let browser;
  try {
    // The flag lets the page start audio from a script's click, as a finger's touch would on a phone.
    browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
    const page = await browser.newPage();
    page.on('pageerror', (err) => problems.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') problems.push(msg.text());
    });
    await page.route('**/@vite/client', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: QUIET_CLIENT }),
    );
    await page.addInitScript(watchContexts);
    await page.goto(PAGE);
    await page.waitForFunction(() => window.__audioDev?.ready === true);
    const report = await run(page, seeds, problems);
    await writeFile(resolve(OUT, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  } finally {
    await browser?.close();
    stopServer(server);
  }
  if (problems.length > 0) {
    console.error(`\nNot good enough yet:\n${problems.join('\n')}`);
    process.exitCode = 1;
  } else {
    console.log('\nAll within the limits.');
  }
}

await main();
