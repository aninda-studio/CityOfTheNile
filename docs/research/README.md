# Research for Civilization of the Nile

This folder holds the research behind the game: a critical review of the reference playlist, a review of comparable games, and the history of Egypt along the Nile. Start with the [synthesis](00-synthesis.md). The research documents are the authority for every statement of history in the game.

**Status on 24 December 2026: research phase complete.** All fourteen documents have been drafted and fact-checked. The playlist review was checked against the analysts' notes and the caption transcripts, with one web request; the other thirteen were checked against web sources.

## How the research was done

Research agents drafted each document from open sources. On 23 and 24 December 2026 independent agents checked the weightiest claims, where possible against sources the draft had not used, and corrected the text. Each document ends with a "Verification log" that lists every claim checked, the verdict and the source used. The limits are real: some sources refused or failed automated reading (the logs record, for example, Wikipedia's programming interface answering "too many requests" and the W3C page for the accessibility guidelines refusing the request) and were not retried; much of the Egypt material comes from Wikipedia or from standard works recalled from memory; and passages that could not be checked remain marked "(unverified)" or "not found". Only a sample of claims was checked in each document, so an unmarked statement is likely, not certain.

## Index

Words are counted with `wc -w` (which also counts table rules). "Sources" counts the numbered sources opened for the document; standard works relied on from memory are listed separately inside each document. "Corrected" counts the rows of the verification log whose verdict records a correction; rows marked softened or uncertain are not counted.

| Document | What it covers | Words | Sources | Fact-check: claims checked, corrected |
|---|---|---|---|---|
| [00-synthesis.md](00-synthesis.md) | What the research means for the design: lessons, pillars, requirements, missions, numbers for balance, risks, the name | 3,967 | The 14 documents below | Not separately checked; it adds no new fact |
| [01-playlist-review.md](01-playlist-review.md) | The four videos of "Harappa: Indus Valley City Builder Playthroughs": mechanics, interface, pacing, history, lessons | 6,784 | 14 | 25, 5 |
| [genre/01-historical-city-builders.md](genre/01-historical-city-builders.md) | Caesar III, Pharaoh, Zeus, Emperor, Children of the Nile and their successors; Egypt-themed builders | 8,671 | 48 | 24, 8 |
| [genre/02-anno-series.md](genre/02-anno-series.md) | The Anno series from 1602 to 117, including its 2026 Nile expansion | 10,252 | 76 | 42, 15 |
| [genre/03-civilization-and-4x.md](genre/03-civilization-and-4x.md) | Civilization I to VII and relatives; Egypt in those games; the trade mark in the name | 8,994 | 59 | 34, 10 |
| [genre/04-modern-builders.md](genre/04-modern-builders.md) | City-builders, colony sims and survival builders since 2014; what shipped in 2025 and 2026 | 4,634 | 17 | 10, 2 |
| [genre/05-mobile-builders-and-touch-ux.md](genre/05-mobile-builders-and-touch-ux.md) | Phone builders, free-to-play patterns, open-source games on F-Droid, touch interface rules and 20 requirements | 5,127 | 19 | 12, 1 |
| [egypt/01-nile-geography-and-flood.md](egypt/01-nile-geography-and-flood.md) | The river, the flood and its heights, basin irrigation, the calendar, crops and yields | 7,607 | 20 | 15, 3 |
| [egypt/02-origins-to-old-kingdom.md](egypt/02-origins-to-old-kingdom.md) | First farmers to the end of the Old Kingdom, c. 6000 to 2055 BC | 11,173 | 26 | 15, 3 |
| [egypt/03-middle-and-new-kingdom.md](egypt/03-middle-and-new-kingdom.md) | Middle Kingdom, Second Intermediate Period and New Kingdom, c. 2055 to 1069 BC | 13,289 | 40 | 12, 3 |
| [egypt/04-late-ptolemaic-roman.md](egypt/04-late-ptolemaic-roman.md) | Third Intermediate Period to Roman Egypt, c. 1069 BC to AD 395 | 5,192 | 20 | 7, 3 |
| [egypt/05-economy-labour-technology-trade.md](egypt/05-economy-labour-technology-trade.md) | Economy without coins, labour duty, crafts, tools, transport, trade and expeditions | 7,892 | 21 | 14, 3 |
| [egypt/06-society-religion-daily-life.md](egypt/06-society-religion-daily-life.md) | Society, kingship, law, administration, religion, festivals, daily life, respectful representation | 9,274 | 25 | 13, 3 |
| [egypt/07-monuments-and-construction.md](egypt/07-monuments-and-construction.md) | Tombs, pyramids, temples and obelisks, and how they were built | 7,647 | 21 | 14, 3 |
| [egypt/08-sites-gazetteer-and-pitfalls.md](egypt/08-sites-gazetteer-and-pitfalls.md) | Sites for a campaign, a proposed mission arc, authentic names, myths to avoid | 9,530 | 29 | 12, 3 |
| **Total, documents 01 to egypt/08** | | **116,066** | **435** | **249, 65** |

Working notes, not separately fact-checked:

- `playlist/`: one analyst note for each of the four videos and one on the game's public context (46,131 words in all). The playlist review is built on them.
- `tech-decisions.md`: what the game is built with and why (694 words).

## Conventions

- The playlist was reviewed from its public details, the auto-generated captions (machine-made subtitles) and sampled still frames of each video. Audio and motion were not assessed, and nobody played the game. No video frames, transcripts or store screenshots are published here.
- Quotations are kept to 25 words or fewer. Individual commenters are not named.
- Ancient dates are approximate and are given as BC, with "c." where approximate.
- Where sources or documents disagree, both positions are shown; the synthesis lists the disagreements that still need a decision.

All text in this folder is licensed CC BY-SA 4.0 (see `LICENSES/`).
