# Sound: engineer's notes

Music, background and effects are made in code with the Web Audio API (the browser's built-in sound
system). The voices of the animals are recordings of real ones, the only sound files of the game
(`art/voices/README.md` says whose, from where and how sure we are of each). The code is in
`src/audio/`; the app uses only `createAudio()` from `src/audio/index.ts`, which gives the
`AudioEngine` of `src/app/contract.ts`.

## An evocation, not a reconstruction

No melody of ancient Egypt survives: there is no notation, and nobody knows what was played. The
music here is an evocation. It uses the kinds of instrument that tomb paintings and finds show
(harp and lute, end-blown flute, frame drum, sistrum) and five-note scales without semitone
steps, chosen because any two of their notes sound well together whatever chance picks. It
claims nothing about how Egyptian music sounded. The About screen says so.

## What is where

| File | What it does |
| --- | --- |
| `index.ts` | `createAudio()`: waits for the first touch, keeps time, goes quiet when the app is put away |
| `soundscape.ts` | Joins the four layers, their volumes, the room echo and the guard on any audio context |
| `phrases.ts` | The composer: scales, calls and answers, rests. Makes no sound; fully tested |
| `mood.ts` | From the scene's dials to the music's mood and the background's levels. Makes no sound; tested |
| `throttle.ts` | Which simulation effect has which sound, and the limit on sounds at once. Tested |
| `music.ts` | Gives the composer's notes to the instruments, a little ahead of time |
| `voices.ts` | The four instruments: plucked string, flute, frame drum, sistrum |
| `background.ts` | River, wind, reeds, work |
| `calls.ts`, `calls.json` | Plays one call of one animal; where each call lies in its file |
| `air.ts` | What the air does to a voice on its way. Tested against the standard ISO 9613-1 |
| `effects.ts` | One sound for each `SoundId` |
| `kit.ts` | The building blocks: a tone, a hiss of filtered noise, loudness shapes that cannot click |
| `dice.ts` | Chance with its own seed, apart from the simulation's |

Which animal calls, and when, is not decided here but in the living town: `src/life/voices.ts`.

`dev-audio.html` with `src/dev/audio-page.ts` is a page to hear everything and move the dials.
`scripts/dev/check-audio.mjs` measures it (see below).

## The music

- It is written one **exchange** at a time: a short call that ends off the key note, a rest, an
  answer that keeps the call's rhythm but moves, mirrors or reverses its line and comes home to
  the key note, then a long rest. Rests are always at least a third of an exchange.
- About one call in three is an earlier call come back slightly changed; the rest are new. The
  composer's chance never runs out, so the music never repeats exactly. In play the seed comes
  from the clock.
- Strings usually call; the flute or other strings answer. Low strings, the frame drum and the
  sistrum join by chance, more or less often with the mood.

| | Scale (semitones above the key note) | Key note | Beats a minute | Character |
| --- | --- | --- | --- | --- |
| Flood | 0 2 5 7 10 | D | 50 | wide steps, few notes, mostly flute |
| Growing | 0 2 4 7 9 | A | 62 | higher, lighter, small steps |
| Harvest | 0 2 5 7 9 | G | 72 | most notes, the drum most of the time, less bright |
| The five extra days | 0 2 4 7 9 | G | 58 | feast days: the sistrum most often |
| Low ma'at (any season) | 0 3 5 7 10 | a tone lower | 16 % slower | see below |

Ma'at from 70 up leaves the season as it is. From 70 down to 20 the music thins and darkens
steadily: fewer notes, longer rests, the high end cut off lower, drum and sistrum rarer and then
gone, a little quieter and slower. Below about 37 it moves to the dark scale, a tone lower.

## The background

Four standing layers of filtered noise that slow waves keep moving (river, ripple, wind, reeds),
plus work strewn by chance. No birds: an animal is heard only when one is there.

- The river grows louder and fuller with the `flood` dial (4 to 5 dB between low water and the
  peak for the background as a whole).
- Work (mallet, chisel, grindstone) starts at closeness 0.3, is full at 0.9, and stops when the
  game is paused or a menu is shown.
- On the menus the river is quieter and the music steps back a little.

## The voices of the animals

An animal is heard when it is in view and does what makes its kind call (`animals.md`, decision 15).

- **Real recordings, not imitations.** The first version made its birds from sine tones. A call built that
  way is at best like a bird; a recorded one is the bird, and whoever knows it hears that. 40 voices,
  91 calls, 0.67 MB, cut from 61 recordings under free licences.
- **Three ways to be heard.** With a movement (a donkey lifts its head and brays: the voice comes a quarter
  of a second later, when the mouth is open); of its own accord (birds, whose beaks are too small to be
  seen, at the hours and in the months of their kind, now and then with an answer from the flock); out of
  the ground (frogs, toads, crickets, which nobody sees: frogs start together and stop together).
- **The ear** stands above the middle of the picture, a hundred metres high at zoom 1, nearer the closer the
  player looks. A voice grows weaker with distance and duller too, because the air swallows high tones first
  (`air.ts`). So a wagtail is heard to 56 m, a sparrow to 73 m, a kite to 320 m, a donkey and a crane
  over a kilometre. From beyond the edge of the picture nothing is heard. It comes from the side on which
  the animal stands.
- **Quiet and never a loop.** Measured over five minutes in three towns, three seasons and three distances
  there are from less than one to eleven calls a minute, and the silence between them is of every length: over
  nine days one in five was shorter than half the average, one in six longer than one and a half times it. A
  voice just heard is rare for a minute; no two calls of a kind follow each other. A hot noon silences the
  birds, except the kite.
- **A faster town is no noisier.** At three times the speed three times as many heads go up in a minute, and each
  of them has a voice. So the ear measures how fast the town runs, and of three heads only one is heard, as chance
  will have it. In twelve listenings of five minutes there were 235 occasions at the calm speed and 274 at three
  times the speed; before this rule there were 352.
- **Each its own.** A big animal is a little deeper than a small one, always by the same amount, and calves,
  kids and lambs are clearly higher.
- **Files.** Each kind has one small file, fetched when somebody of that kind calls for the first time and
  kept after the first start, so that the game stays whole without a network. A call whose file is not there
  within 0.4 s is left out.

How loud each kind is at one metre and how often one animal calls are guesses, marked as such in the code. When and
where it calls is from the sheets.

## The engine

- **Nothing before the first touch.** `createAudio()` touches nothing. `unlock()` makes the
  audio context; every other call before it only remembers its values. Where there is no Web
  Audio (the unit tests) every call is a quiet no-op.
- **Volumes** follow the sliders within about a fifth of a second, never as a jump. The slider
  value is squared, because the ear judges loudness by ratio. `sound` governs effects,
  background and animals alike. A layer at volume 0 is not made at all.
- **Scene changes** are taken up four times a second at most (so `setScene` may be called on
  every frame) and are heard over about five seconds. The composer reads the mood at the start
  of each exchange, so a new season is in the notes within one exchange.
- **Putting the app away:** a 60 ms fade, then the audio clock is stopped; coming back starts
  it and fades in over 0.4 s. The music carries on from the note it had reached.
- **No clicks:** every sound starts from nothing and dies away to under a thousandth before
  its source stops.
- **Too many at once:** each sound has a least gap between two starts (0.9 s for a harvest, so a
  dozen fields reaped on one day give one sound) and no more than four sounds may start within
  0.4 s. Won and lost are always heard, and the music steps back under them for three seconds.
- **The guard:** the last node leaves everything under half of full scale exactly as it is and
  bends higher peaks over so that they can never reach full scale and crackle.

Simulation effects with no sound: `arrivals` and `declined` (too frequent), `floodPeak` and
`floodEnd` (the river itself tells them). `stage` uses `built`; `monument` uses `goal`.

## Measured

`node scripts/dev/check-audio.mjs` opens the test page in headless Chromium, renders 20 seconds
of each scene, every effect and every call into memory with the game's own code, and checks the
numbers. It exits with an error if any limit is broken. Run of 25 December 2026, sliders at full, three
renderings of each scene with different music. Levels are in dB below full scale (dB; 0 would be
the loudest a device can play). "Loudest" is the loudest 0.4 s of a scene or 0.1 s of an effect.

| Scene (all layers) | Peak | Loudness | Loudest | Quietest 2 s | Under 250 Hz | 250 Hz to 4 kHz | Over 4 kHz |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Flood, at its peak | 0.274 | -31.8 | -22.9 | -41.5 | 21 % | 79 % | 0 % |
| Growing | 0.377 | -32.6 | -20.8 | -49.5 | 23 % | 77 % | 0 % |
| Harvest | 0.338 | -30.5 | -20.0 | -48.4 | 28 % | 71 % | 0 % |
| Growing, ma'at 10 | 0.210 | -33.9 | -24.5 | -48.8 | 16 % | 83 % | 0 % |
| Menu | 0.229 | -34.0 | -23.4 | -51.5 | 13 % | 87 % | 0 % |

| Layer alone | Flood | Growing | Harvest |
| --- | --- | --- | --- |
| Music, loudness | -32.5 | -32.8 | -30.7 |
| Background, loudness | -39.1 | -44.2 | -42.8 |
| Background, share over 4 kHz | 1 % | 2 % | 2 % |

Seen from close by, work lifts the harvest background from -42.8 to -41.5.

| Effect | Peak | Loudest 0.1 s | Under 250 Hz | 250 Hz to 4 kHz | Over 4 kHz | Length |
| --- | --- | --- | --- | --- | --- | --- |
| tap | 0.308 | -24.4 | 0 % | 100 % | 0 % | 0.38 s |
| open | 0.295 | -20.5 | 0 % | 99 % | 1 % | 0.55 s |
| close | 0.306 | -20.2 | 0 % | 99 % | 1 % | 0.55 s |
| place | 0.356 | -21.5 | 29 % | 71 % | 0 % | 0.52 s |
| paint | 0.289 | -24.5 | 0 % | 86 % | 14 % | 0.46 s |
| refuse | 0.304 | -19.1 | 0 % | 100 % | 0 % | 0.69 s |
| demolish | 0.326 | -20.5 | 25 % | 68 % | 7 % | 0.62 s |
| built | 0.368 | -17.3 | 0 % | 100 % | 0 % | 1.01 s |
| upgrade | 0.395 | -17.9 | 0 % | 100 % | 0 % | 0.87 s |
| harvest | 0.272 | -19.3 | 0 % | 99 % | 1 % | 0.98 s |
| flood | 0.317 | -18.4 | 64 % | 33 % | 3 % | 1.38 s |
| card | 0.262 | -18.6 | 0 % | 100 % | 0 % | 0.93 s |
| goal | 0.319 | -18.9 | 0 % | 100 % | 0 % | 1.07 s |
| won | 0.471 | -14.9 | 14 % | 86 % | 0 % | 3.32 s |
| lost | 0.397 | -16.7 | 15 % | 85 % | 0 % | 3.09 s |
| alert | 0.305 | -18.5 | 0 % | 100 % | 0 % | 0.63 s |

Length is the time until the sound, with its echo, has fallen below a three-hundredth of full
scale for good.

| Calls of the animals (91) | Lowest | Highest |
| --- | --- | --- |
| Loudest 0.1 s of a call that arrives with 60 dB | -29.0 (kite) | -19.8 (cow) |
| The same from as far as it can be heard, above the background of that octave | 3 dB (flamingo in the flood) | 27 dB (hippopotamus) |
| 20 seconds with twelve calls, against the same without | 1.1 dB louder (harvest) | 1.7 dB louder (growing) |

What the numbers say:

- **No clipping.** The highest peak of any scene or single effect is 0.471 (limit 0.9), so the
  guard is never touched in ordinary play. In the worst case that could be arranged (the harvest
  from close by with place, demolish, built, goal and six large animals on the same instant three times
  over, then won, lost and flood together) the peak is 0.819: there the guard is at work, as intended.
- **The animals sit between effects and music.** To the ear all recordings are equally loud; the plain
  power in the table differs because the ear hears deep tones less well. No call begins or ends in the middle
  of a sound (the first and last hundredth of a second lie at least 30 dB under the loudest tenth), so the
  browser finds every call at its place in the file.
- **Music quieter than effects.** The music's loudness is -30.7 dB in its loudest season; every
  effect's loudest tenth of a second is between -24.5 and -14.9 dB, so 6 to 16 dB above it. The
  music's own loudest moments (-20 to -23 dB) do reach the level of the two softest effects, tap
  and paint, which are soft on purpose because they are heard so often. With the default
  settings (music 0.6, sound 0.8) the music is a further 5 dB down against the effects.
- **Background very low.** 6.6 to 12.8 dB under the music, and it never stops: the quietest two
  seconds of any scene are at -51.5 dB.
- **Nothing shrill.** Whole scenes have under 1 % of their energy above 4 kHz; the most for any
  effect is 14 % (paint, a brush stroke).
- **Heard on a phone.** A phone's speaker plays little below about 250 Hz. Every effect has at
  least a third of its energy above that (the first versions of place, refuse and demolish had
  almost none and were rebuilt), and the drum was given an overtone for the same reason.
- **Changes are eased.** With the background alone, going from low water to the flood's peak
  raised the level by 4.2 dB spread over about five seconds (0.9 dB in the first second);
  turning the volume from full to a third was complete within two seconds; the largest jump
  between two samples in the whole take was under 0.05.
- **Cost.** A full scene renders 36 to 41 times faster than it plays on the build machine, so
  it takes under 3 % of one processor core there; at most 17 sources sound together in a scene.
  Three choices bought most of that: the echo works on one channel and is 0.9 s long, moving
  filters are recalculated every 3 ms instead of every sample, and notes are handed to the audio
  clock only 1.2 s ahead, so few nodes exist at once. No per-sample code runs on the main thread.

## Not checked

- **Nobody has listened to it**, neither to the music nor to the recordings. All tuning was by measurement
  in a headless browser; the recordings were chosen by their records, looked at as sound pictures and named by
  two trained programs. The numbers show that it is quiet, balanced, free of clipping and not shrill; they
  cannot show that it is pleasant. Someone should listen on a real phone, through its speaker and through
  earphones, before release, and adjust the levels at the head of `music.ts`, `background.ts`
  and `effects.ts`.
- The live engine was checked in desktop Chromium only (no audio before the first touch; clock
  running after it, stopped when put away, running again on return). It has not been run in an
  Android WebView.
- The cost on a phone was not measured; the figure above is from a server processor.

## Requests to other packages

- **App shell:** call `audio.unlock()` from the first touch (calling it on every touch is
  harmless), `audio.suspend()` and `audio.resume()` when the page is hidden and shown, and
  `audio.setVolumes` whenever the settings change. Pass each `Session.onFx` effect to
  `audio.fx`.
- **Play screen:** call `audio.setScene` whenever the season, flood, zoom or ma'at changes;
  every frame is fine.
- **Living town:** the renderer's `hear(seconds)` gives the calls of the next moment; the play screen asks for
  them on every frame while `audio.listening` is true and hands each to `audio.call`.
