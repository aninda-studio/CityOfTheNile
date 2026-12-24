// SPDX-License-Identifier: GPL-3.0-or-later
//
// The English words of the play screen and of the stand-in panels and menus, and `t`, the function
// the interface uses to turn a key into a sentence. Every key here begins with `play.`, so none can
// clash with a key of the game's own tables (src/content/text). `t` looks here first and hands every
// other key to `tr`; once this table is merged into src/content/text/index.ts, `t` is plain `tr`.
import { tr } from '../../content/text';

export const TEXT: Readonly<Record<string, string>> = {
  // ---------------------------------------------------------------- top strip
  'play.chip.season': 'Calendar and river',
  'play.chip.day': 'Day {day}, year {year}',
  'play.chip.fiveDays': 'Day {day} of five, year {year}',
  'play.chip.river': 'River, cubits',
  'play.chip.forecast': 'Flood {lo} to {hi}',
  'play.chip.free': '{n} free',
  'play.chip.peopleName': 'People: {people}. Free workers: {free}',
  'play.chip.food': 'Days of food',
  'play.chip.foodLow': 'Food is low',
  'play.chip.foodOut': 'Food very low',
  'play.chip.foodPlenty': 'Plenty',
  'play.chip.foodPlentyLabel': 'Food in store',
  'play.chip.maat': "Ma'at",
  'play.chip.maatUp': "Ma'at, rising",
  'play.chip.maatDown': "Ma'at, falling",
  'play.chip.goals': 'Goals',
  'play.chip.goalsCount': '{done} of {total}',

  // ---------------------------------------------------------------- alerts
  'play.alerts.more': '{n} more: open the log',
  'play.notice.noStorage':
    'This device does not let the game keep saves. Play goes on, but nothing is saved.',
  'play.notice.over.won': 'The mission is won. You may play on.',
  'play.notice.over.lost': 'The mission is lost.',

  // ---------------------------------------------------------------- right-hand column
  'play.lens': 'Lens',
  'play.lens.title': 'Lenses',
  'play.lens.none': 'No lens',
  'play.lens.flood': 'Flood',
  'play.lens.water': 'Water',
  'play.lens.reach': 'Reach',
  'play.lens.none.d': 'The map as it is.',
  'play.lens.flood.d': 'A flood of {n} cubits would cover the marked ground.',
  'play.lens.water.d': 'Deeper blue is wetter soil. A white dot marks ground where a home can fetch water.',
  'play.lens.reach.d': 'Pale ground is within reach. Hatched ground is far, and crossed ground out of reach.',
  'play.lens.cubits': '{n} cubits',
  'play.lens.lower': 'Lower flood',
  'play.lens.higher': 'Higher flood',
  'play.lens.which': 'Reach of what?',
  'play.reach.store': 'Stores',
  'play.reach.granary': 'Granary',
  'play.reach.market': 'Market',
  'play.reach.water': 'Water',
  'play.reach.shrine': 'Shrine',
  'play.reach.temple': 'Temple',
  'play.reach.court': 'Court',
  'play.reach.physician': 'Physician',
  'play.reach.school': 'School',
  'play.reach.burial': 'Burial',
  'play.reach.guard': 'Guards',
  'play.speed': 'Speed of time',
  'play.speed.0': 'Pause',
  'play.speed.1': 'Normal speed',
  'play.speed.3': 'Fast',
  'play.speed.8': 'Very fast',
  'play.speed.times': '{n}x',
  'play.menu': 'Menu',

  // ---------------------------------------------------------------- bottom bar and build sheet
  'play.bar.tools': 'Tools',
  'play.bar.more': 'More',
  'play.short.housing': 'Homes',
  'play.short.food': 'Food',
  'play.short.water': 'Water',
  'play.short.materials': 'Materials',
  'play.short.crafts': 'Crafts',
  'play.short.storage': 'Stores',
  'play.short.civic': 'Town',
  'play.short.religion': 'Gods',
  'play.short.works': 'Works',
  'play.build.hands': 'Hands: {n}',
  'play.build.noHands': 'Needs no workers',
  'play.build.free': 'Costs nothing',
  'play.build.costShort': '{have} of {n}',
  'play.build.needsRank': 'Standing needed: {rank}',
  'play.build.needsDiscovery': 'Not yet discovered: {name}',
  'play.tools.title': 'Tools',
  'play.tool.road': 'Road',
  'play.tool.grain': 'Grain field',
  'play.tool.flax': 'Flax field',
  'play.tool.dike': 'Dike',
  'play.tool.canal': 'Canal',
  'play.tool.erase': 'Clear',
  'play.tool.road.d': 'Workers and goods move faster along a road.',
  'play.tool.grain.d': 'Sown when the flood leaves the soil damp. Grain is bread and beer.',
  'play.tool.flax.d': 'Flax is woven into linen. It wants soil the flood has left damp.',
  'play.tool.dike.d': 'A bank of earth that holds the flood back. It takes days of work.',
  'play.tool.canal.d': 'Carries river water inland to fields and homes. It takes days of work.',
  'play.tool.erase.d': 'Removes fields, roads and plans. It asks before removing a finished dike or canal.',
  'play.more.title': 'More',
  'play.panel.calendar': 'Calendar and river',
  'play.panel.labour': 'Labour',
  'play.panel.stores': 'Stores',
  'play.panel.maat': "Ma'at",
  'play.panel.knowledge': 'Knowledge',
  'play.panel.trade': 'Trade',
  'play.panel.goals': 'Goals',
  'play.panel.log': 'Log',
  'play.panel.history': 'History',
  'play.panel.labour.d': 'Who works where, and which work comes first.',
  'play.panel.stores.d': 'Food, goods and materials in store.',
  'play.panel.knowledge.d': 'What the scribes have learnt and can learn.',
  'play.panel.trade.d': 'Partners at the dock, orders and expeditions.',
  'play.panel.log.d': 'What has happened, newest first.',
  'play.panel.calendar.d': 'The year, the river today and the floods so far.',
  'play.panel.maat.d': 'Order and contentment, and what moves them.',
  'play.panel.goals.d': 'What this mission asks of you.',
  'play.panel.history.d': 'What the history books say about this time.',

  // ---------------------------------------------------------------- placing bar
  'play.place.cancel': 'Cancel',
  'play.place.confirm': 'Build',
  'play.place.confirmPaint': 'Confirm',
  'play.place.undo': 'Undo',
  'play.place.move': 'Move',
  'play.place.moveOn': 'One finger moves the map',
  'play.place.paintOn': 'One finger paints',
  'play.place.hintBuilding': 'Drag the map under the building, or tap a spot.',
  'play.place.hintPaint': 'Draw on the ground with one finger. Two fingers move the map.',
  'play.place.hintMove': 'Moving the map. Switch Move off to paint again.',
  'play.place.ok': 'This spot is good.',
  'play.place.floodsAt': 'Under water in a flood of {n} cubits or more.',
  'play.place.placed': 'Placed: {n}',
  'play.place.tiles': 'Tiles: {n}',
  'play.place.refused': 'Not possible on {n} of the marked tiles.',
  'play.place.work': 'Work: {n} days',
  'play.place.askTitle': 'Remove finished earthworks?',
  'play.place.askClear':
    'This removes {n} finished tiles of dike or canal. The work that went into them is lost.',
  'play.place.askKeep': 'Keep them',
  'play.place.askRemove': 'Remove',

  // ---------------------------------------------------------------- cards
  'play.card.homeLevel': '{name}, level {n}',
  'play.card.site': '{name} (being built)',
  'play.card.hands': 'Hands: {have} of {want}',
  'play.card.makes': 'Makes',
  'play.card.uses': 'Uses',
  'play.card.everyDays': 'every {n} days',
  'play.card.everyDay': 'every day',
  'play.card.needsNow': 'Needs of this level',
  'play.card.needsNext': 'Needs of the next level',
  'play.card.needMet': 'met',
  'play.card.needUnmet': 'not met',
  'play.card.upgradeCost': 'To improve it takes',
  'play.card.materials': 'Materials on site for this stage',
  'play.card.workDone': 'Work done: {done} of {of} days',
  'play.card.whole': 'The whole work: {pct}% done',
  'play.card.pause': 'Pause work',
  'play.card.resume': 'Resume work',
  'play.card.demolish': 'Demolish',
  'play.card.askDemolish': 'Demolish this? {name} will be gone for good.',
  'play.card.keep': 'Keep it',
  'play.card.gone': 'This building is no longer here.',
  'play.card.link.trade': 'Trade',
  'play.card.link.knowledge': 'Knowledge',
  'play.card.link.stores': 'Stores',
  'play.card.link.maat': "Ma'at",
  'play.card.link.labour': 'Labour',
  'play.card.link.calendar': 'River',
  'play.hint.water': 'Build a well nearby, or live nearer the river or a canal.',
  'play.hint.food1': 'Build a granary within reach and keep food in store.',
  'play.hint.food2': 'Keep two kinds of food in store and a market within reach.',
  'play.hint.food3': 'Keep three kinds of food in store and a market within reach.',
  'play.hint.pottery': 'Build a potter, and a market within reach.',
  'play.hint.linen': 'Grow flax and build a weaver.',
  'play.hint.rations': 'Build a bakery: it makes bread and beer from grain.',
  'play.hint.fine': 'Build a goldsmith, or send an expedition for incense.',
  'play.hint.shrine': 'Build a shrine nearby.',
  'play.hint.temple': 'Build a temple nearby.',
  'play.hint.court': 'Build a court of elders nearby.',
  'play.hint.physician': 'Build a physician nearby.',
  'play.hint.school': 'Build a school of scribes nearby.',
  'play.ground.field': '{crop} field',
  'play.ground.on': '{feature} on {terrain}',
  'play.ground.height': 'Height: {n} cubits above low water.',
  'play.ground.moisture': 'Moisture of the soil',
  'play.ground.showFlood': 'Show this flood on the map',

  // ---------------------------------------------------------------- shared small words
  'play.close': 'Close',
  'play.back': 'Back',
  'play.selftest.running': 'Self-test: playing two years of the first mission.',
  'play.selftest.pass': 'Self-test passed: {days} days, {people} people, {frames} frames, {ms} ms.',
  'play.selftest.fail': 'Self-test failed: {reason}',

  // ---------------------------------------------------------------- stand-ins (replaced by the real panels and menus)
  'play.standin.note': 'A plain stand-in. The finished panel will take its place.',
  'play.standin.title': 'Civilization of the Nile',
  'play.standin.tagline': 'Build a town on the river, one flood at a time.',
  'play.standin.continue': 'Continue',
  'play.standin.start': 'Start',
  'play.standin.missions': 'Missions',
  'play.standin.settings': 'Settings',
  'play.standin.about': 'About and sources',
  'play.standin.aboutText':
    'An original, free and open-source city-building game about ancient Egypt. It works offline, shows no adverts, sells nothing and sends no data anywhere.',
  'play.standin.difficulty.gentle': 'Gentle',
  'play.standin.difficulty.standard': 'Standard',
  'play.standin.difficulty.hard': 'Hard',
  'play.standin.won': 'The mission is won',
  'play.standin.lost': 'The mission is lost',
  'play.standin.playOn': 'Play on',
  'play.standin.again': 'Try again',
  'play.standin.toTitle': 'To the title',
  'play.standin.resume': 'Resume',
  'play.standin.save': 'Save',
  'play.standin.saved': 'Saved.',
  'play.standin.notSaved': 'The game could not be saved.',
  'play.standin.load': 'Load the last save',
  'play.standin.leave': 'Leave the mission',
  'play.standin.paused': 'Paused',
  'play.goal.done': 'Reached.',
  'play.goal.failed': 'Failed: it can no longer be reached.',
  'play.goal.open': 'Not yet reached.',
  'play.goal.mastery': 'A mastery goal: not needed to win.',
  'play.standin.next': 'Next',
  'play.standin.step': 'Step {n} of {of}',
  'play.standin.decision': 'A decision',
  'play.standin.floodReport': 'The flood of year {year}',
  'play.standin.floodLine': 'It peaked at {peak} cubits. Fields watered: {watered}; left dry: {dry}.',
  'play.standin.floodDamage': 'Buildings damaged: {damaged}; lost: {lost}; dikes breached: {breached}.',
  'play.standin.seeOnMap': 'See it on the map',
  'play.standin.set.music': 'Music',
  'play.standin.set.sound': 'Sound',
  'play.standin.set.reducedMotion': 'Reduced motion',
  'play.standin.set.autoSlow': 'Slow down for decisions',
  'play.standin.set.largeText': 'Large text',
  'play.standin.set.haptics': 'Vibration',
  'play.standin.set.keepAwake': 'Keep the screen on',
  'play.standin.on': 'On',
  'play.standin.off': 'Off',
  'play.standin.quieter': 'Quieter',
  'play.standin.louder': 'Louder',
};

const PLACEHOLDER = /\{(\w+)\}/g;
const owns = Object.prototype.hasOwnProperty;

/** A value on its way into a sentence: a value that is itself a text key is put into words first. */
function shown(value: string | number): string {
  return typeof value === 'number' ? String(value) : t(value);
}

/**
 * The text for a key with its `{name}` placeholders filled in. Keys of this file are answered here;
 * every other key goes to the game's tables. A key with no text comes back as it is, so that a
 * missing entry shows on the screen instead of hiding.
 */
export function t(key: string, args?: Record<string, string | number>): string {
  if (!owns.call(TEXT, key)) return tr(key, args);
  const text = TEXT[key];
  if (!args) return text;
  return text.replace(PLACEHOLDER, (whole, name: string) =>
    owns.call(args, name) ? shown(args[name]) : whole,
  );
}

/** True if either table has a text for the key. */
export function hasText(key: string): boolean {
  return owns.call(TEXT, key) || tr(key) !== key;
}
