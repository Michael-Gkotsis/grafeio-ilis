// The two papers of a unit with «Χωριστή ΗΚΑΛ για την ΕΣΣΟ» (PD.2c2, Michael 15/12, mockups A27/A28, Q7).
//
// Purpose: `apartViews` = two read-only copies of the state for one day: the UNIT view (the guest soldiers taken out) and
//   the ΕΣΣΟ view (only the guest soldiers). The app's form is filled once from each; `essoSheetNames` names the sheets of
//   the ΕΣΣΟ paper.
// Does NOT: count or write anything, change a person, or touch a unit's own form with a «Χάρτης…» (those keep the guests
//   inside «Στρατιώτες»). It never changes the state it is given.
// Owner layer: core/hkai (pure: no fs, no Electron, no React).
// Why: the fill and the screen sheet must see the SAME two groups; with `essoApart` off, or with no guest in strength, the
//   function answers null at once, so every other unit pays nothing and its paper stays byte-identical.
// Covering test: test/pd2c2-apart.test.ts.
import type { ISODate } from '../lib/dates';
import { guestWord } from '../esso/guests';
import { splitOf } from '../esso/guestSplit';
import type { AppState } from '../model/state';
import type { Settings } from '../model/settings';

/** The two views of one day. */
export interface ApartViews {
  /** The unit paper: organic soldiers and the cadre, no guest. */
  unit: AppState;
  /** The ΕΣΣΟ paper: the guest soldiers only, no cadre. */
  esso: AppState;
  /** The names of the two sheets of the ΕΣΣΟ paper (front, back): «ΕΣΣΟ 2027 Α΄» for one series, «ΕΣΣΟ» for two. */
  names: [string, string];
}

/** The state `s` with the soldiers of `keep` only, and the seats of the day held by them only. */
function onlyPeople(s: AppState, d: ISODate, keep: (id: number) => boolean): AppState {
  const seats = Object.fromEntries(Object.entries(s.guards[d] || {}).filter(([, pid]) => keep(pid)));
  return { ...s, people: s.people.filter((p) => keep(p.id)), guards: { ...s.guards, [d]: seats } };
}

/**
 * The unit view and the ΕΣΣΟ view of day `d`; null when the switch `essoApart` is off, the unit has no guest soldier in
 * strength (`splitOf`), so the caller fills the one paper as before.
 * The ΕΣΣΟ view has no cadre, no cadre absence, no hand-written counts or texts of the day, no «Προβλέπονται», no vehicle
 * or accident section and no text part (those belong to the unit); with ONE series `centreToo` is off, so «Στρατιώτες»
 * holds the guests and there is no guest row; with two series the rows of PD.2c1 stay (one for each series).
 * @see test/pd2c2-apart.test.ts
 */
export function apartViews(s: AppState, d: ISODate): ApartViews | null {
  if (!s.settings.essoApart) return null;
  const split = splitOf(s);
  if (!split) return null;
  const { essoApart: _off, ...base } = s.settings;
  const unit = onlyPeople({ ...s, settings: base as Settings }, d, (id) => !split.guests.has(id));
  const hk = base.hkai;
  const settings: Settings = {
    ...base,
    ...(split.series.length === 1 ? { centreToo: undefined } : {}),
    cadre: Object.fromEntries(Object.keys(base.cadre).map((k) => [k, 0])),
    hkai: {
      ...hk,
      prov: {},
      off: [...new Set([...(hk?.off || []), 'veh' as const, 'acc' as const])],
      ...(hk?.parts ? { parts: hk.parts.filter((x) => x.src.k !== 'text') } : {}),
    },
  };
  const esso = onlyPeople({ ...s, settings, cadreList: [], cadreAbs: [], cadreDuties: [], hkaiManual: {} }, d, (id) =>
    split.guests.has(id),
  );
  const word = split.series.length === 1 ? guestWord(split.series[0]) : 'ΕΣΣΟ';
  return { unit, esso, names: [word, word + ' (2)'] };
}
