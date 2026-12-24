// SPDX-License-Identifier: GPL-3.0-or-later
//
// The small card of a piece of open ground: what it is, at what flood it goes under water, how
// moist its soil is, and what is growing. The sentences come from the core's tile view.
import { type Line, Terrain, type TileView } from '../../core';
import { Sheet } from '../sheet';
import { ViewLine } from './BuildingCard';
import { t } from './text';

function groundTitle(view: TileView): string {
  const terrain = t(`terrain.${view.terrain}`);
  if (view.crop > 0) return t('play.ground.field', { crop: `crop.${view.crop}` });
  if (view.feature > 0) return t('play.ground.on', { feature: `feature.${view.feature}`, terrain });
  return terrain;
}

/**
 * Soil fertility has left the game (the designer's ruling of 24 December 2026). A line that still
 * carries it is left out: the meter below says how moist the soil is.
 */
function saysNothingOfFertility(line: Line): boolean {
  return !line.args || !('fert' in line.args);
}

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div class="ground-meter">
      <span class="caption">{label}</span>
      <div class="meter" aria-hidden="true">
        <div class="meter-fill" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </div>
      <span class="meter-value">{Math.round(value)}</span>
    </div>
  );
}

export interface GroundCardProps {
  view: TileView;
  /** Switches the flood lens on at the height that just covers this ground. Null if no flood reaches it. */
  showFlood: (() => void) | null;
  close(): void;
}

export function GroundCard({ view, showFlood, close }: GroundCardProps) {
  const soil = view.terrain === Terrain.Soil;
  return (
    <Sheet
      title={groundTitle(view)}
      onClose={close}
      compact
      name="ground"
      footer={
        showFlood ? (
          <button type="button" class="btn" data-act="show-flood" onClick={showFlood}>
            {t('play.ground.showFlood')}
          </button>
        ) : undefined
      }
    >
      {view.lines.filter(saysNothingOfFertility).map((line) => (
        <ViewLine key={line.key} line={line} />
      ))}
      {soil ? (
        <div class="ground-meters">
          <Meter label={t('play.ground.moisture')} value={view.moisture} />
        </div>
      ) : null}
    </Sheet>
  );
}
