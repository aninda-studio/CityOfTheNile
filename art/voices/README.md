# The voices of the animals

Every voice in the game is a real animal of that kind, recorded out of doors by somebody who was there.
Nothing is imitated with oscillators: a real call is right by definition, and a player who knows the bird
hears that it is the bird.

| File | What it is |
|---|---|
| `voices.json` | the list: 40 voices, the pieces of the recordings they are cut from, and for all 61 recordings the species, who identified it, who recorded it, the day, the country, the licence, the page and the file's fingerprint |
| `make.py` | fetches the recordings, cuts, cleans and packs them, draws them, checks them |
| `listen.py` | lets two trained programs name what they hear |
| `../../public/art/voices/` | the finished voices: one small MP3 file for each kind, 0.67 MB in all |
| `../../src/audio/calls.json` | where in its file each call begins, how long it lasts, both in seconds, and its middle tone in kilohertz, by which the game knows how soon the air swallows it |
| `../../src/content/recordings.json` | the credits that the game shows |

The recordings themselves are not kept here; `make.py fetch` gets them again and compares the fingerprints.

## Where they come from

All are from [iNaturalist](https://www.inaturalist.org), where people put up what they met outdoors, with
place, day and sound, and others say which species it is. Only recordings whose makers allow every use were
taken: CC0 1.0 (7), CC BY 4.0 (50) and CC BY-SA 4.0 (4). The cut and cleaned files are, like all art of the
game, CC BY-SA 4.0; each maker is named in the game.

- 48 of the 61 have an identification that others agreed with; 3 have only the maker's own; 10 are kept
  beasts (cow, sheep, goat, donkey, pig, dog, cat), named by the maker.
- The archive's search also returns neighbours of the species that was asked for. Five of the first choices
  were such neighbours (a sandhill crane, a snow goose, a chacma baboon, two southern lapwings) and one was
  under the wrong name (a yellow wagtail as a white one). So the species of each recording is read from its
  own record, not from the search, and stands in the list.

## What was changed

One call at a time was cut out; the steady noise of the place (wind, water, traffic) was pressed down by at
most 12 dB, less where a dense call would have suffered; what lies below and above the call's own range was
taken away; the beginning and the end were made soft; all were brought to one loudness. Pitch and speed
were not touched here. In the game the same recording is played a little higher or lower for one animal than
for another, and clearly higher for a calf, a kid or a lamb.

## How sure we are

Nobody has listened to these files yet: they were chosen by their records, looked at as sound pictures
(`make.py look`) and named by two trained programs (`listen.py`, on 25 December 2026).

- **Birds** (BirdNET 2.4): it names the right species first for 52 of 56 calls. The other four: two of three
  hoopoe calls come second after the collared dove, and both calls of the brown-necked raven second after the
  Cape crow; the raven was recorded in Egypt.
- **Beasts, frogs, the cricket** (YAMNet): surely right for goat, sheep, dog, cat, pig, frog, toad, cricket
  and the jackal's howl. A baboon's bark is a dog's bark to it.
- **Weak:** the cow (it wavers between cattle and a lion), the donkey (only the last three seconds of a
  bray) and the hippopotamus (it does not know one).

Not quite the animal of ancient Egypt:

- *Jackal*: a golden jackal from Bulgaria. The jackal of Egypt has been counted as a species of its own, the
  African golden wolf, since 2015; no free recording of it was found.
- *Kestrel, hoopoe, frog, toad, lapwing* and others were recorded in other countries than Egypt, where the
  same species lives.
- *Goose*: greylag geese, the kind that was kept in Egypt too; the white-fronted goose in flight borrows them.

No free recording was found, so these stay silent in the game: monkey, hyena, crocodile, gazelle and the other
desert game, the sacred ibis, the spoonbill, the Egyptian plover, the pelican, the cormorant, the vultures and the
yellow wagtail. Storks have no voice. The evidence has a lion that roars in some nights and is not seen; without a
recording the game leaves it out.

## Archives that cannot be used

xeno-canto (its robots.txt shuts out programs like the ones that made this), the Animal Sound Archive in Berlin
(beasts under a non-commercial licence), the Borror Laboratory (all rights reserved), BigSoundBank (its
sounds are CC0, but it asks programs not to fetch them; a person may).
