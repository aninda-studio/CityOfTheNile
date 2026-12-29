// SPDX-License-Identifier: GPL-3.0-or-later
//
// One weather for everything that moves: people, beasts, boats, trees, reeds, smoke and dust. It is worked
// out from the day of the year, the place and a fixed scatter, and never touches the rules. The figures are
// those of docs/research/life/nature-in-numbers.md 7 and docs/research/life/weather-and-people.md 1.
//
// A day of the calendar lasts less than a second, so single days of weather cannot be seen. What the
// sheets give as days here and there is gathered into one spell that is long enough to be lived through:
// in most springs one hot wind of some twenty days of the calendar, in a northern winter a shower or two.
import { scatter } from './scatter';
import type { Weather } from './types';

/** Which of the two climates of the sheets a valley has: Cairo's or Luxor's. */
export type Climate = 'north' | 'south';

const NORTH_WIND = Math.PI / 2; // blowing towards the south
/** The hottest hour of the mean day by month from 25 June on (day 0 of the game), in degrees. */
const NOON: Readonly<Record<Climate, readonly number[]>> = {
  north: [35, 34.5, 33.5, 31.5, 27.5, 22.5, 19.5, 19.5, 21.5, 25.5, 30, 33],
  south: [40.5, 40.5, 39.5, 37, 31.5, 26, 23, 23, 26.5, 32, 36.5, 39],
};
/** The mean wind by month, 10 m above open ground, m/s. */
const WIND: Readonly<Record<Climate, readonly number[]>> = {
  north: [4.3, 4.1, 4.1, 4.1, 3.7, 3.5, 3.8, 3.8, 3.9, 4.2, 4.4, 4.5],
  south: [4.6, 4.6, 4.6, 4.2, 3.6, 3.4, 3.5, 3.7, 4, 4.2, 4.3, 4.6],
};
/** What counts as a fresh breeze, 1 in `Weather.wind`, m/s: the afternoon of an ordinary day is about 0.7. */
export const FRESH = 7;
/** The map shows the light of the afternoon, when the wind is a quarter stronger than the day's mean. */
const AFTERNOON = 1.25;

/** A value between those of the months, which are taken to stand in the middle of each. */
function byMonth(list: readonly number[], doy: number): number {
  const at = (doy / 365) * 12 - 0.5 + 12;
  const k = Math.floor(at);
  const share = at - k;
  return (list[k % 12] ?? 0) * (1 - share) + (list[(k + 1) % 12] ?? 0) * share;
}

/** 0 outside a spell that begins on day `from` and lasts `days`, 1 in its middle, with soft ends. */
function spell(doy: number, from: number, days: number): number {
  const u = (doy - from) / days;
  if (u <= 0 || u >= 1) return 0;
  return Math.min(1, Math.min(u, 1 - u) * 4);
}

/** A new, mild day: what the weather is before the first look at a state. */
export function mildWeather(): Weather {
  return { wind: 0.6, heading: NORTH_WIND, heat: 0, dust: 0, mist: 0, rain: 0, cloud: 0 };
}

/** Writes the weather of a day into `out`, without gusts. `day` counts from the start of the game. */
export function weatherOf(day: number, climate: Climate, seed: number, out: Weather): void {
  const year = Math.floor(day / 365);
  const doy = day - year * 365;
  const north = climate === 'north';
  const chance = (what: number): number => scatter(seed, year, what);
  // The hot wind of spring: days 235 to 330 are 15 February to 20 May; four springs in five have one worth seeing.
  const hot = chance(1) < 0.8 ? spell(doy, 240 + chance(2) * 65, 16 + chance(3) * 10) : 0;
  // Showers: in the north one or two a winter, in the south one in some years.
  const wet = (k: number): number =>
    chance(10 + k) < (north ? 0.7 : 0.15) ? spell(doy, 160 + k * 45 + chance(20 + k) * 30, 7) : 0;
  const rain = Math.max(wet(0), wet(1));
  const winter = spell(doy, 100, 130);
  const unrest = scatter(seed, Math.floor(day / 9), 40);

  const calm = !north && doy > 130 && doy < 230 ? 0.75 : 1;
  const mean = (byMonth(WIND[climate], doy) / FRESH) * AFTERNOON * calm * (0.75 + 0.5 * unrest);
  out.wind = mean * (1 - hot) + 1.25 * hot + 0.25 * rain;
  // From the north with a little west or east in it; in the hot spell from the south, going round by the west.
  const sway = (scatter(seed, Math.floor(day / 9), 41) - 0.35) * 0.5;
  out.heading = NORTH_WIND + sway + Math.PI * 0.95 * hot;
  out.heat = Math.max(-1, Math.min(1, (byMonth(NOON[climate], doy) - 29) / 11)) * (1 - hot) + hot;
  out.dust = hot;
  out.mist = north
    ? 0.7 * winter * (1 - rain) * (scatter(seed, Math.floor(day / 14), 42) < 0.5 ? 1 : 0.3)
    : 0.1 * winter;
  out.rain = rain;
  const clouded = (north ? 0.55 : 0.2) * winter * scatter(seed, Math.floor(day / 11), 43);
  out.cloud = Math.max(rain * 0.9, hot * 0.5, clouded);
}

/** Lets the weather in `now` go over into `to` without a jump: most of the way in about two seconds. */
export function easeWeather(now: Weather, to: Weather, seconds: number): void {
  const k = 1 - Math.exp(-seconds / 2);
  now.wind += (to.wind - now.wind) * k;
  let turn = (to.heading - now.heading) % (Math.PI * 2);
  if (turn > Math.PI) turn -= Math.PI * 2;
  if (turn < -Math.PI) turn += Math.PI * 2;
  now.heading += turn * k;
  now.heat += (to.heat - now.heat) * k;
  now.dust += (to.dust - now.dust) * k;
  // The last grain settles too: whoever asks whether there is dust in the air gets a plain answer.
  if (to.dust === 0 && now.dust < 0.02) now.dust = 0;
  now.mist += (to.mist - now.mist) * k;
  now.rain += (to.rain - now.rain) * k;
  now.cloud += (to.cloud - now.cloud) * k;
}

/** Tiles a second at which gusts travel over the land: about the speed of the wind itself. */
export const GUST_SPEED = 0.9;

/**
 * The gusts: 1 on the average, between about 0.55 and 1.45. They come over the land from the north, broad
 * and never straight, and everything they pass bows at the same moment. `x` and `y` in tiles, `seconds`
 * of the town's time. The scene's shaders use the same three waves: keep them alike.
 */
export function gust(x: number, y: number, seconds: number): number {
  const s = y - GUST_SPEED * seconds;
  return (
    1 +
    0.22 * Math.sin(s * 0.42 + 1.3 * Math.sin(x * 0.11 + seconds * 0.05)) +
    0.14 * Math.sin(s * 0.97 + x * 0.23 + 1.7) +
    0.09 * Math.sin(s * 2.3 - x * 0.41)
  );
}

/** The wind at a place and moment, gusts included, where `mean` is the weather's wind without them. */
export function wind(x: number, y: number, seconds: number, mean = 0.6): number {
  return mean * gust(x, y, seconds);
}
