// «Δύναμη» with closed functions: the same rows and numbers, without the words of a closed function.
//
// Purpose: `strengthShows` (what the page may speak about), `plainDay` (the soldiers' view) and `plainCadre` (the cadre of
//   the day): a reason of a closed function becomes a plain one («Εκτός», «Κωλυόμενοι», «Υπόλοιποι»), `joinWords`.
// Does NOT: count or change data: nobody moves between Παρόντες, Κωλυόμενοι and Απόντες. With everything open it returns
//   what it got.
// Owner layer: renderer/pages/strength (pure: no React, no store). Why: a closed function shows nothing, but the numbers
//   must still add up (@decision Michael 23/12, «κλειστές λειτουργίες»).
// Covering test: test/closed-pages.test.ts.
import type { CadreDay, CadreMember } from '../../../../core/cadre/cadreDay';
import { cadrePageOf } from '../../../../core/cadre/cadrePage';
import { dutyAt } from '../../../../core/outs/weekend';
import { dutyLabel, statusWhat } from '../../../../core/outs/strengthView';
import { statusesAt } from '../../../../core/duty/presence';
import type { AppState } from '../../../../shared/domain';
import { SVC_AWAY_KEY, type StrengthView, type SvCat, type SvGroup, type SvRow } from '../../../../shared/strengthView';
import { fnShown } from '../../../shared/lib/functions';
import { statusShown } from '../../../shared/lib/openSide';

/** Which functions the page may speak about. `all` = none of them is closed. */
export function strengthShows(st: AppState['settings']) {
  const shows = {
    hkai: fnShown(st, 'hkai'),
    guard: fnShown(st, 'guard'),
    outs: fnShown(st, 'outs'),
    med: fnShown(st, 'records.med'),
    pun: fnShown(st, 'records.pun'),
    leave: fnShown(st, 'records.leave'),
    kin: fnShown(st, 'records.kin'),
    duty: fnShown(st, 'cadre.duty', 'c'),
  };
  return { ...shows, all: Object.values(shows).every(Boolean) };
}

type Shows = ReturnType<typeof strengthShows>;

/** «α, β ή γ»: the words that are on, joined; '' when none is. */
export function joinWords(words: (string | false)[], last: string): string {
  const on = words.filter(Boolean) as string[];
  return on.length > 1 ? on.slice(0, -1).join(', ') + ' ' + last + ' ' + on[on.length - 1] : (on[0] ?? '');
}

/** A return text without a word of a closed function (the whole text goes, a part of it would mislead). */
function plainRet(row: SvRow, f: Shows): SvRow {
  const closed =
    (!f.guard && /υπηρεσί/i.test(row.ret)) ||
    (!f.outs && /ξοδ|ΔΝ/.test(row.ret)) ||
    (!f.leave && /άδει/i.test(row.ret));
  const tag = f.hkai ? row.tag : undefined;
  return closed ? { ...row, tag, ret: '', retBad: false } : { ...row, tag };
}

const byName = (a: SvRow, b: SvRow) =>
  a.p.last.localeCompare(b.p.last, 'el') || a.p.first.localeCompare(b.p.first, 'el');

/** The groups with those of closed functions gathered in one group of the given key and label. */
function gather(groups: SvGroup[], closed: (g: SvGroup) => boolean, key: string, label: string, what: string) {
  const open = groups.filter((g) => !closed(g));
  const rows = groups.filter(closed).flatMap((g) => g.rows.map((r) => ({ ...r, what, ret: '', retBad: false })));
  if (!rows.length) return open;
  const base = open.find((g) => g.key === key);
  const merged = { key, label, rows: [...(base?.rows ?? []), ...rows].sort(byName) };
  return base ? open.map((g) => (g === base ? merged : g)) : [...open, merged];
}

function awayClosed(g: SvGroup, st: AppState['settings'], f: Shows): boolean {
  if (g.key === SVC_AWAY_KEY) return !f.guard;
  return !statusShown(st, { type: g.key as Parameters<typeof statusShown>[1]['type'] });
}

function presentClosed(g: SvGroup, f: Shows): boolean {
  if (g.key === 'duty') return !f.guard;
  if (g.key === 'ey' || g.key === 'med') return !f.med;
  if (g.key === 'pun') return !f.pun;
  return g.key.startsWith('pl:') && !f.leave;
}

/** «What he has» of a present row, from the statuses and the duty of open functions only. */
function presentRow(s: AppState, row: SvRow, date: string, at: number, f: Shows): SvRow {
  const ss = statusesAt(s, row.p.id, date, at).filter((x) => statusShown(s.settings, x));
  const duty = f.guard ? dutyLabel(dutyAt(s, date, row.p.id)) : [];
  return { ...row, what: [...ss.map((x) => statusWhat(s, x, date)), ...duty].join(' · ') };
}

/**
 * The view of the day without the words of closed functions.
 * @param s the state the view was made from (`withAutoOuts`)
 * @param at minutes from midnight, as given to `strengthView`
 */
export function plainDay(s: AppState, v: StrengthView, date: string, at: number): StrengthView {
  const f = strengthShows(s.settings);
  if (f.all) return v;
  const lvGone = (g: SvGroup) => g.key.startsWith('leave:') && !f.leave;
  const present = gather(v.cats.present.groups, (g) => presentClosed(g, f), 'rest', 'Υπόλοιποι', '').map((g) => ({
    ...g,
    rows: g.rows.map((r) => plainRet(presentRow(s, r, date, at, f), f)),
  }));
  const tidy = (groups: SvGroup[]) => groups.map((g) => ({ ...g, rows: g.rows.map((r) => plainRet(r, f)) }));
  const cat = (c: SvCat, groups: SvGroup[]) => ({ ...v.cats[c], groups });
  return {
    ...v,
    cats: {
      present: cat('present', present),
      kol: cat('kol', tidy(gather(v.cats.kol.groups, lvGone, 'plain', 'Κωλυόμενοι', 'Κωλυόμενος'))),
      away: cat('away', tidy(gather(v.cats.away.groups, (g) => awayClosed(g, s.settings, f), 'plain', 'Εκτός', ''))),
    },
  };
}

/** A cadre member whose reason belongs to a closed function gets the plain word of his counter. */
function plainMember(m: CadreMember, f: Shows, st: AppState['settings']): CadreMember {
  if (m.kind === 'present') return m;
  const fn = 'records.' + cadrePageOf(m.col ?? '');
  const open = m.duty ? f.duty : fnShown(st, fn, 'c');
  const hidden = open ? m : { ...m, reason: m.kind === 'away' ? 'Εκτός' : 'Κωλυόμενος' };
  return f.duty ? hidden : { ...hidden, duty: '' };
}

/** The cadre of the day without the words of closed functions. */
export function plainCadre(s: Pick<AppState, 'settings'>, day: CadreDay): CadreDay {
  const f = strengthShows(s.settings);
  return f.all ? day : { ...day, members: day.members.map((m) => plainMember(m, f, s.settings)) };
}
