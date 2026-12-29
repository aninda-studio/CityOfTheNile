// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the card of a living being says: who it is, whose, what it does at this moment and why, and one thing
// that is known of its kind.
//
// `life.doing.<why>` is the sentence for a reason of src/life/whys.ts. A kind, or a group of kinds, may have its
// own (`life.doing.alert.hippos`), and so may an act (`life.doing.browse.reach`; `going` is any way to somewhere
// else). In which order they are looked for: src/ui/game/being-words.ts.
//
// `life.note.<kind>` rests on the sheets in docs/research/life that were read a second time; the works and pages
// stand in src/content/life-notes.ts. tests/unit/content/life.test.ts sees that nothing is missing here.
export const TEXT: Readonly<Record<string, string>> = {
  // ---------------------------------------------------------------- what it is

  'life.kind.man': 'Man',
  'life.kind.worker': 'Workman',
  'life.kind.driver': 'Donkey driver',
  'life.kind.herdsman': 'Herdsman',
  'life.kind.woman': 'Woman',
  'life.kind.workwoman': 'Working woman',
  'life.kind.elder': 'Old man',
  'life.kind.crone': 'Old woman',
  'life.kind.boy': 'Boy',
  'life.kind.girl': 'Girl',
  'life.kind.child': 'Small child',

  // Where the trade says more than the kind.
  'life.title.boatman': 'Boatman',
  'life.title.ferry': 'Ferry',
  'life.title.ferryman': 'Ferryman',
  'life.title.fisher': 'Fisherman',
  'life.title.lookout': 'Look-out',
  'life.title.steersman': 'Steersman',

  'life.kind.skiff': 'Papyrus skiff',
  'life.kind.canoe': 'Paddled boat',
  'life.kind.crescent': 'Great paddled boat',
  'life.kind.boat': 'Rowing boat',
  'life.kind.boat-m7': 'Rowing boat',
  'life.kind.boat-m8': 'Rowing boat',
  'life.kind.ship-m3': 'Cargo boat',
  'life.kind.ship': 'Cargo boat',
  'life.kind.ship-m7': 'Cargo boat',
  'life.kind.ship-m8': 'Cargo boat',

  'life.kind.cow': 'Cow',
  'life.kind.ox': 'Ox',
  'life.kind.calf': 'Calf',
  'life.kind.donkey': 'Donkey',
  'life.kind.foal': 'Donkey foal',
  'life.kind.sheep': 'Sheep',
  'life.kind.ram': 'Ram',
  'life.kind.lamb': 'Lamb',
  'life.kind.goat': 'Goat',
  'life.kind.kid': 'Kid',
  'life.kind.pig': 'Pig',
  'life.kind.piglet': 'Piglet',
  'life.kind.dog': 'Dog',
  'life.kind.cur': 'Short-legged dog',
  'life.kind.hound': 'Hound',
  'life.kind.puppy': 'Puppy',
  'life.kind.cat': 'Cat',
  'life.kind.goose': 'Goose',
  'life.kind.gosling': 'Gosling',
  'life.kind.yardduck': 'Pintail',
  'life.kind.tamecrane': 'Tame crane',
  'life.kind.loft-dove': 'Dove',
  'life.kind.pen-oryx': 'Oryx',
  'life.kind.pen-ibex': 'Ibex',
  'life.kind.pen-gazelle': 'Gazelle',
  'life.kind.monkey': 'Green monkey',
  'life.kind.baboon': 'Baboon',
  'life.kind.horse': 'Horse',

  'life.kind.hippo': 'Hippopotamus',
  'life.kind.hippocalf': 'Hippopotamus calf',
  'life.kind.crocodile': 'Nile crocodile',
  'life.kind.turtle': 'Nile softshell turtle',
  'life.kind.monitor': 'Nile monitor',
  'life.kind.mullet': 'Grey mullet',
  'life.kind.gazelle': 'Dorcas gazelle',
  'life.kind.fawn': 'Gazelle fawn',
  'life.kind.hartebeest': 'Hartebeest',
  'life.kind.oryx': 'Scimitar-horned oryx',
  'life.kind.ibex': 'Nubian ibex',
  'life.kind.barbarysheep': 'Barbary sheep',
  'life.kind.ostrich': 'Ostrich',
  'life.kind.aurochs': 'Aurochs',
  'life.kind.wildass': 'Wild ass',
  'life.kind.jackal': 'Jackal',
  'life.kind.fox': 'Fox',
  'life.kind.hyena': 'Striped hyena',
  'life.kind.hare': 'Hare',
  'life.kind.mongoose': 'Egyptian mongoose',
  'life.kind.junglecat': 'Swamp cat',
  'life.kind.boar': 'Wild pig',
  'life.kind.striped': 'Young wild pig',
  'life.kind.hedgehog': 'Long-eared hedgehog',
  'life.kind.rat': 'Nile grass rat',
  'life.kind.mouse': 'House mouse',
  'life.kind.lizard': 'Striped skink',
  'life.kind.cobra': 'Egyptian cobra',
  'life.kind.bat': 'Fruit bat',
  'life.kind.housebat': 'House bat',

  'life.kind.ibis': 'Sacred ibis',
  'life.kind.glossyibis': 'Glossy ibis',
  'life.kind.hermitibis': 'Northern bald ibis',
  'life.kind.egret': 'Cattle egret',
  'life.kind.littleegret': 'Little egret',
  'life.kind.heron': 'Grey heron',
  'life.kind.nightheron': 'Night heron',
  'life.kind.stork': 'White stork',
  'life.kind.blackstork': 'Black stork',
  'life.kind.saddlebill': 'Saddle-billed stork',
  'life.kind.spoonbill': 'Spoonbill',
  'life.kind.flamingo': 'Flamingo',
  'life.kind.avocet': 'Avocet',
  'life.kind.crane': 'Crane',
  'life.kind.duck': 'Pintail',
  'life.kind.teal': 'Teal',
  'life.kind.coot': 'Coot',
  'life.kind.moorhen': 'Moorhen',
  'life.kind.pelican': 'White pelican',
  'life.kind.cormorant': 'Cormorant',
  'life.kind.wildgoose': 'Wild goose',
  'life.kind.nilegoose': 'Egyptian goose',
  'life.kind.lapwing': 'Spur-winged lapwing',
  'life.kind.northlapwing': 'Northern lapwing',
  'life.kind.plover': 'Egyptian plover',
  'life.kind.wagtail': 'White wagtail',
  'life.kind.yellowwagtail': 'Yellow wagtail',
  'life.kind.lark': 'Crested lark',
  'life.kind.quail': 'Quail',
  'life.kind.sandgrouse': 'Sandgrouse',
  'life.kind.hoopoe': 'Hoopoe',
  'life.kind.dove': 'Dove',
  'life.kind.sparrow': 'House sparrow',
  'life.kind.crow': 'Hooded crow',
  'life.kind.raven': 'Brown-necked raven',
  'life.kind.kite': 'Black kite',
  'life.kind.vulture': 'Egyptian vulture',
  'life.kind.griffon': 'Griffon vulture',
  'life.kind.falcon': 'Falcon',
  'life.kind.swallow': 'Swallow',
  'life.kind.swift': 'Swift',
  'life.kind.beeeater': 'Bee-eater',
  'life.kind.kingfisher': 'Pied kingfisher',
  'life.kind.owl': 'Barn owl',

  // ---------------------------------------------------------------- what it does, and why

  'life.doing.alert': 'Head up: something moved.',
  'life.doing.alert.hippos': 'Listens, with only eyes and ears above the water.',

  'life.doing.aside': 'Makes room.',
  'life.doing.aside.cat': 'Out of the way: a few bounds, and a look back.',
  'life.doing.aside.stock': 'Makes room for the next one.',

  'life.doing.away': 'Leaves for another place.',
  'life.doing.away.sandgrouse': 'Back to the desert. It only came to drink.',

  'life.doing.back': "Rides on the beast's back, where the view is better.",
  'life.doing.back.going': "Off to a seat on a beast's back.",

  'life.doing.bark': 'Barks because the others bark.',

  'life.doing.beg': 'Sits down before one of its people and waits for a scrap.',
  'life.doing.beg.going': 'Somebody is eating. It is on its way there.',

  'life.doing.browse': 'Strips the leaves off a bush.',
  'life.doing.browse.going': 'On the way to a bush.',
  'life.doing.browse.reach': 'Up on its hind legs for the leaves that the others cannot reach.',

  'life.doing.call': 'Calls.',
  'life.doing.call.alert': 'Has heard the clapping.',
  'life.doing.call.calf': 'Calls for its mother.',
  'life.doing.call.clap': 'Claps and calls them in.',
  'life.doing.call.cow': 'Lows.',
  'life.doing.call.donkeys': 'Braying. The next village can hear it.',
  'life.doing.call.flock': 'Bleats, and waits for an answer.',
  'life.doing.call.going': 'Hurries to the man who claps: there will be grain.',
  'life.doing.call.goose.call': 'Cackles. It needs no reason.',
  'life.doing.call.hippos': 'Bellows. One begins, and the others join in.',
  'life.doing.call.hound': 'Barks at whoever pulled its tail.',
  'life.doing.call.kid': 'Calls for its mother.',
  'life.doing.call.lamb': 'Calls for its mother.',
  'life.doing.call.ox': 'Lows.',
  'life.doing.call.pigs': 'Squeals.',
  'life.doing.call.tamecrane': 'Trumpets.',
  'life.doing.call.yard': 'Waits for the man to pour out the grain.',

  'life.doing.chew': 'Lies and chews over what it has eaten.',

  'life.doing.circle': 'Circles and looks down.',
  'life.doing.circle.kite': 'Circles over the houses and looks for scraps.',
  'life.doing.circle.vultures': 'Sails round and watches where the others come down.',

  'life.doing.creep': 'Creeps up on something small.',
  'life.doing.creep.junglecat': 'Creeps through the reeds, belly to the ground.',

  'life.doing.crouch': 'Flat to the ground, waiting for the moment.',
  'life.doing.curl': 'Rolled up, all spines, until it is left alone.',
  'life.doing.dabble': 'Feeds off the bottom, tail in the air.',
  'life.doing.dart': "Darts after something that the beasts' feet have put up.",
  'life.doing.dash': 'A short dash, then dead still.',

  'life.doing.den': 'On the way to its den.',
  'life.doing.den.holed': 'On the way to its hole.',
  'life.doing.den.under': 'Out of sight, until it is time again.',

  'life.doing.dig': 'Digs for something that smells good.',
  'life.doing.dig.dogs': 'Digging. Something is buried here, or will be.',
  'life.doing.dig.hedgehog': 'Digs for beetles.',
  'life.doing.dig.monitor': 'Digs for eggs.',

  'life.doing.dive': 'Under water. It will come up somewhere else.',
  'life.doing.doze': 'Dozes on its feet.',

  'life.doing.drink': 'Drinking.',
  'life.doing.drink.going': 'On the way to drink.',

  'life.doing.drive': 'Walks behind the last of them, so that none is left.',
  'life.doing.drive.driver': 'Walks behind. The donkey knows the way.',
  'life.doing.drive.stand': 'Waits until they are all on the way.',

  'life.doing.eat': 'Eating.',
  'life.doing.eat.bat': 'At the figs and dates, as every night.',
  'life.doing.eat.beeeater': 'Has caught something and eats it.',
  'life.doing.eat.cats': 'Eats what it caught.',
  'life.doing.eat.dogs': 'Has found something to eat.',
  'life.doing.eat.falcon': 'Has caught something and eats it.',
  'life.doing.eat.hedgehog': 'Crunches a beetle.',
  'life.doing.eat.kingfisher': 'Has caught something and eats it.',
  'life.doing.eat.kite': 'Eats on the wing, its head bent to its claws.',
  'life.doing.eat.monkey': 'Takes an onion to pieces.',
  'life.doing.eat.people': 'Eats: bread, and an onion if there is one.',
  'life.doing.eat.prowlers': 'Eats what it found.',
  'life.doing.eat.stock': 'Eats what has been put down for it.',

  'life.doing.face': 'Faces whoever comes. It will not be the first to run.',

  'life.doing.feed': 'On the way to better grazing.',
  'life.doing.feed.lift': 'Shakes out straw and cut reeds for them.',
  'life.doing.feed.people': 'Takes them out to feed.',
  'life.doing.feed.pigs': 'Off to the ash heap. Nobody needs to show it the way.',
  'life.doing.feed.pour': 'Pours out grain for them.',
  'life.doing.feed.stock': 'Eats straw and cut reeds. There is no grass to be had just now.',
  'life.doing.feed.stock.going': 'On the way to its fodder. There is no grass to be had just now.',
  'life.doing.feed.stock.stand': 'Waits until there is room at the fodder.',
  'life.doing.feed.yard': 'On the way out to feed.',

  'life.doing.flee': 'Runs: somebody came too near.',
  'life.doing.flee.crocodile': 'Into the water: somebody came too near.',
  'life.doing.flee.hippos': 'Into the water: somebody came too near.',
  'life.doing.flee.monitor': 'Into the water: somebody came too near.',
  'life.doing.flee.turtle': 'Into the water: somebody came too near.',

  'life.doing.flies': 'Hunts flies on the wing.',
  'life.doing.flies.bat': 'Round and round the tree, looking for a way in.',
  'life.doing.flies.beeeater': 'Sails out after a bee, snaps, and goes back to its twig.',

  'life.doing.float': 'Rests on the water.',
  'life.doing.float.hippos': 'Lies in the water. Eyes, ears and back are out.',
  'life.doing.float.turtle': 'Drifts just under the surface, its snout out like a pipe.',

  'life.doing.fly': 'On the wing to a better place.',
  'life.doing.follow': 'Follows the beast for what its feet put up.',
  'life.doing.form': 'Goes to its form, the hollow where it lies by day.',
  'life.doing.front': 'Flies over the others to the front.',

  'life.doing.gate': 'Waits its turn at the gate.',
  'life.doing.gate.going': 'On the way to the gate.',
  'life.doing.gate.lie': 'Lies before the gate until its man comes out.',
  'life.doing.gate.people': 'Stands by the gate and lets them pass.',
  'life.doing.gate.people.sleep': 'Asleep until the beasts grow loud.',
  'life.doing.gate.chew': 'Chews on. It is not its turn at the gate yet.',
  'life.doing.gate.pigs': 'Waits its turn at the door.',
  'life.doing.gate.yard': 'Waits its turn at the door.',
  'life.doing.gate.sleep': 'Asleep until somebody opens the gate.',

  'life.doing.gather': 'Waits before the door until they are all there.',
  'life.doing.gather.going': 'Out of the door, to wait there for the others.',
  'life.doing.gather.stock': 'Waits until the others are through the gate.',
  'life.doing.glide': 'Out hunting. It takes toads most of all.',
  'life.doing.gnaw': 'Gnaws at something that is not its own.',

  'life.doing.graze': 'Grazing.',
  'life.doing.graze.cattle': 'Winds its tongue round the grass and pulls.',
  'life.doing.graze.going': 'On the way to the grass.',
  'life.doing.graze.hippos': 'Grazes. By sunrise it will be back in the river.',
  'life.doing.graze.hippos.going': 'Ashore, to graze. By sunrise it will be back in the river.',
  'life.doing.graze.nightly': 'Grazes, while nobody is in the fields to chase it off.',
  'life.doing.graze.nightly.going': 'Two steps on, to the next blades.',
  'life.doing.graze.people': 'Takes them out to graze.',
  'life.doing.graze.people.going': 'Takes them out to graze.',
  'life.doing.graze.sheep': 'Head down, where the others graze.',
  'life.doing.graze.young': 'Nibbles at the grass. Milk is better.',

  'life.doing.guard': 'Barks at a wild beast that has come too near.',
  'life.doing.guard.going': 'Runs at a wild beast that has come too near.',

  'life.doing.hang': 'Hangs on the wind over one spot, looking for a mouse.',
  'life.doing.heap': 'Off to sleep in a heap with the others.',

  'life.doing.heel': "At its master's feet, for as long as that takes.",
  'life.doing.heel.going': "At its master's heels.",

  'life.doing.hide': 'In the water until the people have gone.',
  'life.doing.hide.crocodile': 'Has sunk without a ripple.',
  'life.doing.hide.hippos': 'Has gone under. In a few minutes a flat head will come up again.',

  'life.doing.high': 'Out of the water, to higher ground.',

  'life.doing.home': 'At home, beside the door.',
  'life.doing.home.baboon': 'In its yard, until somebody walks it.',
  'life.doing.home.cat': 'Back to its own door.',
  'life.doing.home.cat.alert': 'Indoors, until all is quiet.',
  'life.doing.home.going': 'On the way home.',
  'life.doing.home.people': 'At home.',

  'life.doing.hover': 'Hovers over the water, bill down.',
  'life.doing.howl': 'Howls. Presently the dogs will answer.',
  'life.doing.howl.dogs': 'Barks back at the jackal that howled.',
  'life.doing.lay': 'Lays its eggs in the sand, fifty or sixty of them.',
  'life.doing.leap': 'Leaps, several times in a line, three or four metres at a go.',

  'life.doing.lie': 'Lying down for a while.',
  'life.doing.lie.donkey': 'Lying down, for once.',
  'life.doing.lie.fawn': 'Lies still where its mother left it.',
  'life.doing.lie.hare': 'Flat in its hollow, its ears along its back.',

  'life.doing.listen': 'Has heard something, and listens.',

  'life.doing.look': 'Looks up to see who goes by.',
  'life.doing.look.egret': 'Head up, to see where the beasts are going.',
  'life.doing.look.game': 'Head up between two bites.',
  'life.doing.look.holed': 'Stops, and looks round.',
  'life.doing.look.runners': 'Stands quite still and looks for what moves.',
  'life.doing.look.sparrow': 'Head up between two grains.',

  'life.doing.lurk': 'Lies in wait.',
  'life.doing.lurk.cobra': 'Lies still and waits for a toad.',
  'life.doing.lurk.crocodile': 'Lies in the water like a log.',

  'life.doing.meet': 'Nose to nose with another dog.',
  'life.doing.meet.going': 'Off to see who that other dog is.',

  'life.doing.mind': 'Keeps an eye on the beasts.',
  'life.doing.mind.play': 'Plays, with one eye on the beasts.',

  'life.doing.mother': 'Keeps close to its mother.',
  'life.doing.nurse': 'Lies still for its puppies.',
  'life.doing.pair': 'Keeps close to its mate.',
  'life.doing.pant': 'Out of breath.',
  'life.doing.passage': 'Passes over without coming down.',
  'life.doing.path': 'Runs along the path that it has bitten through the grass.',

  'life.doing.peck': 'Picks up what it finds.',
  'life.doing.peck.crow': 'Picks over whatever people have left lying.',
  'life.doing.peck.dove': 'Picks up seeds, its head nodding.',
  'life.doing.peck.heron': 'Picks at something in the shallows.',
  'life.doing.peck.hoopoe': 'Drives its bill into the earth for grubs.',
  'life.doing.peck.sparrow': 'Picks up grain that nobody has given it.',
  'life.doing.peck.vulture': 'Picks at what others have left.',

  'life.doing.pen': 'Home to the pen for the night.',

  'life.doing.play': 'Skips about, tail up.',
  'life.doing.play.dogs': 'Chases another dog round and round.',
  'life.doing.play.monkey': 'Cannot stay in one place for long.',
  'life.doing.play.people': 'Playing.',
  'life.doing.play.puppy': 'Never at one thing for long.',
  'life.doing.play.puppy.crouch': 'Flat on its belly, and about to spring at a tail.',
  'life.doing.play.puppy.pounce': 'Springs at whatever moves. A tail will do.',
  'life.doing.play.striped': 'Chases the other young ones.',

  'life.doing.plunge': 'Down like a stone, after a fish.',
  'life.doing.pool': 'On the way to another pool.',

  'life.doing.pounce': 'Springs.',
  'life.doing.pounce.fox': 'Springs high and comes down on both forefeet.',

  'life.doing.preen': 'Puts its feathers in order.',
  'life.doing.preen.going': 'On the way to a quiet place, to put its feathers in order.',

  'life.doing.probe': 'Feels for worms and snails in the mud with its bill.',
  'life.doing.probe.going': 'Walks on, bill down.',
  'life.doing.probe.hermitibis': 'Probes the dry ground. The marsh is not for this one.',

  'life.doing.prowl': 'Out hunting.',
  'life.doing.prowl.cat': 'On its round, looking for mice.',
  'life.doing.prowl.fox': 'On its round through the gardens.',
  'life.doing.prowl.hedgehog': 'Out after beetles.',
  'life.doing.prowl.jackal': 'Goes to see what people have thrown out.',
  'life.doing.prowl.junglecat': 'Hunts in the reeds.',
  'life.doing.prowl.mongoose': 'Searches the bank for eggs, mice and snakes.',
  'life.doing.prowl.monitor': 'Looks along the bank for eggs.',

  'life.doing.quarrel': 'Quarrels. Cranes in a yard are always at it.',
  'life.doing.rear': 'Reared up, hood spread: somebody is too near.',

  'life.doing.rest': 'Rests. Most of a day goes that way.',
  'life.doing.rest.going': 'On the way to a place to rest.',
  'life.doing.rest.people': 'Resting.',

  'life.doing.roost': 'Done for the day.',
  'life.doing.roost.doze': 'Asleep on the water.',
  'life.doing.roost.going': 'Done for the day, and on the way to where it sleeps.',
  'life.doing.roost.nightly': 'Done for the night.',
  'life.doing.roost.nightly.going': 'Done for the night, and on the way to where it sleeps.',
  'life.doing.roost.sleep': 'Asleep.',

  'life.doing.root': 'Turns the earth over with its snout.',
  'life.doing.root.going': 'On the way to softer earth.',

  'life.doing.round': 'On its round of the neighbourhood.',

  'life.doing.run': 'Runs a few steps, stops, runs again.',
  'life.doing.run.wagtail': 'Runs after a fly.',
  'life.doing.run.yellowwagtail': 'Runs after a fly.',

  'life.doing.scratch': 'Scratching: fleas.',

  'life.doing.shade': 'Out of the sun.',
  'life.doing.shade.going': 'On the way into the shade.',

  'life.doing.shake': 'Shakes off flies and dust.',
  'life.doing.shoal': 'In a shoal, all heads one way.',

  'life.doing.sit': 'Sits and watches.',
  'life.doing.sit.going': 'On the way to its perch.',

  'life.doing.sleep': 'Asleep.',
  'life.doing.sleep.cat': 'Asleep, as cats mostly are.',
  'life.doing.sleep.dogs': 'Asleep in the dust.',
  'life.doing.sleep.herdsman': 'Asleep where the beasts sleep.',

  'life.doing.sniff': 'Nose to the ground.',
  'life.doing.sniff.dig': 'Digs where it smelled something.',

  'life.doing.soar': 'Rides the rising air without a wingbeat.',
  'life.doing.stab': 'Stabs at an insect.',

  'life.doing.stalk': 'Stands in the shallows and watches the water.',
  'life.doing.stalk.going': 'Wades on, one slow step after another.',
  'life.doing.stalk.heron': 'Stands and lets the fish come to it.',
  'life.doing.stalk.walk': 'Wades slowly, looking for fish.',

  'life.doing.stall': 'Back to its own place.',

  'life.doing.stand': 'Stands, and wants for nothing.',
  'life.doing.stand.game': 'Does nothing, and is in no hurry to end it.',
  'life.doing.stand.going': 'Walks about.',
  'life.doing.stand.young': 'Has stopped short. In a moment it will be off again.',

  'life.doing.stoop': 'Stoops.',
  'life.doing.stoop.falcon': 'Drops on something in the grass.',
  'life.doing.stoop.kite': 'Stoops for a scrap.',

  'life.doing.stranger': 'Barks at somebody who does not live here.',
  'life.doing.stranger.going': 'Keeps out of reach of somebody it does not know.',

  'life.doing.strike': 'Stabs at a fish.',
  'life.doing.strike.cobra': 'Strikes at a toad.',

  'life.doing.stroll': 'Walks about.',
  'life.doing.stroll.baboon': 'Out for a walk with its keeper.',

  'life.doing.strut': 'Walks with the cattle, swaying like a goose.',
  'life.doing.strut.stand': 'Stands among the cattle until they move on.',
  'life.doing.suck': "At its mother's milk.",
  'life.doing.suck.sleep': 'Asleep against its mother.',

  'life.doing.sun': 'Lies in the sun.',
  'life.doing.sun.cobra': 'Warms itself before the hunt.',
  'life.doing.sun.crocodile': 'Basks on the sand.',
  'life.doing.sun.crocodile.swim': 'Comes ashore for the sun.',
  'life.doing.sun.crocodile.going': 'Comes ashore for the sun.',
  'life.doing.sun.gape': 'Basks on the sand, mouth open.',
  'life.doing.sun.going': 'Comes out for the sun.',
  'life.doing.sun.lizard': 'Lies in the sun until it is warm enough to run.',
  'life.doing.sun.mongoose': 'Warms itself in the morning sun.',
  'life.doing.sun.monitor': 'Basks on the bank.',

  'life.doing.swallow': 'Swallows the fish head first.',
  'life.doing.swallow.cobra': 'Swallows. It will not be hungry for a while.',

  'life.doing.sweep': 'Sweeps its bill through the shallows.',
  'life.doing.sweep.avocet': 'Sweeps its bill from side to side through the shallows.',
  'life.doing.sweep.spoonbill': 'Pushes its flat bill through the water like a net.',

  'life.doing.swim': 'Swimming.',
  'life.doing.swim.crocodile': 'Swims, only eyes and nostrils above the water.',
  'life.doing.swim.floaters': 'Paddles along.',

  'life.doing.taste': 'Tastes the air with its tongue.',
  'life.doing.tease': 'Pulls a tail.',
  'life.doing.tower': 'Turns with the others in the rising air, higher and higher, without a wingbeat.',

  'life.doing.under': 'Under water.',
  'life.doing.under.crocodile': 'Under water. It can lie there for two hours.',
  'life.doing.under.hippos': 'On the river bed. It walks there, for it does not swim.',

  'life.doing.wait': 'Waits for the one in front.',
  'life.doing.wait.driver': 'Waits until there is something to load.',

  'life.doing.wall': 'Keeps close to whatever it can hide under.',

  'life.doing.wash': 'Washes.',
  'life.doing.wash.cat': 'Washes behind the ears.',

  'life.doing.watch': 'Head up, and looks round.',
  'life.doing.watch.baboon': 'Its keeper stands, so it sits, and misses nothing.',
  'life.doing.watch.beeeater': 'On its perch, watching the air.',
  'life.doing.watch.cat': 'Sits and sees who goes by.',
  'life.doing.watch.dogs': 'Sits and sees who goes by.',
  'life.doing.watch.game': 'Keeps watch for the others.',
  'life.doing.watch.kingfisher': 'On its perch, watching the water.',
  'life.doing.watch.monkey': 'Looks for something to pull at.',
  'life.doing.watch.perched': 'From up here it sees everything.',

  'life.doing.water': 'At the water.',
  'life.doing.water.going': 'On the way to the river to drink.',
  'life.doing.water.people.going': 'On the way to fetch water.',
  'life.doing.water.stand': 'Waits for a place at the water.',

  'life.doing.yawn': 'Yawns to show its teeth. That is not tiredness.',

  // ---------------------------------------------------------------- what only people do

  'life.doing.baboons': 'Stands still for as long as the baboons like.',
  'life.doing.baboons.going': 'Walks the two baboons, or they walk him.',
  'life.doing.build': 'At work on the building.',
  'life.doing.camp': 'Cannot get home, and stays where it is dry.',
  'life.doing.cross': 'Waits for the ferry.',
  'life.doing.cross.going': 'On the way to the ferry.',
  'life.doing.cross.sit': 'Crosses the river.',
  'life.doing.cutOff': 'Cannot get through: the water has cut the way.',
  'life.doing.dock': 'Lies at the dock for a night or two.',
  'life.doing.doorstep': 'Busy before the door of the house.',
  'life.doing.doorstep.going': 'On the way to the doorstep.',
  'life.doing.downriver': 'On the way north with the stream.',
  'life.doing.downriver.boats': 'Goes north with the stream.',
  'life.doing.downriver.eat': 'Eats while the boat drifts north.',
  'life.doing.downriver.paddle': 'Paddles. The stream does the other half.',
  'life.doing.downriver.paddle-left': 'Paddles. The stream does the other half.',
  'life.doing.downriver.row': 'Rows. The stream does the other half.',
  'life.doing.downriver.ships':
    'Goes north with the stream. The mast is laid down, for the wind is against it.',
  'life.doing.downriver.sit': 'Rests, and lets the stream do the work.',
  'life.doing.downriver.squat': 'Rests, and lets the stream do the work.',
  'life.doing.downriver.stand': 'Looks out for sand under the water.',
  'life.doing.downriver.steer': 'Steers clear of the sandbanks.',
  'life.doing.ferry': 'Rows people across the river.',
  'life.doing.ferry.boats': 'Lies at its landing and waits for people.',
  'life.doing.ferry.boats.going': 'On the way to the other bank.',
  'life.doing.ferry.sit': 'Waits for people who want to cross.',
  'life.doing.ferry.sleep': 'Asleep in the boat.',
  'life.doing.ferry.stand': 'Holds the boat while people step over the bow.',
  'life.doing.ferry.steer': 'Steers. One oar over the stern is enough for that.',
  'life.doing.field': 'On the way to the fields.',
  'life.doing.fish': 'Fishes along the bank.',
  'life.doing.fish.angle': 'Has a line in the water, and waits.',
  'life.doing.fish.boats': 'Held still with the pole while one of the two men fishes.',
  'life.doing.fish.boats.going': 'On the way along the bank to a good place.',
  'life.doing.fish.people.going': 'On the way to the skiff.',
  'life.doing.fish.pole': 'Pushes the skiff along with the pole.',
  'life.doing.fish.spear': 'Stands with the spear, and waits for a fish to come near.',
  'life.doing.fish.squat': 'Sits still: a skiff of papyrus tips easily.',
  'life.doing.fish.staff-still': 'Holds the skiff still with the pole.',
  'life.doing.fish.stand': 'At the landing, beside the skiff.',
  'life.doing.glean': 'Picks up the ears that the reapers dropped.',
  'life.doing.greens': 'Gathers greens and dry sticks to take home.',
  'life.doing.greens.going': 'Looks for greens and dry sticks to take home.',
  'life.doing.hoe': 'Breaks up the soil with a hoe.',
  'life.doing.house': 'Busy in the house.',
  'life.doing.moor': 'Tied up at the bank.',
  'life.doing.moor.boats.hoist': 'The sail goes up. The north wind will do the rest.',
  'life.doing.moor.boats.lower': 'Comes to the bank, and the sail comes down.',
  'life.doing.moor.eat': 'Eats on board.',
  'life.doing.moor.haul': 'Hauls at the ropes of the sail.',
  'life.doing.moor.people': 'Rests on board until it is time to go on.',
  'life.doing.moor.ships': 'Tied up at the bank. Without a north wind it goes no farther.',
  'life.doing.moor.sleep': 'Asleep on board.',
  'life.doing.moor.stand': 'Looks how deep the water is at the bank.',
  'life.doing.moor.steer': 'Keeps the stern clear of the bank.',
  'life.doing.pull': 'Pulls up the flax, root and all.',
  'life.doing.reap': 'Cuts the grain.',
  'life.doing.scoop': 'Fills the jar.',
  'life.doing.sow': 'Sowing.',
  'life.doing.upriver': 'On the way south against the stream.',
  'life.doing.upriver.eat': 'Eats while the boat sails south.',
  'life.doing.upriver.haul': 'Hauls at the ropes of the sail.',
  'life.doing.upriver.paddle': 'Paddles against the stream.',
  'life.doing.upriver.paddle-left': 'Paddles against the stream.',
  'life.doing.upriver.ships': 'Goes south under sail. The north wind is stronger than the stream.',
  'life.doing.upriver.sit': 'Rests, and lets the wind do the work.',
  'life.doing.upriver.squat': 'Rests, and lets the wind do the work.',
  'life.doing.upriver.stand': 'Looks out for sand under the water.',
  'life.doing.upriver.steer': 'Steers. The wind comes from behind.',
  'life.doing.waterHome': 'Carries the full jar home.',

  'life.doing.work': 'At work.',
  'life.doing.work.bake': 'Sees to the loaves in the oven.',
  'life.doing.work.blow': 'Blows up the fire.',
  'life.doing.work.bundle': 'Ties up bundles.',
  'life.doing.work.carry': 'Carries a load.',
  'life.doing.work.chisel': 'Works the stone with chisel and mallet.',
  'life.doing.work.count': 'Counts.',
  'life.doing.work.going': 'On the way to work.',
  'life.doing.work.grind': 'Grinds grain on the stone.',
  'life.doing.work.hammer': 'Hammers.',
  'life.doing.work.head': 'Carries a load on the head.',
  'life.doing.work.hoe': 'Breaks up the soil with a hoe.',
  'life.doing.work.knead': 'Kneads the dough.',
  'life.doing.work.lay': 'Lays bricks.',
  'life.doing.work.lift': 'Lifts.',
  'life.doing.work.mould': 'Moulds bricks.',
  'life.doing.work.mourn': 'Mourns the dead.',
  'life.doing.work.offer': 'Lays down an offering.',
  'life.doing.work.pluck': 'Picks.',
  'life.doing.work.polish': 'Rubs the stone smooth.',
  'life.doing.work.pound': 'Pounds the grain in the mortar.',
  'life.doing.work.pour': 'Pours.',
  'life.doing.work.pray': 'Prays.',
  'life.doing.work.pull': 'Pulls on the rope.',
  'life.doing.work.saw': 'Saws.',
  'life.doing.work.scoop': 'Fills a jar.',
  'life.doing.work.shoulder': 'Carries a load on the shoulder.',
  'life.doing.work.sieve': 'Sieves the grain.',
  'life.doing.work.sit': 'Sits at the work.',
  'life.doing.work.spin': 'Spins thread.',
  'life.doing.work.squat': 'Squats at the work.',
  'life.doing.work.stir': 'Stirs.',
  'life.doing.work.stool': 'Sits at the work.',
  'life.doing.work.talk': 'Talks it over.',
  'life.doing.work.teach': 'Teaches.',
  'life.doing.work.turn': 'Turns the pot on the wheel.',
  'life.doing.work.watch': 'Keeps watch.',
  'life.doing.work.weave': 'Weaves.',
  'life.doing.work.write': 'Writes: so many sacks, so many jars.',
  'life.doing.work.yoke': 'Carries two loads on a yoke.',

  // ---------------------------------------------------------------- whose it is, where it lives and with whom

  'life.line.alone': 'Alone.',
  'life.line.baboons': 'One of a pair kept at {place}.',
  'life.line.baboons.man': 'Walks the two baboons of {place}.',
  'life.line.band': 'One of a band of {n}.',
  'life.line.bats': 'One of {n} from the same roost.',
  'life.line.belongs': 'Belongs to {place}.',
  'life.line.bitch': 'Has {n} puppies there.',
  'life.line.bitch.one': 'Has one puppy there.',
  'life.line.calls': 'Calls at {place}.',
  'life.line.cat': 'Lives at {place}, by its own choice.',
  'life.line.crew': 'One of the crew of a boat that calls at {place}.',
  'life.line.dog': 'Lives at {place}.',
  'life.line.driver': 'Brought {n} donkeys here this morning, and takes them home before dark.',
  'life.line.driver.one': 'Brought a donkey here this morning, and takes it home before dark.',
  'life.line.egrets': 'One of {n} that go with the herd.',
  'life.line.egrets.one': 'Goes with the herd.',
  'life.line.flock': 'One of a flock of {n}.',
  'life.line.herd': 'One of {n} from the pasture.',
  'life.line.herd.boy': 'Goes along with the herdsman and fetches back what strays.',
  'life.line.herd.dog': "The herdsman's dog. It drives nothing; it keeps him company.",
  'life.line.herd.man': 'Minds {n} beasts from the pasture.',
  'life.line.herd.man.one': 'Minds one beast from the pasture.',
  'life.line.herd.one': 'From the pasture.',
  'life.line.home': 'Lives in {place}.',
  'life.line.hound': 'One of {n} hounds of {place}.',
  'life.line.hound.one': 'The hound of {place}.',
  'life.line.hunts': 'Hunts alone.',
  'life.line.keeper.goose': 'Minds the {n} geese of {place}.',
  'life.line.keeper.goose.one': 'Minds the one goose of {place}.',
  'life.line.keeper.tamecrane': 'Minds the {n} cranes of {place}.',
  'life.line.keeper.tamecrane.one': 'Minds the one crane of {place}.',
  'life.line.lives': 'Lives alone.',
  'life.line.monkey': 'Belongs to {place}. It came from the far south.',
  'life.line.pair': 'One of a pair.',
  'life.line.passage': 'One of {n} on passage.',
  'life.line.passage.one': 'On passage, and alone.',
  'life.line.pen': 'One of {n} in the pen beside {place}.',
  'life.line.pen.one': 'Alone in the pen beside {place}.',
  'life.line.pool': 'One of {n} in this pool.',
  'life.line.pool.one': 'The only one in this pool.',
  'life.line.post': 'One of {n} tied to pegs beside {place}.',
  'life.line.post.one': 'Tied to a peg beside {place}.',
  'life.line.puppy': 'One of {n}, born this winter.',
  'life.line.puppy.one': 'Born this winter, the only one left.',
  'life.line.sail': 'One of {n} that sail together.',
  'life.line.shoal': 'One of a shoal.',
  'life.line.small': 'Its hole is never more than a few steps away.',
  'life.line.stall': 'One of {n} kept at {place}.',
  'life.line.stall.one': 'Kept at {place}.',
  'life.line.waters': 'One of {n} in these waters.',
  'life.line.waters.one': 'The only one in these waters.',
  'life.line.work': 'Works at {place}.',
  'life.line.work.fields': 'Works in the fields.',
  'life.line.yard': 'One of {n} from the yard of {place}.',
  'life.line.yard.one': 'From the yard of {place}.',
  'life.line.young': 'One of {n} behind the same mother.',
  'life.line.young.one': 'Goes wherever its mother goes.',

  // Places, as they stand inside a sentence.
  'life.place.house': 'a house',
  'life.place.granary': 'the granary',
  'life.place.fishery': 'the fishing wharf',
  'life.place.garden': 'the garden',
  'life.place.pasture': 'the pasture',
  'life.place.dateGrove': 'the date grove',
  'life.place.huntersCamp': "the hunters' camp",
  'life.place.bakery': 'the bakery',
  'life.place.well': 'the well',
  'life.place.nilometer': 'the nilometer',
  'life.place.shaduf': 'the shaduf',
  'life.place.reedCutter': "the reed cutter's yard",
  'life.place.brickyard': 'the brickyard',
  'life.place.woodcutter': "the woodcutter's yard",
  'life.place.quarry': 'the quarry',
  'life.place.potter': "the potter's yard",
  'life.place.weaver': "the weaver's house",
  'life.place.papyrusMaker': "the papyrus maker's yard",
  'life.place.coppersmith': "the coppersmith's yard",
  'life.place.goldsmith': "the goldsmith's house",
  'life.place.storehouse': 'the storehouse',
  'life.place.market': 'the market',
  'life.place.dock': 'the dock',
  'life.place.ferry': 'the ferry',
  'life.place.townCentre': 'the town centre',
  'life.place.scribes': "the scribes' office",
  'life.place.school': 'the school of scribes',
  'life.place.court': 'the court',
  'life.place.physician': "the physician's house",
  'life.place.guardPost': 'the guard post',
  'life.place.expeditionOffice': 'the expedition office',
  'life.place.shrine': 'the shrine',
  'life.place.temple': 'the temple',
  'life.place.cemetery': 'the cemetery',
  'life.place.mastaba': 'the mastaba',
  'life.place.whiteWalls': 'the White Walls',
  'life.place.stepPyramid': 'the step pyramid',
  'life.place.pyramid': 'the pyramid',
  'life.place.sunTemple': 'the sun temple',
  'life.place.greatTemple': 'the great temple',
  'life.place.rockTomb': 'the rock-cut tomb',
  'life.place.obelisks': 'the obelisks',
  'life.house.2': 'a house of two',
  'life.house.3': 'a house of three',
  'life.house.4': 'a house of four',
  'life.house.5': 'a house of five',
  'life.house.6': 'a house of six',
  'life.house.7': 'a house of seven',
  'life.house.8': 'a house of eight',
  'life.house.9': 'a house of nine',
  'life.house.10': 'a house of ten',
  'life.house.11': 'a house of eleven',
  'life.house.12': 'a house of twelve',
  'life.house.13': 'a house of thirteen',
  'life.house.14': 'a house of fourteen',
  'life.house.15': 'a house of fifteen',
  'life.house.16': 'a house of sixteen',

  'life.n.2': 'two',
  'life.n.3': 'three',
  'life.n.4': 'four',
  'life.n.5': 'five',
  'life.n.6': 'six',
  'life.n.7': 'seven',
  'life.n.8': 'eight',
  'life.n.9': 'nine',
  'life.n.10': 'ten',
  'life.n.11': 'eleven',
  'life.n.12': 'twelve',

  // ---------------------------------------------------------------- its age

  'life.age': 'In its {nth} year.',
  'life.age.month': 'In its {nth} month.',
  'life.age.old': 'In its {nth} year, which is old for one of these.',
  'life.nth.1': 'first',
  'life.nth.2': 'second',
  'life.nth.3': 'third',
  'life.nth.4': 'fourth',
  'life.nth.5': 'fifth',
  'life.nth.6': 'sixth',
  'life.nth.7': 'seventh',
  'life.nth.8': 'eighth',
  'life.nth.9': 'ninth',
  'life.nth.10': 'tenth',
  'life.nth.11': 'eleventh',
  'life.nth.12': 'twelfth',
  'life.nth.13': 'thirteenth',
  'life.nth.14': 'fourteenth',
  'life.nth.15': 'fifteenth',
  'life.nth.16': 'sixteenth',
  'life.nth.17': 'seventeenth',
  'life.nth.18': 'eighteenth',
  'life.nth.19': 'nineteenth',
  'life.nth.20': 'twentieth',

  // ---------------------------------------------------------------- what is particular about this one

  'life.temper.bold.wild': 'Lets people come nearer than the others do.',
  'life.temper.bold.wild.one': 'Lets people come nearer than most of its kind do.',
  'life.temper.bold.wild.two': 'The bolder of the two when people come by.',
  'life.temper.shy.wild': 'The first of them to take fright.',
  'life.temper.shy.wild.one': 'Shyer than most of its kind.',
  'life.temper.shy.wild.two': 'The first of the two to take fright.',
  'life.temper.bold.band': 'The first to set out when they move on.',
  'life.temper.bold.band.two': 'The first of the two to set out.',
  'life.temper.lively.flock': 'The first up when they all take wing.',
  'life.temper.lively.flock.two': 'The first of the two on the wing.',
  'life.temper.lazy.flock': 'Usually the last to arrive.',
  'life.temper.lazy.flock.two': 'Usually the second to arrive.',
  'life.temper.lively.wing': 'Quicker on the wing than the others.',
  'life.temper.lively.wing.two': 'The quicker of the two on the wing.',
  'life.temper.gate.first': 'Always among the first through the gate.',
  'life.temper.lively.herd': 'Often still on its feet when the others lie down.',
  'life.temper.lazy.herd': 'The first to lie down, and for long.',
  'life.temper.bold.home': 'Nothing that goes by is worth lifting its head for.',
  'life.temper.shy.home': 'Lifts its head at every step in the lane.',
  'life.temper.bold.crane': 'Starts more quarrels than any of the others.',
  'life.temper.bold.crane.two': 'The one of the two that starts the quarrels.',
  'life.temper.bold.dog': 'Never far when somebody eats.',
  'life.temper.lively.dog': 'Seldom at home by day.',
  'life.temper.lazy.dog': 'Sleeps through most of the day.',
  'life.temper.lively.cat': 'Hunts most of the night.',
  'life.temper.lazy.cat': 'Would rather sit on the doorstep than hunt.',

  // ---------------------------------------------------------------- one thing that is known of its kind

  'life.where.yard': 'House and yard',
  'life.where.pasture': 'Pasture',
  'life.where.lanes': 'Lanes, roofs and fields',
  'life.where.river': 'River and reeds',
  'life.where.desert': 'Desert and its edge',

  'life.source': 'Source: {works}.',
  'life.note.ibis':
    "The marshes are thought to have been full of them. From the ages shown here one bone has come to light, a burnt one, at Tell el-Dab'a in the Delta.",
  'life.note.glossyibis':
    "Its picture is the written sign gem. Nine of its bones were found at Elephantine in the far south and fourteen at Tell el-Dab'a in the Delta.",
  'life.note.hermitibis':
    "Painters drew it from life until the end of the pyramid age. Khnumhotep's painter, c. 1900 BC, gave it a white body and red wings, as if he had never seen one.",
  'life.note.egret':
    'In his painted marsh, c. 1350 BC, Nebamun holds up three live decoys. They are taken for cattle egrets.',
  'life.note.littleegret':
    "Four of its bones lay at Tell el-Dab'a in the Delta. It fishes alone at the water's edge; the egret that walks with the cattle is another kind.",
  'life.note.heron':
    "Fowlers tied a live heron beside their net, so that the ducks would think the place safe. The trick is carved in tombs of every age, Ti's among them.",
  'life.note.nightheron':
    'In the tomb of Baqet at Beni Hasan, c. 2000 BC, it has its name written beside it. By day four or five can sit in one acacia unseen.',
  'life.note.stork':
    'Two in every three bird bones at Elephantine, on the southern border, come from storks. People ate them there, and no picture shows it.',
  'life.note.blackstork':
    "At Elephantine its bones are nearly as many as the white stork's, so it was once commoner than it is now.",
  'life.note.saddlebill':
    'It walks in rows on combs and knife handles made before c. 3100 BC. The last picture drawn from life is from early in the 4th Dynasty, and then the bird is gone.',
  'life.note.spoonbill':
    "It pushes its bill before it through the shallows like a net. A few of its bones lay at Elephantine and at Tell el-Dab'a, the two ends of the country.",
  'life.note.flamingo':
    "Rows of flamingos run round painted pots of c. 3500 BC. At Tell el-Dab'a in the Delta forty-three of its bones were found.",
  'life.note.pelican':
    'In the temple of King Niuserre, 5th Dynasty, tame pelicans stand with the priests, and one sits on its nest.',
  'life.note.cormorant':
    'The workmen of Amarna ate it, c. 1350 BC: no other bird is so common in their refuse.',
  'life.note.crane':
    'It must run with spread wings to rise. So a crane whose bill is tied down to its neck stays on the ground, and that is how cranes walk among the bearers at Deir el-Bahari, c. 1470 BC.',
  'life.note.wildgoose':
    'A painted panel from Meidum, c. 2600 BC, shows three kinds of wild goose so exactly that each can be named.',
  'life.note.nilegoose':
    "In Nebamun's marsh, c. 1350 BC, it stands at the prow of the boat with its beak open.",
  'life.note.duck':
    'No duck was netted more gladly. Pintail drakes lie in the net painted for Khnumhotep at Beni Hasan, c. 1900 BC.',
  'life.note.teal':
    "The excavators of Tell el-Dab'a in the Delta counted some 1,370 bones of ducks. The teal is among the smallest of them and leaves the water in one jump.",
  'life.note.coot': "It falls into the net with the ducks. At Tell el-Dab'a 233 of its bones were found.",
  'life.note.moorhen':
    'Three of its bones were found at Merimde, one of the first farming villages at the edge of the Delta.',
  'life.note.lapwing':
    'When somebody comes it goes up, wheels about and screams until every other bird has been told. A naturalist on the Nile wrote that down in 1864.',
  'life.note.northlapwing':
    'With raised wings it is the written sign for the common people. On the mace head of King Scorpion, c. 3100 BC, lapwings hang by the neck.',
  'life.note.plover':
    'No ancient picture or bone of it is known. It lived on the bare sand banks, buried its eggs and wetted the sand over them; today it is gone from Egypt.',
  'life.note.avocet':
    "Tied by the wings, avocets hang in bunches from the roof beam of the fowlers' hut in the tomb of Djehutihotep, c. 1850 BC.",
  'life.note.kingfisher':
    'The carvers of the 5th Dynasty already had both moments: the bird that hovers and the bird that falls.',
  'life.note.hoopoe':
    "Children hold it by the wings on the walls of Mereruka's tomb, c. 2300 BC. Four centuries later one sits in Khnumhotep's painted acacia, true to life.",
  'life.note.dove': 'Doves were paid as tax by the cage, c. 1450 BC. One cage held 110.',
  'life.note.sparrow':
    'Its picture is the sign for small and for bad. Whoever has seen it in ripe corn knows why.',
  'life.note.swallow':
    "The painters of Baqet's tomb, c. 2000 BC, tell five kinds apart, among them the one with the red belly that stays all year.",
  'life.note.swift':
    'No ancient bone or picture of it has been found, yet in 1872 it was "very abundant" in Egypt. It comes down only to its nest and to sleep.',
  'life.note.wagtail': "In Nebamun's marsh, c. 1350 BC, a cat has a wagtail in its claws.",
  'life.note.yellowwagtail':
    "One kind stays all year, in the fields rather than at the water's edge. Others only pass: in mid-April they go north in large flocks, an ornithologist wrote in 1872.",
  'life.note.quail':
    'Some five men hold a fine net over the stubble while about ten quail fly up. The carving is of the 6th Dynasty.',
  'life.note.crow':
    'A naturalist on the Nile saw one crow drive three griffon vultures off a carcass, and wrote it down in 1864.',
  'life.note.raven':
    'In 1872 it still nested on the pyramids every year. It keeps to the desert side and is not found in the Delta.',
  'life.note.kite':
    'Two kites on a heap of fish walk at each other, lift a foot with open claws, then jump and kick. Somebody had watched that closely for the tomb of Niankhkhnum and Khnumhotep, 5th Dynasty.',
  'life.note.vulture':
    'Day after day it cleared the offal round the villages and then went to a sand bank to drink. So it was in 1872.',
  'life.note.griffon': 'The sign for mother is a vulture, and in some pictures at least it is this one.',
  'life.note.falcon':
    "The holy falcon of the pictures is no single bird: lanner, peregrine, hobby and Eleonora's falcon all went into it.",
  'life.note.owl':
    'Its picture writes the sound m. The bird itself sits in temples, in tombs and in the thick trees by the village, and lives on mice.',
  'life.note.beeeater':
    'One bone of a bee-eater lay in a desert camp of c. 3000 BC. At Deir el-Bahari the bird is painted too, but there it sits in the land of Punt.',
  'life.note.lark':
    'Two of its bones were found at Merimde, one of the first farming villages. On the road it runs ahead of whoever comes until it is nearly trodden on.',
  'life.note.sandgrouse':
    'It lives in the desert and comes to the river early and towards sunset to drink. In the tomb of Baqet, c. 2000 BC, it has its name beside it.',
  'life.note.cow':
    'The herdsman carries the calf on his back, and its mother walks close behind with her head up: a tomb at Meir, c. 1950 BC.',
  'life.note.ox':
    'Of 150 cattle painted between c. 2450 BC and c. 1840 BC, 125 have long horns, 5 short ones and 20 none at all. Those without horns never pull a plough.',
  'life.note.calf':
    'In the tomb of Ptahhotep, c. 2350 BC, tethered calves strain at their ropes toward their mothers.',
  'life.note.donkey':
    'One of them lies on its back with all four legs in the air, in the middle of a drove painted c. 1900 BC.',
  'life.note.foal':
    'In a painted drove at Beni Hasan, c. 2000 BC, one foal has lain down while the others walk on.',
  'life.note.sheep': 'The flocks of one great estate of the pyramid age were counted. The sheep came to 974.',
  'life.note.ram':
    'The old kind has level corkscrew horns and a mane at the throat. From c. 1900 BC rams with curled horns walk beside it; one painted flock has three of each.',
  'life.note.lamb':
    'An almanac that farmers on the Nile used in 1878 has two days for the lambs: 10 February and 25 August.',
  'life.note.goat': 'Where men fell a tree the goats come for the leaves. The pyramid age has carved it.',
  'life.note.kid':
    'Carried in the arms, or on the shoulder of a man who leads a calf: so two painters at Beni Hasan show it, c. 2000 BC and c. 1900 BC.',
  'life.note.pig':
    'Its bones are hardly to be found in the towns of the pyramid builders. A mayor of c. 1500 BC owned 1,500.',
  'life.note.piglet':
    'In the villages of our own day a sow has two litters a year, in March and in October, five to eight at a time.',
  'life.note.dog':
    'The herdsman sleeps with his crook in his hand. His dog, at his feet, sleeps too. Both are on a wall of the pyramid age.',
  'life.note.cur':
    'Seven small figures of it survive from the 12th Dynasty: short legs, a curly tail, drooping ears. It was the common dog of house and village.',
  'life.note.hound':
    'Hounds had names. Two that are known: Breath-of-life-of-Senbi, c. 1960 BC, and Ebony, c. 1470 BC.',
  'life.note.puppy': 'A carving of the pyramid age has puppies in it. Their ears hang.',
  'life.note.cat':
    'A male, a female and four kittens lay in one pit at Hierakonpolis, from before the kings. The kittens were born out of season, and a cat does that only when people feed it.',
  'life.note.goose':
    'One flies up out of the flock, and the man hooks it by the neck with his crook. The ten others walk on. So it is painted at Beni Hasan, c. 2000 BC.',
  'life.note.gosling':
    'Downy young that cannot fly yet walk with the geese in four tombs of the pyramid age.',
  'life.note.yardduck':
    'As far as is known nobody bred ducks. They were netted wild in the marsh and fattened in the yard.',
  'life.note.tamecrane':
    "In Mereruka's tomb, c. 2300 BC, a man pours grain from a basket for some twenty cranes. They have a yard of their own; geese and ducks are fed next door.",
  'life.note.monkey':
    "From the pyramid age on painters put it under its lady's chair, where it pulls an onion to pieces or empties a basket. Monkeys came from the south, and only great houses had one.",
  'life.note.baboon':
    'A keeper walks two of them through the market on leashes, and the male has a boy by the leg who was reaching into a fruit basket. That was carved in the 5th Dynasty.',
  'life.note.pen-oryx':
    "Gazelle, ibex, addax and oryx wear broad rope collars and eat from box mangers, like cattle. So they stand in Mereruka's tomb, c. 2300 BC.",
  'life.note.pen-ibex':
    "When it was led out to be shown, one man held it by the horns and muzzle and another pushed from behind. So it is carved in Mereruka's tomb, c. 2300 BC.",
  'life.note.pen-gazelle':
    'Two gazelles come home from the desert in two baskets on one yoke, in the tomb of Ptahhotep, c. 2350 BC.',
  'life.note.hippo':
    '"The hippopotamus hath devoured the rest": so a school text of c. 1250 BC tells what became of the farmer\'s corn.',
  'life.note.hippocalf':
    'Three young hippos lay in graves of the great at Hierakonpolis, from before the kings. One had been tied above the ankle and struggled until its leg broke; it was kept until the bone had healed.',
  'life.note.crocodile':
    '"May he come as a sightless one!" So ran the spell against the crocodile, spoken when cattle had to ford.',
  'life.note.turtle':
    'It was eaten in the early villages of the Faiyum. Later, slate palettes were cut in its shape.',
  'life.note.monitor':
    "Two of them rob a crocodile's nest together: one draws the mother off, the other goes in for the eggs.",
  'life.note.mullet':
    'It jumps over the net. So the men who draw it hold the edge of the net high out of the water.',
  'life.note.gazelle':
    "Curled up like a dog, its head on its flank, one lies asleep in a hollow in Qenamun's tomb, c. 1420 BC.",
  'life.note.fawn':
    'Twenty minutes after its birth it can stand. Then it lies hidden, and its mother watches from afar and prances about to draw danger off.',
  'life.note.hartebeest':
    'Three of them stand in a pen on the mace head of King Narmer, c. 3100 BC. Taken young, it grows tame.',
  'life.note.oryx':
    "In Mereruka's tomb, c. 2300 BC, a hound springs on an oryx from behind and a second oryx looks back as it flees.",
  'life.note.ibex':
    'It came down to the Nile to drink, and stood on the bluffs above the river until about 1900.',
  'life.note.barbarysheep':
    'When danger comes it stands stock-still and passes for rock. At Hierakonpolis, before the kings, a few were eaten and up to three were kept.',
  'life.note.ostrich':
    'Its eggshell lay in the first villages of the Faiyum. At Hierakonpolis, before the kings, somebody scratched hunting scenes into such shells.',
  'life.note.aurochs':
    'News of wild cattle reached the king, c. 1390 BC. He sailed all night, had the herd fenced in and counted 170.',
  'life.note.wildass':
    'The wild ass lasted in Egypt until c. 1100 BC. Two lay at Hierakonpolis, from before the kings, probably caught in a wadi near by.',
  'life.note.jackal':
    'The jackal of Egypt is now classed as a small wolf. It sleeps by day in old tombs and comes down to the gardens at sunset.',
  'life.note.fox': "The painters' favourite moment: a fox sniffs at a young beast that is just being born.",
  'life.note.hyena':
    "Men push food into hyenas that are held or tied: Mereruka's tomb, c. 2300 BC. Why, nobody knows.",
  'life.note.hare':
    "In Qenamun's tomb, c. 1420 BC, one lies flat in its hollow with its ears along its back.",
  'life.note.hedgehog':
    "The hunt goes by, and a hedgehog comes out of its hillock with a grasshopper or a cricket in its mouth. It is in Ptahhotep's tomb, c. 2350 BC.",
  'life.note.mongoose':
    "It climbs a papyrus stem toward a nest, a man pulls it back by the tail, and two kingfishers dive at it. All this goes on in Mereruka's marsh, c. 2300 BC.",
  'life.note.junglecat':
    'Yellow-brown, with a ringed tail, it sits on a papyrus stem in a painting of c. 1900 BC.',
  'life.note.boar':
    'No bones of wild boar are known in Egypt from before farming, so these may be farm pigs gone wild. They lived in the reed beds of the Delta and the Faiyum until about 1900.',
  'life.note.striped': 'Only the young are striped. The dark bristles come later.',
  'life.note.rat':
    'At Kahun, c. 1850 BC, nearly every room had its corners tunnelled by rats, and the people stuffed the holes with stones and rubbish. Of which kind, nobody knows.',
  'life.note.mouse': "Against mice, c. 1500 BC: smear everything with cat's fat.",
  'life.note.lizard':
    '"The most common lizard in the Nile valley", a zoologist called it in 1898. Boys at Edfu had caught sixty in two hours.',
  'life.note.cobra':
    'It hunts toads most of all and as a rule lets people be. From about November until the warmth of spring it lies half stiff under the ground.',
  'life.note.bat':
    "The painter of Baqet's tomb, c. 2000 BC, set a large bat and a small one among the birds, each with its name.",
  'life.note.housebat':
    'In the warm tombs the bats are awake all winter. Disturbed by day, they pour out into the sun, fly about a little and find their way back.',
};
