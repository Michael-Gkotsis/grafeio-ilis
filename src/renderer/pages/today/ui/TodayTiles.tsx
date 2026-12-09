// «Κάνε κάτι τώρα»: the tiles for what the person does any day, not only when a job waits.
// Purpose: `doNowTiles` draws four tiles: «Δήλωσε άδεια, ιατρικό ή ποινή», «Τα χαρτιά της μέρας», «Εξοδούχοι σήμερα»
//   and the ΗΚΑΙ of today (the old buttons of the header, UX v2 step 2, plan section 10).
// Does NOT: hold state (the screen passes the actions) or decide what a hidden screen shows (`sh` does).
// Owner layer: renderer/pages/today. Why: the header had four buttons; the first screen needs one place that says what to do.
// Covering test: test/screens-main.test.ts (HTML snapshot), test/today-page-view.test.ts.
import { Icon, MoreMenu } from '../../../shared/ui';
import { HK } from '../../../../shared/unit';
import type { ReactNode } from 'react';

/** The actions the tiles call. */
export interface TileActs {
  declare: () => void;
  forms: () => void;
  outs: () => void;
  hkai: () => void;
  /** True when the screen of the tile is shown (Ρυθμίσεις › Οθόνες και καρτέλες). */
  showOuts: boolean;
  showHkai: boolean;
  /** A child office shown read only: the tiles that declare or make papers leave. */
  readOnly?: boolean;
  /** «Αντίγραφο σε USB»: always in the menu, whether the copy is due or not (P-032). */
  usb: () => void;
  /** «Έγινε σήμερα» / «πριν N μέρες» / «ποτέ»: the quiet word at the right of the menu row. */
  usbWhen: string;
}

function tile(key: string, icon: ReactNode, text: string, fn: () => void, tip?: string) {
  return (
    <button key={key} type="button" className="today__tile" onClick={fn} data-tip={tip}>
      <span className="today__tile-ic" aria-hidden="true">
        {icon}
      </span>
      <span className="today__tile-tx">{text}</span>
    </button>
  );
}

/** The section «Κάνε κάτι τώρα» with its tiles. */
export function doNowTiles(a: TileActs) {
  return (
    <section className="today__sec" aria-label="Κάνε κάτι τώρα">
      <div className="today__hdrow">
        <h2 className="today__hd">Κάνε κάτι τώρα</h2>
        {!a.readOnly && (
          <MoreMenu
            sections={[
              {
                key: 'more',
                rows: [{ key: 'usb', label: 'Αντίγραφο σε USB', value: a.usbWhen, onClick: a.usb }],
              },
            ]}
          />
        )}
      </div>
      <div className="today__tiles">
        {!a.readOnly && (
          <>
        {tile(
          'declare',
          Icon.med,
          'Δήλωσε άδεια, ιατρικό ή ποινή',
          a.declare,
          'Ιατρικό, άδεια, έξοδος, ΔΝ ή ποινή, για έναν ή πολλούς',
        )}
        {tile(
          'forms',
          Icon.print,
          'Τα χαρτιά της μέρας',
          a.forms,
          'Αυριανή ΦΡΟΥΡΑ, σημερινή ' +
            HK() +
            ' και Εξοδούχοι: ένας έλεγχος για όλα, μετά «Αποθήκευση όλων σε Excel» ή «Τύπωσε όλα»',
        )}
          </>
        )}
        {a.showOuts && tile('outs', Icon.out, 'Εξοδούχοι σήμερα', a.outs)}
        {a.showHkai &&
          tile('hkai', Icon.file, HK() + ' σήμερα', a.hkai, 'Βγαίνει μόνη της από τις υπηρεσίες και τις καταστάσεις')}
      </div>
    </section>
  );
}
