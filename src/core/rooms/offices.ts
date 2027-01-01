// The θάλαμοι of a total: one state for each office, cut to the people of that office.
//
// Purpose: `roomStates(s)` = what coverage, the night and «Χωρίς κρεβάτι» of one office read in a joined state.
// Does NOT: count anything (coverage.ts, tonight.ts) or join (core/org).
// Owner layer: core/rooms (pure: no fs, no Electron, no React).
// Why: `officesOf` keeps the whole cadre list of the joined state, and the cadre duties there name the service with the
//   office prefix while the office's own settings do not: both are cut here, so each office counts as it does at home.
// Covering test: test/rooms-offices.test.ts.
import type { AppState } from '../model/state';
import { type OfficeState, officesOf } from '../outs/homeStates';

const cache = new WeakMap<AppState, OfficeState[]>();

/** The office `o` with only its own cadre records, and the closed functions of the state that is shown. */
function cut(s: AppState, o: OfficeState, own: boolean): OfficeState {
  const prefix = own ? '' : o.id + ':';
  const mine = (cid: string) => (own ? !cid.includes(':') : cid.startsWith(prefix));
  const state: AppState = {
    ...o.state,
    settings: { ...o.state.settings, hide: s.settings.hide },
    cadreList: s.cadreList.filter((c) => mine(c.id)),
    cadreAbs: (s.cadreAbs ?? []).filter((a) => mine(a.cid)),
    cadreDuties: (s.cadreDuties ?? [])
      .filter((d) => mine(d.cid))
      .map((d) => ({ ...d, svc: d.svc.slice(prefix.length) })),
  };
  return { ...o, state };
}

/** The offices of `s` in the order of `officesOf`; a state of one office is itself, unchanged. */
export function roomStates(s: AppState): OfficeState[] {
  const parts = s.joined?.parts;
  if (!parts || (parts.length === 1 && parts[0].own)) return officesOf(s);
  let v = cache.get(s);
  if (!v) {
    v = officesOf(s).map((o, i) => cut(s, o, !!parts[i].own));
    cache.set(s, v);
  }
  return v;
}
