# How this project was made

This game was researched, designed, written and tested by an AI system (Claude Code) at the request of the repository's owner, from 23 December 2026. The pictures, the sound and the texts are its work too, except the voices of animals, which are recordings by others (named in [`THIRD-PARTY-NOTICES.md`](../../THIRD-PARTY-NOTICES.md)).

For the first two days it worked without supervision. The owner's first message said to build the game, decide everything and publish it here. One coordinating session wrote the design and the shared contracts between the parts of the program, handed out the work to groups of AI agents, each with a written brief and its own files, checked what came back and joined it together.

Since 25 December 2026 the owner has said where the game goes. The orders of that day, in the owner's words, open the notes that carry them out: pictures that look real and rest on credible sources ([`pictures.md`](../design/notes/pictures.md)), a town that lives like real Egyptians in a nature that behaves ([`living-town.md`](../design/notes/living-town.md)) and nothing that looks made by a machine ([`hand-made.md`](../design/notes/hand-made.md)). The AI system still decides how that is done. Each piece of work now comes as a pull request, which says what was finished, what failed and what was decided.

## The order of the work

1. **Looking first.** Four videos of the reference playlist were reviewed (`docs/research/01-playlist-review.md`), and comparable games, in five documents (`docs/research/genre/`). Eight documents on Egypt along the Nile were researched (`docs/research/egypt/`). A sample of the claims in each of these fourteen was then checked, where possible against other sources, and each ends with a log of that check. The sheets written since 25 December for the pictures and the people (`docs/research/visual/`, `docs/research/life/`) name their sources and mark what is a guess. They are not in that list: somebody who had not written them opened the sources of each a second time, and what changed stands at its end. Only the two on scribes have had no such reading.
2. **Design.** The game was designed from the findings (`docs/design/`). When the research was complete it contradicted parts of the design, and the design gave way: the shape of the valley was redrawn, soil that wears out was dropped, several missions were corrected. The rulings up to 25 December are in `docs/design/notes/designer-rulings.md`; the later ones open the three notes named above.
3. **Building.** The rules, the map, the drawings, the sound, the screens, the missions and the Android app were built as separate packages, each with its own tests.
4. **A check of the history.** Every statement of fact shown to a player was compared with the research: 686 statements, of which 193 were changed (`docs/design/notes/history-check.md`). On 27 and 28 December the research itself was read a second time, against works that were opened instead of encyclopaedia pages and memory, and 113 more sentences changed (`docs/design/notes/history-check-second-reading.md`).
5. **Playing and measuring**, then **independent reviews**. Six were planned, each through one lens. Two are on record, one of the Android app and its privacy and one of the history, and what they found was fixed or answered (`docs/design/notes/designer-rulings.md`, `review-fixes-shell.md`, `review-fixes-ui.md`).
6. **Pictures from models.** Until then everything on the map was drawn by the program, as flat shapes. Now what stands on the map is built in Blender, a free 3D program, and photographed (`art/README.md`). Each model follows a sheet of evidence written first (`docs/research/visual/`). By 2 January 2027 every building, great work, tree and yard on the map had such a picture, 1,900 in all, and the graphics chip painted land, river and flood. The first small drawings in menus and on buttons are still the old ones.
7. **A town that lives.** People of every rank, beasts and birds of each age and boats with their crews were given bodies, homes, hours and reasons (`docs/design/notes/living-town.md`, `animals.md`, `boats.md`). What they do follows sheets of evidence too (`docs/research/life/`). Fresh reviewers, AI systems themselves, judged each part twice at most; what they left open is named in the notes.

## The scripts

`workflows/` holds the scripts that handed out the work up to the reviews (steps 1 to 5), kept so that anyone can see how it was done. Each lists its agents, their briefs and the order they ran in. They are records, not part of the game, and they name folders on the machine the work ran on.

| Script | What it did |
|---|---|
| `nile-build-2.js` | First building wave: the rules, the map and the drawings, in eleven packages, then two joining passes |
| `nile-research-3a.js`, `nile-research-3b.js` | Finished the research, checked every document against other sources and wrote the synthesis |
| `nile-build-3.js` | Began the second building wave: the app around the game, a test player, the sound |
| `nile-build-4.js` | Redrew the land after the research, then built the play screen, the panels, the menus and the first missions |
| `nile-ground-4b.js` | Painted the redrawn land, had a second pair of eyes judge it and put right what it found |
| `nile-integrate-4c.js` | Tied up the loose ends between the screens and the rules |
| `nile-missions-4f.js` | Missions 5 to 8 and the three valleys for free building |
| `nile-early-4h.js`, `nile-early-4i.js` | Gave the first village, of about 4500 BC, things of its own time in place of later ones |
| `nile-accuracy-4g.js` | The check of the history |
| `nile-rules-4d.js` | The loose ends of the rules, and every mission proven winnable again |
| `nile-play-4e.js` | A play-through by touch, measurements, the Android build and the pictures |
| `nile-review-5s.js` | Six independent reviews, of which two are on record, the fixes, the public documents and a last joining pass |

Two earlier scripts, for the first research and for five competing designs, were lost with the machine they ran on; their results are in `docs/`.

The engineers' own notes, including where they departed from the design and why, are in `docs/design/notes/`.

## Limits worth knowing

- **No specialist has checked it.** The first test builds were published before any person had reviewed them. The missions were won by a test player that follows rules, not by a person. Nothing here records that anyone has played the game to the end, listened to its sound with a trained ear or used it with a screen reader.
- **The history rests on the documents in `docs/research/`.** Much of what could be opened was encyclopaedias, museum pages and other secondary writing; some standard books were recalled, not re-read. Where that is so, the documents say it. A specialist's eye would be welcome.
- **The videos were studied, not watched.** The agents read the full captions of all four and looked at 321 still pictures from them. They heard no sound, saw no movement and did not play the reference game (`docs/research/01-playlist-review.md`, section 12).
- **The work was interrupted.** The account's usage limits stopped it several times from 23 December 2026 on, for hours at a time. Each time it went on from what was saved here.

State of this page: 2 January 2027.
