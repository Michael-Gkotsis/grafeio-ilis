// What each office below would give a table of records: the numbers and the rows for the screens of a form.
//
// Purpose: `repOfficesOf(s, rec, tday, date, clock)` = for every office of the tree the rows it has for `rec` and its
//   conditions, and the rows of the chosen ones in the order of the paper.
// Does NOT: write a file or store the choice.
// Owner layer: main (architecture), `features/reports`.
// Why: the same code as the paper (`officeAnswers`, `resolveRec`), asked once for all offices and then cut to the chosen.
// Covering test: test/rec-offices.test.ts.
import { DESK_LINE, sourceOf, askKey, type OfficeSource } from '../../../core/reports/officeTypes';
import { readRec } from '../../../core/reports/recShape';
import { resolveRec } from '../../../core/reports/recResolve';
import { X_KEY } from '../../../core/reports/xKey';
import type { When } from '../../../core/tableview';
import type { AppState } from '../../../shared/domain';
import type { ISODate } from '../../../shared/dates';
import type { Report } from '../../../shared/reports';
import type { RepOfficeRows } from '../../../shared/ipc/repOffices';
import { officeAnswers } from './officeAnswers';

const officeOf = (key: string): string => key.slice(0, key.indexOf('/'));

/** A form with one table of `rec` over the offices `ids` (missing = all), with the two columns the screen shows. */
function formOf(rec: Report['rec'], tday: string | undefined, ids: string[] | undefined): Report {
  const cols = ['label', 'office'].map((id, c) => ({ c, f: X_KEY + id, h: '' }));
  const offices = ids ? { ids } : {};
  const pick = { mode: 'all' as const, n: 0 };
  return { id: '', name: '', kind: 'blank', cols, pick, tday, rec: { ...rec!, v: 2, offices } } as unknown as Report;
}

export async function repOfficesOf(
  s: AppState,
  rec0: unknown,
  tday: string | undefined,
  date: ISODate,
  clock: When,
): Promise<RepOfficeRows | { ok: false; error: string }> {
  const rec = readRec(rec0);
  if (!rec) return { ok: false, error: 'Ο πίνακας δεν διαβάστηκε.' };
  const { n: _n, offices: chosen, ...all } = rec;
  const every = formOf(all as Report['rec'], tday, undefined);
  const answers = await officeAnswers(s, every, date, clock);
  if (!answers) return { ok: false, error: 'Ο πίνακας δεν διαβάστηκε.' };
  if (answers.away) return { ok: false, error: DESK_LINE };
  const src = sourceOf(answers);
  const got = Object.values(answers.by)[0];
  if (got && !got.ok) return { ok: false, error: got.error };
  const counts = new Map<string, number>();
  for (const r of got?.rows ?? []) {
    if (r.kind === 'row') counts.set(officeOf(r.key), (counts.get(officeOf(r.key)) ?? 0) + 1);
  }
  // the chosen rows: the answer of all offices, cut before the sort and the «first n»
  const cut: OfficeSource = {
    offices: src.offices,
    table: (q) => {
      const a = answers.by[askKey({ ...q, ids: undefined })];
      return a?.ok && q.ids ? { ...a, rows: a.rows.filter((r) => q.ids!.includes(officeOf(r.key))) } : (a ?? null);
    },
  };
  const made = resolveRec(s, formOf(rec, tday, chosen?.ids), date, clock, cut).r.cols;
  const text = (i: number, id: string, row: number): string =>
    String(made[i].o?.xv?.of[X_KEY + id]?.v['#' + row] ?? '—');
  const total = Object.keys(made[0].o?.xv?.of[X_KEY + 'label']?.v ?? {}).length;
  return {
    ok: true,
    offices: src.offices.map((o) => ({
      id: o.id,
      name: o.name,
      depth: o.depth,
      n: counts.get(o.id) ?? 0,
      ...(o.at ? { at: o.at } : {}),
      ...(o.time ? { time: o.time } : {}),
      ...(o.self ? { self: true as const } : {}),
      ...(o.why ? { why: o.why } : {}),
    })),
    rows: Array.from({ length: total }, (_, i) => ({ name: text(0, 'label', i), office: text(1, 'office', i) })),
  };
}
