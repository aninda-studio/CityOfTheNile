// SPDX-License-Identifier: GPL-3.0-or-later
//
// The sheets the bottom bar opens: the buildings of one category as large tiles (picture, name, cost,
// hands, one line on what it is for), the paint tools, and the list of panels behind More. A tile
// that cannot be chosen yet is dimmed and says why.
import type { PanelId } from '../../app/contract';
import type { IconId } from '../../art';
import type {
  BuildCategory,
  BuildingId,
  BuildOption,
  Content,
  GoodId,
  PaintOption,
  PaintTool,
} from '../../core';
import { ArtIcon, Glyph } from '../icons';
import { Sheet } from '../sheet';
import { offered } from './BottomBar';
import { t } from './text';

/** A cost as small pictures with numbers. A good the stores are short of shows how much there is. */
export function CostList({ cost }: { cost: readonly { good: GoodId; n: number; have?: number }[] }) {
  if (cost.length === 0) return <span class="cost cost-none">{t('play.build.free')}</span>;
  return (
    <span class="cost">
      {cost.map((c) => {
        const short = c.have !== undefined && c.have < c.n;
        return (
          <span key={c.good} class={`cost-item${short ? ' short' : ''}`} title={t(`good.${c.good}`)}>
            <ArtIcon id={c.good} size={20} />
            {short ? t('play.build.costShort', { have: c.have ?? 0, n: c.n }) : c.n}
          </span>
        );
      })}
    </span>
  );
}

/** Why a building cannot be chosen, as exactly as the content allows. */
function whyNot(option: BuildOption, content: Content): string {
  const def = content.buildings[option.id];
  if (option.why === 'needsRank' && def.needsRank !== undefined) {
    return t('play.build.needsRank', { rank: `rank.${def.needsRank}` });
  }
  if (option.why === 'needsDiscovery' && def.needsDiscovery) {
    return t('play.build.needsDiscovery', { name: `disc.${def.needsDiscovery}` });
  }
  return t(`why.${option.why}`);
}

function BuildTile({
  option,
  content,
  pick,
}: {
  option: BuildOption;
  content: Content;
  pick(id: BuildingId): void;
}) {
  const dim = !option.available;
  return (
    <button
      type="button"
      class={`tile${dim ? ' dim' : ''}`}
      data-building={option.id}
      aria-disabled={dim}
      onClick={() => {
        if (!dim) pick(option.id);
      }}
    >
      <ArtIcon id={option.id} size={56} class="tile-picture" />
      <span class="tile-name">{t(`b.${option.id}`)}</span>
      <CostList cost={option.cost} />
      <span class="tile-hands">
        <Glyph id="person" size={16} />
        {option.jobs > 0 ? t('play.build.hands', { n: option.jobs }) : t('play.build.noHands')}
      </span>
      {dim ? (
        <span class="tile-why">
          <Glyph id="note" size={16} />
          {whyNot(option, content)}
        </span>
      ) : (
        <span class="tile-for">{t(`b.${option.id}.d`)}</span>
      )}
    </button>
  );
}

export interface BuildSheetProps {
  category: BuildCategory;
  options: readonly BuildOption[];
  content: Content;
  pick(id: BuildingId): void;
  close(): void;
}

export function BuildSheet({ category, options, content, pick, close }: BuildSheetProps) {
  const tiles = offered(options).filter((o) => o.category === category);
  return (
    <Sheet title={t(`cat.${category}`)} onClose={close} raised name="build">
      <div class="tiles">
        {tiles.map((option) => (
          <BuildTile key={option.id} option={option} content={content} pick={pick} />
        ))}
      </div>
    </Sheet>
  );
}

/** The art's name for each paint tool's picture. */
export const TOOL_PICTURE: Record<PaintTool, IconId> = {
  road: 'road',
  grain: 'grain-field',
  flax: 'flax-field',
  dike: 'dike',
  canal: 'canal',
  erase: 'erase',
};

export interface ToolSheetProps {
  options: readonly PaintOption[];
  pick(tool: PaintTool): void;
  close(): void;
}

export function ToolSheet({ options, pick, close }: ToolSheetProps) {
  const tools = options.filter((o) => o.why !== 'notAllowed');
  return (
    <Sheet title={t('play.tools.title')} onClose={close} raised name="tools">
      <div class="tiles">
        {tools.map((option) => {
          const dim = !option.available;
          return (
            <button
              type="button"
              key={option.tool}
              class={`tile${dim ? ' dim' : ''}`}
              data-tool={option.tool}
              aria-disabled={dim}
              onClick={() => {
                if (!dim) pick(option.tool);
              }}
            >
              <ArtIcon id={TOOL_PICTURE[option.tool]} size={56} class="tile-picture" />
              <span class="tile-name">{t(`play.tool.${option.tool}`)}</span>
              {dim ? (
                <span class="tile-why">
                  <Glyph id="note" size={16} />
                  {t(`why.${option.why}`)}
                </span>
              ) : (
                <span class="tile-for">{t(`play.tool.${option.tool}.d`)}</span>
              )}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/** The panels that have no chip of their own in the top strip. */
const MORE_PANELS: readonly PanelId[] = ['labour', 'stores', 'knowledge', 'trade', 'log', 'beasts'];

export interface MoreSheetProps {
  open(panel: PanelId): void;
  close(): void;
}

export function MoreSheet({ open, close }: MoreSheetProps) {
  return (
    <Sheet title={t('play.more.title')} onClose={close} raised name="more">
      <div class="rows">
        {MORE_PANELS.map((panel) => (
          <button type="button" key={panel} class="row-btn" data-panel={panel} onClick={() => open(panel)}>
            <span class="row-text">
              <span class="row-name">{t(`play.panel.${panel}`)}</span>
              <span class="row-for">{t(`play.panel.${panel}.d`)}</span>
            </span>
            <Glyph id="forward" />
          </button>
        ))}
      </div>
    </Sheet>
  );
}
