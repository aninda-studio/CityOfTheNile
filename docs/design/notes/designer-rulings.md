# Designer's rulings after the research

24 December 2026. These rulings come from the research documents in `docs/research/egypt/` and override the earlier design text where they differ. Whoever integrates or balances the core applies the first section; mission authors apply the second.

## The flood (document 1, section "A yearly flood number")

- The yearly peak is drawn with **mean 15 cubits, standard deviation 1.4** (the long Cairo record) and a **correlation of 0.4 with the year before**, so that good and lean years come in runs. Formula: `peak = mean + r * (last - mean) + spread * sqrt(1 - r*r) * difficultySpread * normal()`, with `r = K.floodPersistence = 0.4` (a new constant), clamped as before. A mission's scripted peaks still take precedence. The forecast must still contain the true peak.
- Missions use `flood: { mean: 15, spread: 1.4 }` unless their story needs otherwise (the lean years).
- Pliny's scale names the bands, and the interface may quote it: 12 cubits famine, 13 hunger, 14 gladness, 15 freedom from worry, 16 delight; 18 the highest he knew. Text keys: `flood.band.12` to `flood.band.16`, `flood.band.high` (17 and over), `flood.band.low` (under 12).
- Consequence for the land: an ordinary year (15) should water most of the black land but leave the highest fields dry, so that canals earn their keep; a "delight" year (16) waters nearly all of it; 17 and over reaches the mounds and the foot of the low desert and damages what stands too low. Tune map heights to this, not the other way round.

## Missions

| Mission | Ruling |
|---|---|
| 1, farming village | Fish first, crops second: the first farming villages lived mainly on fish, with crops adding food that can be stored. No mud brick, no metal, no named gods; homes stay reed huts |
| 2, Nekhen | No writing and no named ruler yet. Well evidenced: the brewery, the oval ceremonial court, the leaders' cemetery |
| 3, White Walls | The founding of Memphis rests on later tradition: tell it as tradition. Date from the research (it suggests c. 3100 BC) |
| 4, Saqqara | The Step Pyramid grew in stages from a mastaba. Imhotep is credited with it; that he designed it is not proven |
| 5, Giza | Dated c. 2570 BC, inside Khufu's reign. No Sphinx, no later pyramids. The workers' town is inferred from the later one |
| 6, lean years | Poor floods are one strain among several; the loosening of central rule is the story. The town stands on its own granaries |
| 7, Faiyum | Set under Senusret II, c. 1880 BC, with the planned town Hetep-Senusret (Lahun). Egyptian names, not the later Greek ones. Dikes, sluices and the area gained are game design |
| 8, Waset | No shaduf (first shown c. 1346 to 1334 BC) and none of the later temples. Goals follow the record: the terraced temple, then the obelisks |

The shaduf is therefore offered in free building only.

## Things no mission shows

Horses and chariots before c. 1550 BC; camels; coins; iron tools; wheeled carts for haulage; slaves building monuments; the pulley; glass before the New Kingdom; bronze as the everyday metal before the Middle Kingdom.
