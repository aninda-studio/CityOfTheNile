// SPDX-License-Identifier: GPL-3.0-or-later
//
// The play screen: the map with everything the player touches laid over it. This file holds what is
// open (one sheet at a time), which lens is on and what is in hand, and joins the parts: the top
// strip and alerts, the controls at the right, the bottom bar or the placing bar, the cards, the
// panels and the things that interrupt. Layout is in theme.css (`.play`).
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { PanelId, ScreenId, Speed } from '../../app/contract';
import type { Alert, BuildingId, PaintTool } from '../../core';
import {
  buildingView,
  buildOptions,
  cardView,
  hudView,
  paintOptions,
  tileView,
  tutorialView,
} from '../../core';
import { createPlacement, PLACING_FLOOD_CUBITS } from '../../input/placement';
import { feedback, type Services, useBack, usePlacement, useView } from '../hooks';
import { PauseMenu, TutorialCard } from '../menus';
import { DecisionCard, FloodReport, PANELS } from '../panels';
import { Alerts, alertPanel } from './Alerts';
import { BeingCard } from './BeingCard';
import { type BarChoice, BottomBar } from './BottomBar';
import { BuildingCard } from './BuildingCard';
import { BuildSheet, MoreSheet, ToolSheet } from './BuildSheet';
import { GroundCard } from './GroundCard';
import { FLOOD_LENS_MAX, FLOOD_LENS_MIN, type LensChoice, LensMenu, reachesOffered } from './LensMenu';
import { MapCanvas, type MapHandle, type MapLook } from './MapCanvas';
import { AskClear, PlacingBar } from './PlacingBar';
import { SideButtons, SpeedControl } from './SideColumn';
import { TopStrip } from './TopStrip';
import { t } from './text';

/** The one thing that is open over the map, if anything. */
type Open =
  | { kind: 'bar'; choice: Exclude<BarChoice, null> }
  | { kind: 'lens' }
  | { kind: 'building'; id: number }
  | { kind: 'ground'; x: number; y: number }
  /** The card of a person or a beast, by the number the map knows them by. */
  | { kind: 'being'; who: number }
  | { kind: 'panel'; id: PanelId }
  /** The pause menu; `speed` is what the clock goes back to when it closes. */
  | { kind: 'pause'; speed: Speed }
  | { kind: 'flood' }
  | { kind: 'askClear' };

export interface PlayScreenProps {
  services: Services;
  /** Leaves the play screen for another screen. */
  go(screen: ScreenId): void;
  /** Where the map's handle is kept, for whoever needs the map from outside (the self-test, the tests). */
  mapHandle?: { current: MapHandle | null };
}

const NO_LENS: LensChoice = { lens: 'none', level: PLACING_FLOOD_CUBITS, reach: 'store' };

export function PlayScreen({ services, go, mapHandle }: PlayScreenProps) {
  const { session, native } = services;
  const placement = useMemo(() => createPlacement(session), [session]);
  useEffect(() => () => placement.destroy(), [placement]);
  const ownHandle = useRef<MapHandle | null>(null);
  const handle = mapHandle ?? ownHandle;

  const [open, setOpen] = useState<Open | null>(null);
  const [lens, setLens] = useState<LensChoice>(NO_LENS);
  const hud = useView(session, hudView);
  const options = useView(session, buildOptions) ?? [];
  const tools = useView(session, paintOptions) ?? [];
  const card = useView(session, cardView);
  const tutorial = useView(session, tutorialView);
  const inHand = usePlacement(session, placement);
  const placing = inHand.mode !== 'idle';

  const s = session.state();
  const ctx = session.ctx();
  const building = open?.kind === 'building' && s && ctx ? buildingView(s, ctx, open.id) : null;
  const ground = open?.kind === 'ground' && s && ctx ? tileView(s, ctx, open.x, open.y) : null;

  /** Opens something in place of whatever is open, or closes it, with the sound that goes with it. */
  function show(next: Open | null): void {
    if (open?.kind === 'pause') session.setSpeed(open.speed);
    feedback(services, next ? 'open' : 'close', next ? 'tap' : null);
    setOpen(next);
  }
  const close = () => show(null);
  const openPanel = (id: PanelId) => show({ kind: 'panel', id });

  function openPause(): void {
    const speed = session.speed();
    setOpen({ kind: 'pause', speed });
    session.setSpeed(0);
    feedback(services, 'open', 'tap');
  }

  // The back button: a sheet closes itself (it stands above this on the stack); then what is in hand
  // is put down; then the pause menu opens.
  useBack(native, () => {
    if (placement.view().mode !== 'idle') placement.cancel();
    else openPause();
    return true;
  });

  // A card's subject is brought into the part of the map the sheet leaves free, once the sheet is there.
  const cardTile = building
    ? { x: building.x + Math.floor((building.w - 1) / 2), y: building.y + Math.floor((building.h - 1) / 2) }
    : open?.kind === 'ground'
      ? { x: open.x, y: open.y }
      : null;
  const cardKey = cardTile ? `${cardTile.x},${cardTile.y}` : '';
  // The key stands for the tile: the effect runs when the card's subject changes, not on every draw.
  useEffect(() => {
    if (cardTile) handle.current?.showTile(cardTile.x, cardTile.y);
  }, [cardKey, handle]);

  // Somebody of the living may be anywhere by the time the sheet is there: they are looked for once, and then the
  // player's eye follows the mark, not the map.
  const tapped = open?.kind === 'being' ? open.who : 0;
  useEffect(() => {
    const at = tapped === 0 ? null : (handle.current?.renderer().tileOfBeing(tapped) ?? null);
    if (at) handle.current?.showTile(at.x, at.y);
  }, [tapped, handle]);

  /** The card has grown (its history note was opened): what it is about must not slip under it. */
  function keepCardSubjectInView(): void {
    if (cardTile) handle.current?.showTile(cardTile.x, cardTile.y);
  }

  // A building that has gone (demolished, or taken back by undo) takes its card with it.
  const buildingGone = open?.kind === 'building' && !building;
  useEffect(() => {
    if (buildingGone) setOpen(null);
  }, [buildingGone]);

  // What the simulation reports: the end of the mission, and the flood report once a year.
  const quiet = open === null && !placing;
  const quietRef = useRef(quiet);
  quietRef.current = quiet;
  useEffect(
    () =>
      session.onFx((fx) => {
        if (fx.k === 'won' || fx.k === 'lost') go('end');
        // The report waits for nobody: if the player is busy it is in the calendar panel later.
        else if (fx.k === 'floodEnd' && quietRef.current) setOpen({ kind: 'flood' });
      }),
    [session, go],
  );

  if (!hud || !s || !ctx) return null;

  /** True while the card of a place or of somebody is open: a tap may then go straight to another's. */
  const onCard = open?.kind === 'building' || open?.kind === 'ground' || open?.kind === 'being';
  const describeBeing = (who: number) => handle.current?.renderer().describeBeing(who) ?? null;

  function onMapTap(tx: number, ty: number): void {
    if (!s || !ctx) return;
    const tile = tileView(s, ctx, tx, ty);
    const other = tile && tile.buildingId > 0 && !(open?.kind === 'building' && open.id === tile.buildingId);
    // A tap on the map closes what is open; from one card it may go straight to another building's.
    if (open && !(onCard && other)) {
      close();
      return;
    }
    if (!tile) return;
    show(tile.buildingId > 0 ? { kind: 'building', id: tile.buildingId } : { kind: 'ground', x: tx, y: ty });
  }

  /** A tap on a person or a beast: their card, also straight from another card; a second tap closes it. */
  function onBeingTap(who: number): void {
    const again = open?.kind === 'being' && open.who === who;
    if (open && (!onCard || again)) {
      close();
      return;
    }
    const seen = describeBeing(who);
    if (!seen) return;
    if (seen.set === 'beasts') services.met.meet(seen.kind);
    show({ kind: 'being', who });
  }

  function showTile(tile: number): void {
    if (!s || tile < 0) return;
    const x = tile % s.map.w;
    const y = Math.floor(tile / s.map.w);
    const id = s.map.bld[tile];
    show(id > 0 ? { kind: 'building', id } : { kind: 'ground', x, y });
  }

  function onAlert(alert: Alert): void {
    if (alert.tile >= 0) showTile(alert.tile);
    else openPanel(alertPanel(alert));
  }

  function pickBuilding(id: BuildingId): void {
    placement.pickBuilding(id);
    show(null);
  }

  function pickTool(tool: PaintTool): void {
    placement.pickPaint(tool);
    show(null);
  }

  function chooseBar(choice: Exclude<BarChoice, null>): void {
    if (open?.kind === 'bar' && open.choice === choice) close();
    else show({ kind: 'bar', choice });
  }

  function setSpeed(speed: Speed): void {
    session.setSpeed(speed);
    feedback(services, 'tap', 'tick');
  }

  function showLens(choice: Partial<LensChoice>): void {
    setLens({ ...lens, ...choice });
    show(null);
  }

  function leaveTo(screen: ScreenId): void {
    if (open?.kind === 'pause') session.setSpeed(open.speed);
    go(screen);
  }

  function leaveMission(): void {
    session.leave();
    go('title');
  }

  function removeEarthworks(): void {
    const result = placement.confirm(true);
    feedback(services, result.ok ? 'demolish' : 'refuse', result.ok ? 'heavy' : 'reject');
    setOpen(null);
  }

  // While something is in hand the reach of an ordinary good flood stays in view, unless the player
  // has chosen a lens of their own.
  const look: MapLook = {
    lens: lens.lens !== 'none' ? lens.lens : placing ? 'flood' : 'none',
    lensLevel: lens.lens === 'flood' ? lens.level : PLACING_FLOOD_CUBITS,
    lensReach: lens.reach,
    selectedId: open?.kind === 'building' ? open.id : 0,
    markTile: open?.kind === 'ground' ? open.y * s.map.w + open.x : -1,
    markedBeing: tapped,
  };

  // A lost mission says why, in the core's own sentence.
  const over =
    hud.outcome === 'lost' && hud.lossReason
      ? t(`log.lost.${hud.lossReason}`)
      : hud.outcome !== 'playing'
        ? t(`play.notice.over.${hud.outcome}`)
        : null;
  const notice = over ?? (services.storage.available ? null : t('play.notice.noStorage'));

  function sheet() {
    if (!open || !s || !ctx) return null;
    switch (open.kind) {
      case 'bar':
        if (open.choice === 'tools') return <ToolSheet options={tools} pick={pickTool} close={close} />;
        if (open.choice === 'more') return <MoreSheet open={openPanel} close={close} />;
        return (
          <BuildSheet
            category={open.choice}
            options={options}
            content={session.content}
            pick={pickBuilding}
            close={close}
          />
        );
      case 'lens':
        return (
          <LensMenu
            choice={lens}
            reaches={reachesOffered(s, session.content, options)}
            change={setLens}
            close={close}
          />
        );
      case 'building':
        return (
          <BuildingCard
            services={services}
            view={building}
            openPanel={openPanel}
            close={close}
            resized={keepCardSubjectInView}
          />
        );
      case 'ground': {
        if (!ground) return null;
        const at = ground.floodsAt;
        const level = at === null ? null : Math.min(FLOOD_LENS_MAX, Math.max(FLOOD_LENS_MIN, Math.ceil(at)));
        return (
          <GroundCard
            view={ground}
            showFlood={level === null ? null : () => setLens({ ...lens, lens: 'flood', level })}
            close={close}
          />
        );
      }
      case 'being':
        // Another's card is another card: it must not keep the first one's sentences.
        return <BeingCard key={open.who} describe={() => describeBeing(open.who)} close={close} />;
      case 'panel': {
        const Panel = PANELS[open.id];
        return (
          <Panel
            services={services}
            close={close}
            open={openPanel}
            showOnMap={showTile}
            showLens={showLens}
          />
        );
      }
      case 'pause':
        return (
          <PauseMenu
            services={services}
            close={close}
            go={leaveTo}
            openPanel={openPanel}
            leave={leaveMission}
          />
        );
      case 'flood': {
        const report = hud?.flood.lastReport;
        if (!report) return null;
        const level = Math.min(FLOOD_LENS_MAX, Math.max(FLOOD_LENS_MIN, Math.round(report.peak)));
        return (
          <FloodReport
            services={services}
            report={report}
            close={close}
            showOnMap={() => showLens({ lens: 'flood', level })}
          />
        );
      }
      case 'askClear':
        return <AskClear tiles={inHand.asks} remove={removeEarthworks} keep={close} />;
    }
  }

  return (
    <div class={`play${open ? ' has-sheet' : ''}${placing ? ' is-placing' : ''}`} data-screen="play">
      <MapCanvas
        services={services}
        placement={placement}
        look={look}
        onTap={onMapTap}
        onTapBeing={onBeingTap}
        handle={handle}
      />
      <div class="hud-top">
        <TopStrip hud={hud} open={openPanel} />
        <Alerts alerts={hud.alerts} notice={notice} onAlert={onAlert} onMore={() => openPanel('log')} />
      </div>
      <div class="dock">
        <div class="dock-upper">
          <div class="tutorial-slot">
            {tutorial ? <TutorialCard services={services} view={tutorial} /> : null}
          </div>
          <SideButtons lens={look.lens} onLens={() => show({ kind: 'lens' })} onMenu={openPause} />
          <SpeedControl speed={session.speed()} canRun={hud.outcome !== 'lost'} setSpeed={setSpeed} />
        </div>
        {placing ? (
          <PlacingBar
            services={services}
            placement={placement}
            view={inHand}
            options={options}
            ask={() => setOpen({ kind: 'askClear' })}
          />
        ) : (
          <BottomBar
            options={options}
            hasTools={tools.some((o) => o.why !== 'notAllowed')}
            active={open?.kind === 'bar' ? open.choice : null}
            choose={chooseBar}
          />
        )}
      </div>
      {sheet()}
      {card ? <DecisionCard services={services} card={card} /> : null}
    </div>
  );
}
