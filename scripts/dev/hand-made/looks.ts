// SPDX-License-Identifier: GPL-3.0-or-later
//
// Letters, colours and signs held against the section "The interface" of docs/design/notes/hand-made.md.
//
//  - Letters are ours when their file comes with the game and they are not a face that every program uses.
//    After them a list may end in a plain word such as "serif", for a device that cannot read the file.
//  - Colours are ours when src/art/palette.ts has them, thin or solid. A colour mixed from it there and then is
//    not written down as a number, so it does not show up here.
//  - A sign is a picture that shows no thing: line drawings the size of a letter, emoji, arrows, dingbats.
//
// Only what is written down is seen. The photographs (and the mean tone of each photographed ground, which stands
// in for it until it is loaded), the colours inside the graphics chip's programs, and signs that the map's code
// draws stroke by stroke are for the critics' eyes.
import type { Finding } from './words';

export interface SourceFile {
  path: string;
  text: string;
}

/** Comments become spaces, so that everything else keeps its place and its line. */
export function withoutComments(file: SourceFile): string {
  const blank = (c: string): string => c.replace(/[^\n]/g, ' ');
  if (/\.(html|svg|xml)$/.test(file.path)) return file.text.replace(/<!--[\s\S]*?-->/g, blank);
  if (file.path.endsWith('.css')) return file.text.replace(/\/\*[\s\S]*?\*\//g, blank);
  // Words in quotation marks are met first and kept: a path such as './land/*.ts' opens no comment.
  return file.text.replace(
    /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|(?<![:\w])\/\/.*/g,
    (all, words: string | undefined) => words ?? blank(all),
  );
}

function placeOf(file: SourceFile, at: number): string {
  return `${file.path}:${file.text.slice(0, at).split('\n').length}`;
}

// ---------------------------------------------------------------- letters

/** What a browser takes when nothing better is there. Nobody chose these; allowed behind letters of ours. */
const PLAIN = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'math']);

/** Faces that every program uses. They would be anybody's even if their files came with the game. */
const EVERYBODYS =
  /^(system-ui|ui-(serif|sans-serif|monospace|rounded)|-apple-system|blinkmacsystemfont|sf pro.*|segoe ui.*|roboto.*|noto sans.*|open sans|inter|lato|montserrat|poppins|nunito.*|source sans.*|ubuntu|cantarell|oxygen|fira sans|dm sans|work sans|arial.*|helvetica.*|verdana|tahoma|trebuchet ms|calibri|cambria|georgia|times.*|courier.*|consolas|menlo|monaco|papyrus|comic sans.*)$/i;

function families(value: string): string[] {
  return value
    .replace(/!important/i, '')
    .split(',')
    .map((name) => name.trim().replace(/^["']|["']$/g, ''))
    .filter((name) => name !== '');
}

const LETTER_RULE = 'letters that are not ours';

/**
 * `exists` says whether an address of the game (such as "/ui/letters.woff2") has a file behind it; `linked`
 * whether a style sheet is loaded by anything.
 */
export function checkLetters(
  files: readonly SourceFile[],
  exists: (address: string, from: string) => boolean,
  linked: (path: string) => boolean = () => true,
): Finding[] {
  const found: Finding[] = [];
  const shipped = new Map<string, string>();
  const named = new Map<string, string>();
  const faces = /@font-face\s*\{[^}]*\}/g;
  const bare = files.map((file) => ({ file, text: withoutComments(file) }));

  for (const { file, text } of bare) {
    for (const face of text.matchAll(faces)) {
      const name = families(/font-family\s*:\s*([^;}]+)/.exec(face[0])?.[1] ?? '')[0];
      const sources = [...face[0].matchAll(/url\(\s*["']?([^"')?#]+)/g)].map((m) => m[1] ?? '');
      const place = placeOf(file, face.index);
      if (!name) continue;
      if (!linked(file.path)) {
        found.push({
          rule: LETTER_RULE,
          where: place,
          certain: false,
          what: `"${name}" comes with the game, but nothing loads this style sheet`,
        });
      } else if (sources.length === 0 || !sources.every((s) => exists(s, file.path))) {
        found.push({ rule: LETTER_RULE, where: place, certain: true, what: `"${name}" has no file` });
      } else shipped.set(name.toLowerCase(), place);
    }
    for (const own of text.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) named.set(own[1] ?? '', own[2] ?? '');
  }

  const used = new Set<string>();
  let uses = 0;
  const judge = (place: string, written: string): void => {
    const value = written.replace(/var\(\s*(--[\w-]+)[^)]*\)/g, (_, name: string) => named.get(name) ?? name);
    const list = families(value);
    if (list.length === 0 || list.every((name) => /^(inherit|initial|unset|revert)$/.test(name))) return;
    uses++;
    const strange = list.filter((name, k) => {
      if (EVERYBODYS.test(name)) return true;
      if (shipped.has(name.toLowerCase())) return false;
      return !(PLAIN.has(name.toLowerCase()) && k > 0 && shipped.has((list[0] ?? '').toLowerCase()));
    });
    for (const name of list) used.add(name.toLowerCase());
    if (strange.length > 0)
      found.push({ rule: LETTER_RULE, where: place, certain: true, what: strange.join(', ') });
  };

  for (const { file, text } of bare) {
    const outside = text.replace(faces, (s) => s.replace(/[^\n]/g, ' '));
    // Style sheets and pictures; then styles written in code, where the value stands in quotation marks.
    for (const m of outside.matchAll(/font-family\s*[:=]\s*(?:"([^"]*)"(?=[\s/>])|([^;}<>]+))/g))
      judge(placeOf(file, m.index), m[1] ?? m[2] ?? '');
    for (const m of outside.matchAll(/fontFamily\s*[:=]\s*\{?\s*(['"`])(.*?)\1/g))
      judge(placeOf(file, m.index), m[2] ?? '');
    // The short form names the letters after the size.
    for (const m of outside.matchAll(
      /(?<![\w-])font\s*[:=]\s*["'`]?([^;}"'`\n]*\d[\w.%]*(?:\/[\w.%]+)?\s+)([^;}`\n]+)/g,
    ))
      judge(placeOf(file, m.index), (m[2] ?? '').replace(/['"]\s*$/, ''));
  }
  if (uses === 0)
    found.push({ rule: LETTER_RULE, where: 'the interface', certain: true, what: 'no letters are named' });
  for (const [name, place] of shipped) {
    if (used.has(name)) continue;
    found.push({
      rule: LETTER_RULE,
      where: place,
      certain: false,
      what: `"${name}" comes with the game, but nothing is written in it`,
    });
  }
  return found;
}

// ---------------------------------------------------------------- colours

type Rgb = readonly [r: number, g: number, b: number];

const hexOf = (c: Rgb): string => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

function ofHue(h: number, s: number, l: number): Rgb {
  const f = (n: number): number => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

/** A written colour as three numbers; null when it cannot be read, or when nothing of it is seen. */
export function readColour(written: string): Rgb | null {
  const s = written.toLowerCase();
  if (s.startsWith('#')) {
    let hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join('');
    if (!/^([0-9a-f]{6}|[0-9a-f]{8})$/.test(hex) || hex.slice(6) === '00') return null;
    return [0, 2, 4].map((k) => Number.parseInt(hex.slice(k, k + 2), 16)) as unknown as Rgb;
  }
  const parts =
    /\(([^)]*)\)/
      .exec(s)?.[1]
      ?.split(/[\s,/]+/)
      .filter((p) => p !== '') ?? [];
  const numbers = parts.map((p) => (p.startsWith('0x') ? Number(p) : Number.parseFloat(p)));
  if (numbers.length < 3 || numbers.some((n) => Number.isNaN(n)) || numbers[3] === 0) return null;
  const [a = 0, b = 0, c = 0] = numbers;
  if (s.startsWith('hsl')) return ofHue(((a % 360) + 360) % 360, b / 100, c / 100);
  return [a, b, c].map((n, k) => Math.round(parts[k]?.endsWith('%') ? n * 2.55 : n)) as unknown as Rgb;
}

const WRITTEN = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\([^()]*\)/gi;
/** Other ways to write one in code: a number under a name that says so, and three numbers in quotation marks. */
const AS_NUMBER = /\b\w*(?:colou?r|surround|background)\w*\s*[:=]\s*(0x[0-9a-f]{6})\b/gi;
const AS_THREE = /(['"`])(\d{1,3}, ?\d{1,3}, ?\d{1,3})\1/g;
/** Put together while the game runs: `rgba(${tone}, 0.5)`. */
const PUT_TOGETHER = /\b(?:rgb|hsl)a?\([^()]*\$\{/gi;

/** In these a bare word can only be a colour's name, whichever it is. */
const NAMED_COLOUR =
  /(?<![\w-])(?:color|background-color|border(?:-\w+)?-color|outline-color|caret-color|accent-color|text-decoration-color|fill|stroke|stop-color)\s*[:=]\s*["']?([a-z]+)\b(?!\()/gi;
/** The same for a pen in code, where the name stands in quotation marks. */
const PEN = /\b(?:fillStyle|strokeStyle|shadowColor|backgroundColor)\s*[:=]\s*(['"])([a-z]+)\1/gi;
const NO_COLOUR = /^(inherit|initial|unset|revert|transparent|currentcolor|none|auto|context|var|url)$/i;
/** In the short forms other words stand too, so only the commonest names are looked for. */
const SHORT_FORM = /(?<![\w-])(?:background|border(?:-\w+)?|outline|box-shadow|text-shadow)\s*:\s*([^;}]+)/gi;
const COMMON =
  /(?<![\w-])(?:white|black|red|green|blue|yellow|orange|purple|pink|brown|gr[ae]y|silver|gold|navy|teal|beige|ivory|tan)\b(?!-)/gi;

/** Every colour of a palette, whatever it is kept in. */
export function coloursOf(palette: unknown): { name: string; rgb: Rgb }[] {
  const out: { name: string; rgb: Rgb }[] = [];
  const walk = (value: unknown, name: string): void => {
    if (typeof value === 'string') {
      const rgb = readColour(value);
      if (rgb) out.push({ name, rgb });
    } else if (value && typeof value === 'object')
      for (const [key, inner] of Object.entries(value)) walk(inner, /^\d+$/.test(key) ? name : key);
  };
  walk(palette, '');
  return out;
}

const COLOUR_RULE = 'colours that are not ours';
const IN_CODE = /\.(tsx?|mjs|kt)$/;

export function checkColours(files: readonly SourceFile[], palette: unknown): Finding[] {
  const ours = coloursOf(palette);
  const known = new Set(ours.map((c) => hexOf(c.rgb)));
  const found: Finding[] = [];
  const nearest = (rgb: Rgb): string => {
    let best = { name: '', far: Number.POSITIVE_INFINITY, hex: '' };
    for (const c of ours) {
      const far = Math.hypot(c.rgb[0] - rgb[0], c.rgb[1] - rgb[1], c.rgb[2] - rgb[2]);
      if (far < best.far) best = { name: c.name, far, hex: hexOf(c.rgb) };
    }
    return best.hex ? `, nearest of ours: ${best.name} ${best.hex}` : '';
  };
  for (const file of files) {
    const text = withoutComments(file);
    const add = (at: number, what: string, certain = true): void => {
      found.push({ rule: COLOUR_RULE, where: placeOf(file, at), certain, what });
    };
    const judge = (at: number, written: string, rgb: Rgb | null): void => {
      if (rgb && !known.has(hexOf(rgb))) add(at, `${written}${nearest(rgb)}`);
    };
    for (const m of text.matchAll(WRITTEN)) {
      // Android writes how solid a colour is before the colour, everybody else after it.
      const solidFirst = file.path.endsWith('.xml') && /^#[0-9a-f]{8}$/i.test(m[0]);
      judge(m.index, m[0], readColour(solidFirst ? `#${m[0].slice(3)}${m[0].slice(1, 3)}` : m[0]));
    }
    if (IN_CODE.test(file.path)) {
      for (const m of text.matchAll(AS_NUMBER)) judge(m.index, m[1] ?? '', readColour(`#${m[1]?.slice(2)}`));
      for (const m of text.matchAll(AS_THREE)) judge(m.index, m[0], readColour(`rgb(${m[2]})`));
      for (const m of text.matchAll(PUT_TOGETHER))
        add(
          m.index,
          `put together while the game runs: ${text.slice(m.index).split('\n')[0]?.slice(0, 40)}`,
          false,
        );
      for (const m of text.matchAll(PEN))
        if (!NO_COLOUR.test(m[2] ?? '')) add(m.index, `the colour named "${m[2]}"`);
    }
    if (!/\.(css|html|svg|tsx)$/.test(file.path)) continue;
    for (const m of text.matchAll(NAMED_COLOUR))
      if (!NO_COLOUR.test(m[1] ?? '')) add(m.index, `the colour named "${m[1]}"`);
    if (!/\.(css|html)$/.test(file.path)) continue;
    for (const m of text.matchAll(SHORT_FORM))
      for (const name of (m[1] ?? '').matchAll(COMMON)) add(m.index, `the colour named "${name[0]}"`);
  }
  return found;
}

// ---------------------------------------------------------------- signs

const SIGN_RULE = 'signs instead of pictures of things';

/** Up to this many pixels a drawing is read like a letter, as a sign; a larger one may be a diagram. */
const SIGN_SIZE = 48;

/** Emoji, arrows, technical and geometric signs, dingbats. The signs of sums and prices are not among them. */
const SIGN_LETTER =
  /[\u2190-\u21ff\u2300-\u23ff\u2460-\u27bf\u2900-\u297f\u2b00-\u2bff\u{1f000}-\u{1faff}]|(?=\D)\p{Emoji_Presentation}/gu;

/** The names in the quotation marks of `id="tick"` or `id={good ? 'tick' : 'alert'}`. */
function idsOf(use: string): string[] {
  const id = /\bid=(?:"([^"]*)"|\{([\s\S]*?)\}(?=\s|\/|>))/.exec(use);
  if (!id) return [];
  if (id[1] !== undefined) return [id[1]];
  // What is compared with is no name of a sign, nor is what a table is asked for.
  const chosen = (id[2] ?? '').replace(/[!=]==?\s*'[^']*'/g, '').replace(/\[[^\]]*\]/g, '');
  return [...chosen.matchAll(/'([^']*)'/g)].map((m) => m[1] ?? '');
}

export function checkSigns(
  files: readonly SourceFile[],
  texts: readonly { where: string; text: string }[] = [],
): Finding[] {
  const found: Finding[] = [];
  const pages = files
    .filter((file) => /\.(tsx|html)$/.test(file.path))
    .map((file) => ({ file, text: withoutComments(file) }));

  // A part of the page that is nothing but a small line drawing is a sign, and so is every use of it.
  for (const { file, text } of pages) {
    for (const m of text.matchAll(/<svg\b[^>]*>/g)) {
      const width = /\bwidth=(?:"(\d+)[^"]*"|\{(\d+)\}|\{(\w+)\})/.exec(m[0]);
      const before = text.slice(0, m.index);
      const part = [...before.matchAll(/\bfunction\s+([A-Z]\w*)\s*\(/g)].at(-1);
      const standard = width?.[3]
        ? new RegExp(`\\b${width[3]}\\s*=\\s*(\\d+)`).exec(before.slice(part?.index ?? 0))?.[1]
        : undefined;
      const size = Number(width?.[1] ?? width?.[2] ?? standard ?? Number.NaN);
      const place = placeOf(file, m.index);
      if (!(size <= SIGN_SIZE)) {
        const what = `a drawing made of lines${part ? ` (${part[1]})` : ''}: a sign or a diagram?`;
        found.push({ rule: SIGN_RULE, where: place, certain: false, what });
        continue;
      }
      if (!part) {
        found.push({ rule: SIGN_RULE, where: place, certain: true, what: `a sign of ${size} pixels` });
        continue;
      }
      let uses = 0;
      for (const other of pages) {
        // An arrow function between the brackets has a ">" of its own.
        for (const use of other.text.matchAll(new RegExp(`<${part[1]}\\b(?:=>|[^>])*>`, 'g'))) {
          uses++;
          const ids = idsOf(use[0]);
          const what = `${part[1]} ${ids.join(' or ') || (/\bid=/.test(use[0]) ? '(chosen while the game runs)' : '')}`;
          found.push({
            rule: SIGN_RULE,
            where: placeOf(other.file, use.index),
            certain: true,
            what: what.trim(),
          });
        }
      }
      if (uses === 0)
        found.push({
          rule: SIGN_RULE,
          where: place,
          certain: false,
          what: `${part[1]}: a sign nobody uses here`,
        });
    }
  }

  for (const file of files) {
    const text = withoutComments(file);
    if (file.path.endsWith('.css'))
      for (const m of text.matchAll(/(?<![\w-])content\s*:\s*(["'])(?!\1)(.*?)\1/g))
        found.push({
          rule: SIGN_RULE,
          where: placeOf(file, m.index),
          certain: true,
          what: `content: "${m[2]}"`,
        });
    // A small box that is turned or cut to a shape: an arrowhead, a lozenge.
    if (file.path.endsWith('.css'))
      for (const m of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const [, name = '', body = ''] = m;
        const width = Number(/(?<![\w-])width\s*:\s*(\d+(?:\.\d+)?)px/.exec(body)?.[1] ?? Number.NaN);
        if (!(width <= SIGN_SIZE) || !/\brotate\(|(?<![\w-])clip-path\s*:/.test(body)) continue;
        found.push({
          rule: SIGN_RULE,
          where: placeOf(file, m.index + name.length - name.trimStart().length),
          certain: false,
          what: `${name.trim()}: a small shape, turned or cut to size: a sign?`,
        });
      }
    for (const m of text.matchAll(/data:image\/svg|url\(\s*["']?[^"')]+\.svg/g))
      found.push({ rule: SIGN_RULE, where: placeOf(file, m.index), certain: true, what: m[0] });
    if (/\.(tsx?|html|mjs)$/.test(file.path))
      for (const m of text.matchAll(SIGN_LETTER))
        found.push({ rule: SIGN_RULE, where: placeOf(file, m.index), certain: true, what: m[0] });
  }
  for (const { where, text } of texts)
    for (const m of text.matchAll(SIGN_LETTER))
      found.push({ rule: SIGN_RULE, where, certain: true, what: m[0] });
  return found;
}
