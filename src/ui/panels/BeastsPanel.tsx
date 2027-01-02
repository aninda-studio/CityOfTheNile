// SPDX-License-Identifier: GPL-3.0-or-later
//
// "Beasts and birds": a line for every kind that lives in this valley, by where one comes upon it. A line stays
// empty until the player has tapped on one of them; then its name stands there, and a tap on the name shows what is
// known of it and from which work. Nothing in the game says that the list exists, and nothing is won by filling it.
import { useState } from 'preact/hooks';
import { ageOf } from '../../life/ages';
import { linesOf } from '../../life/beasts/valley';
import { noteOn } from '../game/being-words';
import { t } from '../game/text';
import { Glyph } from '../icons';
import { Sheet } from '../sheet';
import type { PanelProps } from './index';
import './panels.css';

export function BeastsPanel({ services, close }: PanelProps) {
  const [open, setOpen] = useState('');
  const mission = services.session.ctx()?.mission;
  if (!mission) return null;
  const places = linesOf(ageOf(mission.yearBC), services.met.has);
  return (
    <Sheet title={t('play.panel.beasts')} onClose={close} name="panel-beasts">
      <p class="p-text">{t('play.beasts.how')}</p>
      {places.map(({ place, lines }) => (
        <section key={place} class="p-beasts-part" data-place={place}>
          <h3 class="block-title">{t(`life.where.${place}`)}</h3>
          <ul class="p-beasts">
            {lines.map(({ kind, written }) =>
              written ? (
                <Written
                  key={kind}
                  kind={kind}
                  open={open === kind}
                  toggle={() => setOpen(open === kind ? '' : kind)}
                />
              ) : (
                <li key={kind} class="p-beasts-line p-beasts-blank" aria-hidden="true" />
              ),
            )}
          </ul>
        </section>
      ))}
    </Sheet>
  );
}

function Written({ kind, open, toggle }: { kind: string; open: boolean; toggle(): void }) {
  const known = noteOn(kind);
  return (
    <li class="p-beasts-line" data-beast={kind}>
      <button type="button" class="p-beasts-name" aria-expanded={open} onClick={toggle}>
        <span>{t(`life.kind.${kind}`)}</span>
        <Glyph id={open ? 'up' : 'down'} size={20} />
      </button>
      {open && known ? (
        <div class="known">
          <p>{known.note}</p>
          <p class="caption">{known.source}</p>
        </div>
      ) : null}
    </li>
  );
}
