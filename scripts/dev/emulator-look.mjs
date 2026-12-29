// SPDX-License-Identifier: GPL-3.0-or-later
//
// Looks into the game as it runs on an Android emulator: starts the debug app, changes a shader on the way to the
// chip if a trial asks for it, asks the chip what it holds, and keeps pictures of the screen.
//
//   node scripts/dev/emulator-look.mjs <debug.apk>      pictures and answers in ./emulator-look
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = 'emulator-look';
const PKG = 'io.github.anindastudio.civilizationofthenile.debug';
const ACTIVITY = 'io.github.anindastudio.civilizationofthenile.MainActivity';
const PORT = 9333;
mkdirSync(OUT, { recursive: true });

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1e8 });
const rest = (ms) => new Promise((done) => setTimeout(done, ms));
const notes = [];
const say = (text) => {
  console.log(text);
  notes.push(text);
  writeFileSync(`${OUT}/notes.txt`, `${notes.join('\n')}\n`);
};
const shot = (name) =>
  writeFileSync(
    `${OUT}/${name}.png`,
    execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }),
  );

/** The page inside the app, spoken to in the words of the browser's own tools. */
class Page {
  constructor(socket) {
    this.socket = socket;
    this.next = 1;
    this.waiting = new Map();
    socket.addEventListener('message', ({ data }) => {
      const answer = JSON.parse(data);
      if (answer.id) {
        this.waiting.get(answer.id)?.(answer);
        this.waiting.delete(answer.id);
      } else if (answer.method === 'Runtime.consoleAPICalled') {
        const { type, args } = answer.params;
        say(
          `   [${type}] ${args
            .map((a) => a.value ?? a.description ?? '')
            .join(' ')
            .slice(0, 600)}`,
        );
      } else if (answer.method === 'Runtime.exceptionThrown') {
        say(`   [fault] ${JSON.stringify(answer.params.exceptionDetails).slice(0, 600)}`);
      } else if (answer.method === 'Log.entryAdded') {
        say(`   [log] ${answer.params.entry.text.slice(0, 600)}`);
      }
    });
  }

  send(method, params = {}) {
    const id = this.next++;
    return new Promise((done, fail) => {
      const bell = setTimeout(() => fail(new Error(`${method}: no answer`)), 60_000);
      this.waiting.set(id, (answer) => {
        clearTimeout(bell);
        if (answer.error) fail(new Error(`${method}: ${answer.error.message}`));
        else done(answer.result);
      });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async ask(work, ...args) {
    const expression = `(${work})(...${JSON.stringify(args)})`;
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }
}

async function open(args) {
  adb('shell', 'am', 'force-stop', PKG);
  await rest(500);
  adb('shell', `am start -W -n ${PKG}/${ACTIVITY} --es nile_args '${args}'`);
  for (let k = 0; k < 40; k++) {
    const pid = adb('shell', `pidof ${PKG} || true`).trim();
    const sockets = adb('shell', 'cat /proc/net/unix');
    if (pid && sockets.includes(`webview_devtools_remote_${pid}`)) {
      try {
        adb('forward', '--remove-all');
      } catch {}
      adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${pid}`);
      const targets = await fetch(`http://127.0.0.1:${PORT}/json`)
        .then((r) => r.json())
        .catch(() => []);
      const target = targets.find((t) => t.type === 'page');
      if (target) {
        const socket = new WebSocket(target.webSocketDebuggerUrl);
        await new Promise((done, fail) => {
          socket.addEventListener('open', done);
          socket.addEventListener('error', () => fail(new Error('no line to the page')));
        });
        const page = new Page(socket);
        await page.send('Runtime.enable');
        await page.send('Log.enable');
        await page.send('Page.enable');
        return page;
      }
    }
    await rest(500);
  }
  throw new Error('The page cannot be reached.');
}

/** Runs in the page before the game: keeps every program that the game makes, and changes the text of shaders. */
function listen(trial) {
  const look = { programs: [], trial };
  window.__look = look;
  const gl2 = WebGL2RenderingContext.prototype;
  const { shaderSource, attachShader, linkProgram, uniform4fv, getUniformLocation } = gl2;
  gl2.shaderSource = function (shader, text) {
    let now = text;
    for (const [from, to] of trial.swaps ?? []) now = now.split(from).join(to);
    if (trial.cut && now.includes(trial.cut[0]))
      now = now.slice(0, now.indexOf(trial.cut[0])) + now.slice(now.indexOf(trial.cut[1]));
    shader.__text = now;
    return shaderSource.call(this, shader, now);
  };
  gl2.attachShader = function (program, shader) {
    program.__texts = [...(program.__texts ?? []), shader.__text ?? ''];
    return attachShader.call(this, program, shader);
  };
  gl2.linkProgram = function (program) {
    look.programs.push({ gl: this, program });
    return linkProgram.call(this, program);
  };
  if (trial.matrix) {
    const matrices = new WeakSet();
    gl2.getUniformLocation = function (program, name) {
      const at = getUniformLocation.call(this, program, name);
      if (at && name.startsWith('uStairs')) matrices.add(at);
      return at;
    };
    gl2.uniform4fv = function (at, ...more) {
      return at && matrices.has(at)
        ? this.uniformMatrix4fv(at, false, ...more)
        : uniform4fv.call(this, at, ...more);
    };
  }
}

/** Runs in the page: what the chip says of itself. */
function chip() {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return 'no WebGL 2';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const names = [
    'VERSION',
    'SHADING_LANGUAGE_VERSION',
    'MAX_TEXTURE_SIZE',
    'MAX_ARRAY_TEXTURE_LAYERS',
    'MAX_TEXTURE_IMAGE_UNITS',
    'MAX_VERTEX_TEXTURE_IMAGE_UNITS',
    'MAX_COMBINED_TEXTURE_IMAGE_UNITS',
    'MAX_FRAGMENT_UNIFORM_VECTORS',
    'MAX_VERTEX_UNIFORM_VECTORS',
    'MAX_VARYING_VECTORS',
    'MAX_SAMPLES',
    'MAX_VERTEX_ATTRIBS',
    'MAX_RENDERBUFFER_SIZE',
  ];
  const all = Object.fromEntries(names.map((n) => [n, gl.getParameter(gl[n])]));
  all.renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  all.extensions = gl.getSupportedExtensions();
  return JSON.stringify(all);
}

/** Runs in the page: the numbers that the chip holds for each program whose text has all these words. */
function numbers(words) {
  const out = [];
  for (const { gl, program } of window.__look.programs) {
    const texts = (program.__texts ?? []).join('\n');
    if (!words.every((w) => texts.includes(w)) || gl.isContextLost()) continue;
    const list = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const u = gl.getActiveUniform(program, i);
      const at = gl.getUniformLocation(program, u.name);
      const value = at ? gl.getUniform(program, at) : 'no place';
      list[`${u.name} (${u.size})`] = value?.length === undefined ? value : Array.from(value);
    }
    out.push({
      linked: gl.getProgramParameter(program, gl.LINK_STATUS),
      log: gl.getProgramInfoLog(program),
      list,
    });
  }
  return JSON.stringify(out);
}

/** Runs in the page: what the scene says of itself. */
function scene() {
  const s = window.__nileApp?.map?.()?.renderer?.()?.scene;
  if (!s) return 'no scene';
  return JSON.stringify({
    figures: s.figures,
    arrives: s.arrives,
    landed: s.landed,
    dead: s.dead,
    land: s.land?.figures,
    settled: s.land?.settled,
    size: [s.canvas?.width, s.canvas?.height],
    veil: document.querySelector('.map-veil')?.className,
  });
}

const GAUGE = ['// ---- the gauge of the river', '// ---- light'];
const TRIALS = [
  { name: 'as-it-is' },
  { name: 'matrix', matrix: true, swaps: [['uniform vec4 uStairs[4]', 'uniform mat4 uStairs']] },
  { name: 'no-gauge', cut: GAUGE },
  {
    name: 'show-map',
    swaps: [
      ['finalColor = vec4(toSeen(col), writeHeight(hgt));', 'finalColor = vec4(uMap / 100., uLod / 8., .5);'],
    ],
  },
  {
    name: 'show-kinds',
    swaps: [['finalColor = vec4(toSeen(col), writeHeight(hgt));', 'finalColor = vec4(kinds.rgb, .5);']],
  },
  {
    name: 'show-light',
    swaps: [
      [
        'finalColor = vec4(toSeen(col), writeHeight(hgt));',
        'finalColor = vec4(lit * .5, worksLight.x * .5, dim.x, .5);',
      ],
    ],
  },
];

const APK = process.argv[2];
adb('shell', 'settings', 'put', 'secure', 'immersive_mode_confirmations', 'confirmed');
adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1');
adb('shell', 'am', 'force-stop', 'com.android.launcher3');
say(adb('install', '-r', APK).trim());

async function tryOut(trial, args, wait) {
  say(`== ${trial.name} (${args})`);
  try {
    const page = await open(args);
    await page.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(${listen})(${JSON.stringify(trial)})`,
    });
    if (trial.name === 'as-it-is') say(await page.ask(chip));
    await page.send('Page.reload');
    await rest(wait);
    shot(trial.name);
    say(`uniforms: ${await page.ask(numbers, ['uStairs', 'uRockTint'])}`);
    page.socket.close();
  } catch (error) {
    say(`failed: ${error}`);
  }
}

for (const trial of TRIALS) await tryOut(trial, 'hooks=1', 40_000);

// The self-test: when does its map come?
say('== the self-test');
try {
  const page = await open('selftest=1&hooks=1');
  const from = Date.now();
  let ended = 0;
  for (let k = 0; k < 60; k++) {
    await rest(2000);
    const at = ((Date.now() - from) / 1000).toFixed(0);
    const banner = await page.ask(() => document.body.innerText.slice(0, 80)).catch((e) => String(e));
    if (!ended && /passed|failed/i.test(banner)) ended = k;
    if (k % 5 === 4 || (ended && k - ended < 12)) {
      shot(`selftest-${at}`);
      say(`${at} s: ${banner.replaceAll('\n', ' ')} | ${await page.ask(scene).catch((e) => String(e))}`);
    }
    if (ended && k - ended > 14) break;
  }
  say(`uniforms: ${await page.ask(scene)}`);
} catch (error) {
  say(`failed: ${error}`);
}
writeFileSync(`${OUT}/logcat.txt`, adb('logcat', '-d'));
say('done');
process.exit(0);
