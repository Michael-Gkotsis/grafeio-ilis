// The store of a child office shown read only (Office levels PR 1.4).
//
// Purpose: `readOnlyStore(base, copy, say)` builds the `StoreValue` the screens read in a child scope: `state` is the copy
//   (with `settings.hide` = what a child scope hides), `audit` is empty, `today` / `tomorrow` stay, and `run`, `undo`,
//   `refresh`, `sync` do nothing but call `say` (one toast) and answer null / resolve.
// Does NOT: ask main for the copy (ScopeProvider) or close `window.api` (officeGuard.ts).
// Owner layer: renderer/app. Why `boot`: screens read `boot.lastUsb` (the «Σήμερα» job «Αντίγραφο στο USB»), `boot.restoredFrom`
//   (the note «Τα δεδομένα είναι από αντίγραφο») and `boot.state` of the OWN office, so the copy's boot has the copy as
//   state, no audit, `lastUsb` = today (no job) and no `restoredFrom`; `version`, folders and `templates` are the program's.
// L3.5c: with `order` (one office below) `run` is the order dialog (app/OrderHost.tsx); the rest is as above.
// Covering test: test/levels-scope.test.ts, test/levels-scope-orders.test.ts.
import type { Settings } from '../../core/model/settings';
import type { AppState } from '../../shared/domain';
import { askOrder } from '../shared/model/orderAsk';
import type { ToastAction } from '../shared/ui';
import type { StoreValue } from './store';
import { scopeHide } from './scopeModel';

/** The copy as the screens see it: its own settings, but with the screens of a child scope only and without the functions the
 * own office closed. */
export const scopedState = (copy: AppState, own?: Pick<Settings, 'hide' | 'todayPage'>): AppState => ({
  ...copy,
  // why: the layout of «Σήμερα» is the choice of this PC's office, never of the copy
  settings: { ...copy.settings, hide: scopeHide(own), todayPage: own?.todayPage },
});

/**
 * @param base - the store of the own office (its `today`, `tomorrow` and program `boot` are kept)
 * @param copy - the state of the copy (`org:mirror`)
 * @param say - shows the read-only sentence (one toast per refused call)
 * @param order - L3.5c: the one office below that is shown (not «Όλη η Μονάδα»). Then `run` asks the order dialog and waits:
 *   sent = the shown copy (non-null: the screen closes its own dialog as after a success), «Άκυρο» = null. `undo`, `refresh`
 *   and `sync` stay read only.
 */
/**
 * The «Αναίρεση» of the store of one office below (L3.5c). A screen puts it on its success toast after `run`; there the
 * change is an order, not a change, so app/ScopeProvider.tsx drops a toast that carries it (the order dialog says what
 * happened).
 */
export const ORDER_MARK: ToastAction = { label: 'Αναίρεση', fn: () => {} };

export function readOnlyStore(
  base: StoreValue,
  copy: AppState,
  say: () => void,
  order?: { id: string; name: string },
): StoreValue {
  const state = scopedState(copy, base.state?.settings);
  return {
    state,
    audit: [],
    boot: { ...base.boot, state, audit: [], lastUsb: base.today, restoredFrom: undefined },
    today: base.today,
    tomorrow: base.tomorrow,
    run: order
      ? (cmd) => askOrder({ cmd, office: order, copy: state })
      : async () => {
          say();
          return null;
        },
    lastText: () => '',
    undo: async () => say(),
    undoMark: () => (order ? ORDER_MARK : { label: 'Αναίρεση', fn: say }),
    refresh: async () => {},
    sync: async () => {},
  };
}
