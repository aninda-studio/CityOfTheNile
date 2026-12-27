// SPDX-License-Identifier: GPL-3.0-or-later
//
// English for the menus and the flow of a mission (src/ui/menus): the title, the missions, the
// briefing, the history card, the pause menu with saving and loading, the settings, "About and
// sources", the end of a mission and the tutorial card. Every key begins with 'ui.'.
//
// Rules these sentences keep: the game's name is always written in full; plain words for a reader
// who knows nothing of the genre or of Egypt; UK spelling; a sentence that reports a refusal says
// what happened and what the player can do about it.

export const TEXT: Readonly<Record<string, string>> = {
  // ---- words used on several screens
  'ui.name': 'Civilization of the Nile',
  'ui.back': 'Back',
  'ui.cancel': 'Cancel',
  'ui.on': 'On',
  'ui.off': 'Off',
  'ui.placeDate': '{place}, {date}',
  'ui.gameDate': 'Year {year}, {month}',
  'ui.people': '{n} people',
  'ui.people.one': '1 person',

  // ---- words for what the game's views report, used by the panels
  'ui.stores.history': 'Tap the name of a good to read a note on its history.',
  'ui.trade.closed.noDock': 'They will call once you have a dock.',
  'ui.trade.closed.dockIdle': 'The dock has no workers today, so nobody calls.',
  'ui.trade.closed.needsDiscovery': 'They will call once you have learnt: {name}.',

  // ---- title
  // The name on the title screen, on two lines of one size and one style.
  'ui.title.name.first': 'Civilization',
  'ui.title.name.second': 'of the Nile',
  'ui.title.tagline': 'Build a town beside the river, and learn to live by its flood.',
  'ui.title.continue': 'Continue',
  'ui.title.continue.for': '{mission}: year {year}, {people}',
  'ui.title.continue.plain': 'Year {year}, {people}',
  'ui.title.missions': 'Missions',
  'ui.title.free': 'Free building',
  'ui.title.settings': 'Settings',
  'ui.title.about': 'About and sources',

  // ---- difficulty
  'ui.diff.title': 'Difficulty',
  'ui.diff.gentle': 'Gentle',
  'ui.diff.standard': 'Standard',
  'ui.diff.hard': 'Hard',
  'ui.size.title': 'Size of the valley',
  // Used only while the content gives a valley no word of its own (`<text root>.size`).
  'ui.size.free-small': 'Small',
  'ui.size.free-medium': 'Medium',
  'ui.size.free-large': 'Large',
  'ui.diff.same': 'The river, the stores and the patience of the people are as each mission sets them.',
  'ui.diff.flood.less': 'A calmer river: floods stray {n}% less from the ordinary.',
  'ui.diff.flood.more': 'A wilder river: floods stray {n}% further from the ordinary.',
  'ui.diff.stock.more': 'You start with {n}% more in store.',
  'ui.diff.stock.less': 'You start with {n}% less in store.',
  'ui.diff.patience.more': 'A home that lacks something waits {n}% longer before it declines.',
  'ui.diff.patience.less': 'A home that lacks something declines {n}% sooner.',

  // ---- missions
  'ui.missions.title': 'Missions',
  'ui.missions.number': 'Mission {n}',
  'ui.missions.open': 'Not yet won',
  'ui.missions.won': 'Won in {years} years on {difficulty}',
  'ui.missions.won.one': 'Won in one year on {difficulty}',
  'ui.missions.badge.won': 'Won',
  'ui.missions.locked': 'Locked',
  'ui.missions.opens': 'Opens when you have won "{name}".',
  'ui.missions.mastery': 'Mastery goals: {done} of {total}',
  'ui.missions.free': 'Free building',
  'ui.missions.free.name': 'A valley of your own',
  'ui.missions.free.line': 'A valley to build in as you please, at your own pace.',
  'ui.missions.none': 'The missions are not in this version of the game yet.',

  // ---- briefing
  'ui.briefing.title': 'Briefing',
  'ui.briefing.difficulty': 'Difficulty: {name}',
  'ui.briefing.goals': 'Goals',
  'ui.briefing.goals.none': 'Nothing is asked of you here.',
  'ui.briefing.mastery': 'Mastery goals',
  'ui.briefing.mastery.note': 'Not needed to win: for those who want more.',
  'ui.briefing.limit': 'The mission must be won by the end of year {year}.',
  'ui.briefing.history': 'Read the history',
  'ui.briefing.start': 'Start',
  'ui.briefing.none': 'No mission is chosen. Go back and pick one.',

  // ---- history card
  'ui.history.title': 'The history',
  'ui.history.known': 'What is known',
  'ui.history.unsure': 'What is uncertain',
  'ui.history.changed': 'What the game changed',
  'ui.history.notes': 'More about this time',
  'ui.history.sources': 'Sources',
  'ui.history.sources.all':
    'Every work read for the history in the game is listed under "About and sources".',
  'ui.history.none': 'No history has been written for this place yet.',

  // ---- pause menu
  'ui.pause.title': 'Paused',
  'ui.pause.where': '{mission}, {date}',
  'ui.pause.resume': 'Resume',
  'ui.pause.save': 'Save',
  'ui.pause.save.for': 'Keep this game in one of three places',
  'ui.pause.load': 'Load',
  'ui.pause.load.for': 'Go back to a saved game',
  'ui.pause.settings': 'Settings',
  'ui.pause.settings.for': 'Sound, text size, motion',
  'ui.pause.history': 'The history',
  'ui.pause.history.for': 'What is known about this place and time',
  'ui.pause.leave': 'Leave the mission',
  'ui.pause.leave.for': 'The game is saved for you',
  'ui.pause.leave.lost': 'This device cannot keep the game',
  'ui.pause.leave.finished': 'The mission has ended',
  'ui.leave.ask': 'Leave the mission?',
  'ui.leave.saved': 'The game is saved as you leave. "Continue" on the title screen brings you back to it.',
  'ui.leave.notSaved':
    'This device does not let the game keep anything, so this game will be lost if you leave.',
  'ui.leave.finished':
    'This mission has ended, so it is not kept for "Continue". To come back to this town, save it in a place of your own first.',
  'ui.leave.stay': 'Stay',
  'ui.leave.go': 'Leave',

  // ---- saving and loading
  'ui.save.title': 'Save the game',
  'ui.save.intro': 'Choose a place for this game. The game also saves itself at each new season.',
  'ui.load.title': 'Load a game',
  'ui.load.intro': 'Choose a saved game to go back to.',
  'ui.save.slot.auto': 'Automatic save',
  'ui.save.slot.slot1': 'Place 1',
  'ui.save.slot.slot2': 'Place 2',
  'ui.save.slot.slot3': 'Place 3',
  'ui.slot.game': '{date} · {people}',
  'ui.save.empty': 'Empty',
  'ui.save.unreadable': 'Cannot be read',
  'ui.save.when': 'Saved on {when}',
  'ui.save.done': 'Saved in {place}.',
  'ui.save.over.ask': 'Save over the game in {place}?',
  'ui.save.over.text': 'The game that is there now will be replaced.',
  'ui.save.over.yes': 'Save here',
  'ui.load.ask': 'Load the game from {place}?',
  'ui.load.text': 'What you have done since you last saved will be lost.',
  'ui.load.yes': 'Load',
  'ui.file.save': 'Save to a file',
  'ui.file.save.for': 'Writes this game to a file that you can keep anywhere, or carry to another device.',
  'ui.file.saved': 'The file is written.',
  'ui.file.load': 'Load from a file',
  'ui.file.load.for':
    'Opens a game from a file saved by this game. What you have done since you last saved will be lost.',
  'ui.save.why.empty': 'Nothing is saved in this place. Choose another place, or save a game here first.',
  'ui.save.why.damaged':
    'This save is damaged and cannot be read. Load another save, or save over this one to use the place again.',
  'ui.save.why.tooNew':
    'This save was made by a newer version of the game. Update the game, then load it again.',
  'ui.save.why.full':
    'The device has no room left for the save. Free some space on the device, then save again.',
  'ui.save.why.unavailable':
    'This device does not let the game keep anything, so the game cannot be saved. Check that storage is allowed for the game, then try again.',
  'ui.save.why.cancelled': 'No file was chosen, so nothing has changed. Try again when you are ready.',
  'ui.save.why.other': 'That did not work, and nothing has changed. Please try again.',

  // ---- settings
  'ui.settings.title': 'Settings',
  'ui.settings.group.sound': 'Sound',
  'ui.settings.group.play': 'Play',
  'ui.settings.group.comfort': 'Comfort',
  'ui.set.music': 'Music',
  'ui.set.music.for': 'How loud the music is.',
  'ui.set.sound': 'Sounds',
  'ui.set.sound.for': 'How loud the river, the birds and the sounds of your taps are.',
  'ui.set.quieter': '{name}: quieter',
  'ui.set.louder': '{name}: louder',
  'ui.set.volume': '{n}%',
  'ui.set.autoSlow': 'Slow down for decisions',
  'ui.set.autoSlow.for': 'Drops to normal speed when a decision or a serious warning appears.',
  'ui.set.keepAwake': 'Keep the screen on',
  'ui.set.keepAwake.for': 'Stops the phone from dimming while you play.',
  'ui.set.haptics': 'Vibration',
  'ui.set.haptics.for': 'A short buzz when you place, confirm or are refused.',
  'ui.set.largeText': 'Large text',
  'ui.set.largeText.for': 'Makes all writing a fifth larger.',
  'ui.set.reducedMotion': 'Reduced motion',
  'ui.set.reducedMotion.for': 'Less movement on the map, and panels appear without sliding.',
  'ui.install.title': 'Install',
  'ui.install.button': 'Install the game',
  'ui.install.button.for': 'It gets an icon of its own and opens without the browser around it.',
  'ui.install.apple':
    'On an iPhone or iPad, open the Share menu of the browser and choose Add to Home Screen. If you see Open as Web App, leave it switched on. Then tap Add.',
  'ui.install.apple.why':
    'The game then has an icon of its own and fills the screen. It also keeps its saved games. In the browser, Apple clears away those of a website that you have not touched during seven days of browsing.',
  'ui.install.apple.saves':
    'A game that you began in the browser does not come along by itself. Save it to a file first, and open that file in the installed game.',

  // ---- about and sources
  'ui.about.title': 'About and sources',
  'ui.about.game': 'The game',
  'ui.about.game.text':
    'Civilization of the Nile is a game about building a town in ancient Egypt. You settle on the river bank, sow where the flood has been, store grain against lean years and, in time, raise great works.',
  'ui.about.independent':
    'Civilization of the Nile is an independent, free project. It has nothing to do with any other game or publisher, even one with a similar name.',
  'ui.about.free': 'Free and private',
  'ui.about.free.text':
    'The game is free. It has no adverts and nothing to buy. The Android app and the programs for computers never go online. The browser version comes from GitHub, which sees the address of your connection, as every website does. At each visit it asks there whether a newer version has come, and it sends nothing about you or your game. Saved games and settings stay on your device until you move them yourself: to a file, or, from Android 9 on, to a new phone with the transfer that Android offers. Only Safari clears them away, after seven days of browsing without the game, unless you have put it on the Home Screen.',
  'ui.about.licences': 'Licences',
  'ui.about.licences.code':
    'The program is free software under the GNU General Public License, version 3 or any later version (GPL-3.0-or-later).',
  'ui.about.licences.art':
    'The pictures and the writing are under the Creative Commons Attribution-ShareAlike 4.0 International licence (CC BY-SA 4.0).',
  'ui.about.licences.you':
    'You may use, copy, change and share all of it under those terms. The source code and the full licences are at github.com/aninda-studio/CityOfTheNile. If you pass on the pictures or the writing, name the Civilization of the Nile contributors.',
  'ui.about.others': 'Open-source licences',
  'ui.about.others.text':
    'The game contains free software that other people made. Its full licences come with every copy.',
  'ui.about.others.pixi':
    'PixiJS, which draws the map. Copyright (c) 2013-2023 Mathew Groves, Chad Engler. MIT licence.',
  'ui.about.others.pixi.parts':
    'Three small libraries that PixiJS uses: colord, copyright (c) 2020 Vlad Shilov; eventemitter3, copyright (c) 2014 Arnout Kazemier; ismobilejs, copyright (c) 2019 Kai Mallea. MIT licence.',
  'ui.about.others.preact':
    'Preact, which draws the menus and panels. Copyright (c) 2015-present Jason Miller. MIT licence.',
  'ui.about.others.letters':
    'Letters for the game, cut down from Gentium Book and renamed as its licence asks. Copyright (c) 2003-2025 SIL Global. SIL Open Font Licence 1.1.',
  'ui.about.others.androidx':
    'In the Android app: AndroidX, building blocks that many such apps share, with small parts of Guava and JSpecify. Copyright The Android Open Source Project, The Guava Authors, The JSpecify Authors. Apache licence 2.0.',
  'ui.about.others.kotlin':
    'Also in the Android app: Kotlin, the language it is written in, and its libraries. Copyright JetBrains s.r.o. and contributors. Apache licence 2.0.',
  'ui.about.others.electron':
    'In the programs for Windows, macOS and Linux: Electron, which gives the game a window of its own. Copyright (c) Electron contributors, GitHub Inc. MIT licence. The browser engine in it is Chromium, whose many licences come with the program.',
  'ui.about.others.windows':
    'In the two files for Windows: NSIS, which installs or unpacks the game. Copyright (c) 1999-2018 its contributors. zlib/libpng licence. With it come StdUtils, copyright (C) 2004-2018 LoRd_MuldeR, and a part of 7-Zip, copyright (c) 1999-2016 Igor Pavlov and others, both under the GNU Lesser General Public License, and the helper Elevate, copyright (c) 2007 Johannes Passing, MIT licence.',
  'ui.about.others.gradle':
    'Not in the game, only among its source files: the Gradle wrapper, which fetches the tool that builds the Android app. Apache licence 2.0.',
  'ui.about.made': 'How it was made',
  'ui.about.made.text':
    'An AI system, Claude Code, did the work: research, design, program, pictures, sound and these words. The owner of the project asked for the game and decides where it goes. No historian has checked the game yet. Some of the pictures were taken of models built in Blender, a free 3D program. The rest the game draws itself. It also makes its music and most other sounds as you play. Only the animals have voices that people recorded.',
  'ui.about.voices': 'The voices of the animals',
  'ui.about.voices.text':
    'The animals call with the voices of real ones. People recorded them outdoors and put the recordings on iNaturalist for others to use. For the game, single calls were cut out, the wind and the water behind them made quieter, and all of them brought to one loudness. A calf is a cow played higher. The calls as cut are under CC BY-SA 4.0. No person has checked them yet. Two programs that know animals by their voices were asked instead, one for birds and one for beasts. The second was unsure of the cow, did not know the hippopotamus and took the baboon for a dog. Of the donkey there is only the end of a bray, and the jackal was recorded in Bulgaria, for want of a free recording from Egypt.',
  'ui.about.voices.makers': 'Who recorded them',
  'ui.about.voices.one': '{animal}: {by}, {land}, {year}. {licence}. {page}',
  'ui.about.history': 'About the history',
  'ui.about.history.text':
    'The game simplifies, and says where. The great works stand much smaller beside the people than they were: a pyramid 230 metres wide would not fit into a map that holds a whole town. Each mission has a history card: what is known, what is uncertain and what the game changed. The decisions put to you during play are made-up situations, of kinds the sources describe.',
  'ui.about.sources': 'Sources',
  'ui.note.flood': 'The flood',
  'ui.note.floodNames': 'The names of the floods',
  'ui.note.forecast': 'The forecast',
  'ui.note.land': 'The shape of the land',
  'ui.note.homes': 'Homes and rank',
  'ui.note.labour': 'Who built the great works',
  'ui.note.value': 'Worth without coins',
  'ui.note.maat': "Ma'at",
  'ui.note.music': 'The music',

  // ---- end of a mission
  'ui.end.won': 'The mission is won',
  'ui.end.lost': 'The mission is lost',
  'ui.end.years': 'Years taken',
  'ui.end.people': 'People',
  'ui.end.maat': "Ma'at",
  'ui.end.goals': 'What you achieved',
  'ui.end.mastery': 'Mastery goals',
  'ui.end.mastery.note': 'Play on to reach the rest: the best result is kept.',
  'ui.end.goal.done': 'Reached',
  'ui.end.goal.open': 'Not reached',
  'ui.end.goal.failed': 'Can no longer be reached',
  'ui.end.after': 'What came after',
  'ui.end.tips': 'Next time',
  'ui.end.next': 'Next mission',
  'ui.end.playOn': 'Play on',
  'ui.end.again': 'Try again',
  'ui.end.toTitle': 'To the title',
  'ui.tip.food':
    'Food ran out. Sow more fields than you think you need, and add a second food, such as fish, so that one poor harvest is not the end.',
  'ui.tip.reserve':
    'Fill the granary before you take in more people: a town that eats as fast as it harvests has nothing for a lean year.',
  'ui.tip.lowFlood':
    'The last flood was low and left fields dry. Keep some fields on the lowest ground of the basin, far from the river, which even a poor flood reaches.',
  'ui.tip.highFlood':
    'The last flood was high and did damage. Look at the flood lens before you build, and keep homes and stores on the crest of the river bank.',
  'ui.tip.maat.food':
    "Hunger pulled ma'at down. Watch the food chip, and act while it still shows many days.",
  'ui.tip.maat.homes':
    "People without a roof and run-down homes pulled ma'at down. Build homes before newcomers arrive, and keep them above the flood.",
  'ui.tip.maat.gods':
    "A village with no shrine neglects its gods, and ma'at fell. Build one where most homes can reach it.",
  'ui.tip.maat.justice':
    "Unfair treatment pulled ma'at down. Pay the crews of a great work their rations in full, and do not keep the call-up running all year.",
  'ui.tip.maat.burial':
    "From a village up, people expect a cemetery within reach of their homes. Set one on the desert's edge, out of the flood.",
  'ui.tip.maat.order':
    "Damaged buildings left the town in disrepair, and ma'at fell. Keep buildings above the flood: on the bank, or behind a dike.",
  'ui.tip.maat.events':
    "Hard choices pulled ma'at down. Read what each answer to a decision costs before you choose.",
  'ui.tip.maat.watch':
    "Open the ma'at panel now and then: it shows what is pulling the number down while there is still time to mend it.",
  'ui.tip.time': 'Time ran out. Open the goals at the start, and begin with the one that takes longest.',
  'ui.tip.goal':
    'A goal with a year against it was missed. The goals panel shows each limit: plan for the nearest one first.',
  'ui.tip.request':
    'A request went unmet. Requests show in the goals panel with the days left: set the goods aside early.',
  'ui.tip.speed':
    'Slow the game down when the river rises and when the harvest comes in: most trouble starts then.',
  'ui.tip.gentle': 'Try the gentle difficulty: the river is calmer and you start with more in store.',

  // ---- tutorial card
  'ui.tutorial.step': 'Guide: step {n} of {of}',
  'ui.tutorial.next': 'Next',
};
