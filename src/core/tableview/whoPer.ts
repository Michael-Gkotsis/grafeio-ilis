// The records behind a period number of one soldier.
//
// Purpose: `perList` = the duties, absences or penalties that make his number, and the note that explains the rest.
// Does NOT: list a group (who.ts lists the soldiers with their number).
// Owner layer: core/tableview (pure).
// Why: the lines add up to the cell: a day that two records share counts once, hand totals are written in the note.
// Covering test: test/tableview-who.test.ts.
import { dayOrd, dm, dmy, type ISODate } from '../lib/dates';
import { KIND_NAME } from '../model/duty';
import { postTxt } from '../model/blocks';
import type { Person } from '../model/person';
import { TYPES, type Status } from '../model/status';
import { statusLbl, noDutyOf, live } from '../people/kinds';
import { postBy } from '../duty/posts';
import { statusesOf } from '../duty/statuses';
import { daysOfStatuses } from '../leaves/service';
import type { DutyStat } from '../duty/dutyStats';
import type { Ctx } from './ctx';
import { daysIn } from './period';
import { fmtDayName, fmtNum } from './fmt';
import { awayIn, canDays, lastDuty, leaveDayOf, leavesIn, medIn, punIn, startFor } from './perNumbers';
import type { WhoRow } from './whoCommon';
import type { Listed } from './whoDay';
import type { ColDef } from './colDef';

const nothing: Listed = { heads: [], rows: [], n: 0 };
const range = (x: { from: ISODate; to: ISODate }) => (x.from === x.to ? dm(x.from) : dm(x.from) + '–' + dm(x.to));

const seatText = (c: Ctx, e: DutyStat['log'][number]): string => {
  const post = e.k ? postBy(c.s, e.k) : undefined;
  return post ? postTxt(post) : KIND_NAME[e.kind];
};

/** Hand totals and previous duties, which have no date, as the text under the list. */
function undated(total: number, dated: number, baseline: number): string | undefined {
  const hand = total - dated - baseline;
  return (
    [
      hand > 0 ? 'Γραμμένες με το χέρι: ' + fmtNum(hand) : '',
      baseline > 0 ? 'Από πριν (χωρίς ημερομηνία): ' + fmtNum(baseline) : '',
    ]
      .filter(Boolean)
      .join(' · ') || undefined
  );
}

const baseOf = (c: Ctx, pid: number, holOnly: boolean): number => {
  if (c.s.settings.essos?.from !== c.period.from) return 0;
  const b = c.s.baseline?.[pid];
  return b ? (holOnly ? b.hol || 0 : Object.entries(b).reduce((a, [k, n]) => a + (k === 'hol' ? 0 : n || 0), 0)) : 0;
};

function dutyList(c: Ctx, p: Person, holOnly: boolean): Listed {
  const st = c.range.get(p.id);
  const log = (st?.log || []).filter((e) => !holOnly || e.h);
  const merged = new Set(holOnly ? [] : st?.once);
  const byDay = new Map<string, { d: ISODate; seats: string[] }>();
  for (const [i, e] of log.entries()) {
    const key = merged.has(e.d) ? e.d : e.d + '#' + i;
    const g = byDay.get(key);
    if (g) g.seats.push(seatText(c, e));
    else byDay.set(key, { d: e.d, seats: [seatText(c, e)] });
  }
  const rows: WhoRow[] = [...byDay.values()]
    .sort((a, b) => a.d.localeCompare(b.d))
    .map((x) => ({ name: fmtDayName(x.d), cells: [x.seats.join(', ')] }));
  const n = (holOnly ? st?.hol : st?.total) ?? 0;
  const note = undated(n, rows.length, baseOf(c, p.id, holOnly));
  return { heads: ['Θέση'], rows, n, ...(note ? { note } : {}) };
}

/** Each record with the days it adds (a day of two records counts for the first). */
export function spanList(c: Ctx, l: Status[]): Listed {
  const sorted = [...l].sort((a, b) => a.from.localeCompare(b.from));
  const seen: Status[] = [];
  let total = 0;
  const rows: WhoRow[] = sorted.map((x) => {
    seen.push(x);
    const now = daysOfStatuses(seen, c.period.from, c.period.to);
    const added = now - total;
    total = now;
    return { name: statusLbl(x, c.s.settings.lists), cells: [range(x), fmtNum(added)] };
  });
  return { heads: ['Από–Ως', 'Μέρες'], rows, n: total };
}

function canList(c: Ctx, p: Person): Listed {
  const from = startFor(c, p);
  const window = from > c.period.to ? 0 : daysIn(from, c.period.to).length;
  const blocked = statusesOf(live(c.s), p.id)
    .filter((x) => noDutyOf(x, c.s.settings.lists) && TYPES[x.type].cat !== 'out' && !x.pending)
    .map((x) => ({ ...x, to: x.open ? c.period.to : x.to }))
    .filter((x) => x.from <= c.period.to && x.to >= from);
  const seen: Status[] = [];
  let total = 0;
  const rows: WhoRow[] = blocked.map((x) => {
    seen.push(x);
    const now = daysOfStatuses(seen, from, c.period.to);
    const added = now - total;
    total = now;
    return { name: statusLbl(x, c.s.settings.lists), cells: [range(x), fmtNum(added)] };
  });
  return { heads: ['Από–Ως', 'Μέρες εκτός'], rows, n: canDays(c, p), note: 'Μέρες του διαστήματος: ' + fmtNum(window) };
}

const lastList = (c: Ctx, p: Person): Listed => {
  const l = lastDuty(c, p.id);
  if (!l) return nothing;
  const post = l.k ? postBy(c.s, l.k) : undefined;
  return {
    heads: ['Θέση'],
    rows: [{ name: dmy(l.d), cells: [post ? postTxt(post) : ''] }],
    n: dayOrd(c.period.ref) - dayOrd(l.d),
  };
};

const dischList = (c: Ctx, p: Person): Listed => {
  const d = leaveDayOf(c, p);
  if (!d) return nothing;
  return {
    heads: [],
    rows: d.why.map((w) => ({ name: w, cells: [] })),
    n: dayOrd(d.on) - dayOrd(c.period.ref),
    note: 'Μέρα απόλυσης: ' + dmy(d.on),
  };
};

const PER: Record<string, (c: Ctx, p: Person) => Listed> = {
  'pd.duty': (c, p) => dutyList(c, p, false),
  'pd.hol': (c, p) => dutyList(c, p, true),
  'pd.away': (c, p) => spanList(c, awayIn(c, p)),
  'pd.leave': (c, p) => spanList(c, leavesIn(c, p)),
  'pd.med': (c, p) => spanList(c, medIn(c, p)),
  'pd.pun': (c, p) => ({
    heads: ['Ποινή'],
    rows: punIn(c, p).map((x) => ({ name: dm(x.from), cells: [statusLbl(x, c.s.settings.lists)] })),
    n: punIn(c, p).length,
  }),
  'pd.can': canList,
  'dt.last': lastList,
  'dt.disch': dischList,
};

/** The list behind the number of column `col` for one soldier. */
export function perList(c: Ctx, col: ColDef, p: Person): Listed {
  const f = col.list ?? PER[col.id];
  if (f) return f(c, p);
  if (col.id === 'pd.diff') {
    const mean = c.meanDuty;
    const v = col.per!(c, p);
    return {
      ...nothing,
      n: typeof v === 'number' ? v : 0,
      ...(mean !== null ? { note: 'Υπηρεσίες: ' + fmtNum(c.duties(p.id)) + ' · Μέσος όρος: ' + fmtNum(mean, 1) } : {}),
    };
  }
  const v = col.per?.(c, p);
  return { ...nothing, n: typeof v === 'number' ? v : 0 };
}
