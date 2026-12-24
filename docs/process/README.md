# How this project was made

This game was designed, researched, written and tested by an AI system (Claude Code) working without supervision at the repository owner's request, between 23 and 24 December 2026. One coordinating session wrote the design and the shared code contracts, then handed out work to groups of AI agents, each with a written brief and its own files, and checked and joined their results.

`workflows/` holds the scripts that handed out the work, kept for transparency. Each script lists its agents, their briefs and the order they ran in. They are records, not part of the game, and they refer to paths on the machine the work ran on.

| Script | What it did |
|---|---|
| `nile-build-2.js` | First build wave: the simulation core, the map renderer and the art, as thirteen packages, then two joining passes |
| `nile-build-3.js` | Second build wave: the app and its screens, a test player, the eight missions, sound, then one joining pass |
| `nile-research-3a.js` | Finished two history documents from the notes of interrupted researchers |
| `nile-research-3b.js` | Finished the remaining research, fact-checked every document and wrote the synthesis |

The engineers' own notes, including where they departed from the design and why, are in `docs/design/notes/`.

Limits worth knowing: the work was cut off three times by a usage limit and resumed from files; no human reviewed the result before publication; history in the game rests on the documents in `docs/research/`, each of which ends with a log of what was fact-checked.
