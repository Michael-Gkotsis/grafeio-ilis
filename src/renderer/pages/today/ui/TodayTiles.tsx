// «Κάνε κάτι τώρα»: the tiles for what the person does any day, not only when a job waits.
// Purpose: `DoNowTiles` draws up to four tiles (UX v2 step 2, plan section 10).
// Does NOT: hold state (the screen passes the actions) or decide which tiles show (model/tiles.ts).
// Owner layer: renderer/pages/today. Why: the header had four buttons; the first screen needs one place that says what to do.
// Covering test: test/screens-main.test.ts (HTML snapshot), test/today-page-view.test.ts.
import { Icon, MoreMenu } from '../../../shared/ui';
import { HK } from '../../../../shared/unit';
import { isShown } from '../../../shared/lib/shown';
import { useState, type ReactNode } from 'react';
import type { TileKey } from '../model/tiles';
import type { useToday } from '../model/useToday';

/** What the section of the tiles gets. */
export interface TileActs {
  /** The tiles to draw, in order (model/tiles.ts). */
  keys: readonly TileKey[];
  /** The action of each tile. */
  go: Record<TileKey, () => void>;
  /** The tip of «Τα χαρτιά της μέρας»: the open papers (`paperWords`). */
  papers: string;
  /** The label and tip of «Δήλωσε…» (`declareWords`). */
  declare: [string, string];
  /** A child office shown read only: no «⋯» menu. */
  readOnly?: boolean;
  /** «Αντίγραφο σε USB»: always in the menu, whether the copy is due or not (P-032). */
  usb: () => void;
  /** «Διάλεξε τι δείχνει…»: opens the tab «Σήμερα» of Ρυθμίσεις; missing = no such row. */
  pick?: () => void;
  /** «Έγινε σήμερα» / «πριν N μέρες» / «ποτέ»: the quiet word at the right of the menu row. */
  usbWhen: string;
}

/** What the tiles do. */
export function tileActs({ nav, today, setForms }: ReturnType<typeof useToday>): TileActs['go'] {
  return {
    declare: () => nav.declare({}),
    forms: () => setForms(true),
    outs: () => nav.go('outs', { outDate: today }),
    hkai: () => nav.go('hkai', { hkaiDate: today }),
    guard: () => nav.go('guard'),
    arms: () => nav.go('weapons', { wtab: 'moves' }),
    cduty: () => nav.go('cadre', { cview: 'duty' }),
  };
}

/** The way to Ρυθμίσεις › Σήμερα; none in a read-only office and when Ρυθμίσεις cannot open. */
export function pickAct({ nav, state }: ReturnType<typeof useToday>, readOnly: boolean): (() => void) | undefined {
  if (readOnly || !isShown(state.settings, 'templates')) return undefined;
  return () => nav.go('templates', { tab: 'today' });
}

/** Icon, words and tip of a tile. */
function look(key: TileKey, { papers, declare }: TileActs): [ReactNode, string, string] {
  const all: Record<TileKey, [ReactNode, string, string]> = {
    declare: [Icon.med, ...declare],
    forms: [Icon.print, 'Τα χαρτιά της μέρας', papers],
    outs: [Icon.out, 'Εξοδούχοι σήμερα', ''],
    hkai: [Icon.file, HK() + ' σήμερα', 'Βγαίνει μόνη της από τις υπηρεσίες και τις καταστάσεις'],
    guard: [Icon.guard, 'Υπηρεσίες', ''],
    arms: [Icon.weapon, 'Έξοδος και επιστροφή όπλων', ''],
    cduty: [Icon.cadre, 'Υπηρεσίες στελεχών', ''],
  };
  return all[key];
}

/** The tile; its tip goes to the line under the tiles (`say`), not to a floating tooltip that hides the tiles next to it (L3). */
function tile(key: string, icon: ReactNode, text: string, fn: () => void, say: (t: string) => void, tip = '') {
  return (
    <button
      key={key}
      type="button"
      className="today__tile"
      onClick={fn}
      onMouseEnter={() => say(tip)}
      onMouseLeave={() => say('')}
      onFocus={() => say(tip)}
      onBlur={() => say('')}
    >
      <span className="today__tile-ic" aria-hidden="true">
        {icon}
      </span>
      <span className="today__tile-tx">{text}</span>
    </button>
  );
}

/** The section «Κάνε κάτι τώρα» with its tiles and, under them, the tip of the tile the pointer or the focus is on. */
export function DoNowTiles(a: TileActs) {
  const [tip, setTip] = useState('');
  return (
    <section className="today__sec" aria-label="Κάνε κάτι τώρα">
      <div className="today__hdrow">
        <h2 className="today__hd">Κάνε κάτι τώρα</h2>
        {!a.readOnly && (
          <MoreMenu
            sections={[
              {
                key: 'more',
                rows: [
                  { key: 'usb', label: 'Αντίγραφο σε USB', value: a.usbWhen, onClick: a.usb },
                  ...(a.pick ? [{ key: 'pick', label: 'Διάλεξε τι δείχνει…', onClick: a.pick }] : []),
                ],
              },
            ]}
          />
        )}
      </div>
      <div className="today__tiles">
        {a.keys.map((k) => {
          const [icon, text, say] = look(k, a);
          return tile(k, icon, text, a.go[k], setTip, say);
        })}
      </div>
      <p className="today__tiletip" aria-live="polite">
        {tip}
      </p>
    </section>
  );
}
