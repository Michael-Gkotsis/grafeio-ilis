// The sheets of the Excel book «ΑΔΕΙΕΣ-ΑΠΑΛΛΑΓΕΣ ΣΤΕΛΕΧΩΝ» (a new file, apart from ΣΤΕΛΕΧΗ.xlsx).
//
// Purpose: `leaveSheets` builds the rows of the all-members sheet and, for one member, the leave and exemption sheets.
// Does NOT: write the file (main/excelCadre.ts does) or compute the balances (balance.ts does).
// Owner layer: core/cadre. Why: split from balance.ts to keep it under the file-size limit.
// Covering test: test/cadre-balance.test.ts.
import { dmy, type ISODate } from '../lib/dates';
import { rankTxt } from '../people/ranks';
import type { AppState } from '../model/state';
import type { RosterSheet } from '../model/rosterSheet';
import { upper } from '../lib/text';
import { apalCard, apalLedger, cadreSummary, leaveCfgOf, quotaBalances } from './balance';
import { orderedCadre } from './cadre';

// The sheet names are shown in capitals as they are
export const LEAVE_SHEET_NAMES = { all: 'ΥΠΟΛΟΙΠΑ', apal: 'ΚΑΡΤΕΛΑ ΑΠΑΛΛΑΓΩΝ', one: 'ΑΔΕΙΕΣ ΣΤΕΛΕΧΟΥΣ' };
export function leaveSheets(s: AppState, year: number, today: ISODate, cid?: string): RosterSheet[] {
  const cfg = leaveCfgOf(s.settings);
  const act = orderedCadre(s.cadreList || []).filter((c) => c.active);
  const sums = new Map(act.map((c) => [c.id, cadreSummary(s, c, year, today)]));
  const qs = cfg.quotas.filter(
    (q) => q.all || act.some((c) => sums.get(c.id)!.quotas.some((b) => b.quota.id === q.id)),
  );
  const up = upper;
  const head = [
    'Α/Α',
    'ΒΑΘΜΟΣ',
    'Ο/Σ',
    'ΕΠΙΘΕΤΟ',
    'ΟΝΟΜΑ',
    ...qs.flatMap((q): string[] => [up(q.name) + ': ΔΙΚΑΙΟΥΤΑΙ', up(q.name) + ': ΕΧΕΙ ΠΑΡΕΙ', up(q.name) + ': ΜΕΝΟΥΝ']),
    'ΑΠΑΛΛΑΓΕΣ: ΜΕΝΟΥΝ',
  ];
  const rows: (string | number)[][] = act.map((c, i) => {
    const sm = sums.get(c.id)!;
    return [
      i + 1,
      rankTxt(c),
      c.spec || '',
      c.last,
      c.first,
      ...qs.flatMap((q): (string | number)[] => {
        const b = sm.quotas.find((x) => x.quota.id === q.id);
        return b ? [b.entitled, b.used, b.left] : ['', '', ''];
      }),
      sm.apal,
    ];
  });
  const out: RosterSheet[] = [
    { name: LEAVE_SHEET_NAMES.all, title: 'ΑΔΕΙΕΣ ΚΑΙ ΑΠΑΛΛΑΓΕΣ ΣΤΕΛΕΧΩΝ ' + year, head, rows },
  ];
  const c = cid ? (s.cadreList || []).find((x) => x.id === cid) : undefined;
  if (c) {
    const who = [rankTxt(c), c.last, c.first].filter(Boolean).join(' ');
    const card = apalCard(apalLedger(s, c, today), year, cfg.apalExpire);
    out.push({
      name: LEAVE_SHEET_NAMES.one,
      title: 'ΑΔΕΙΕΣ ' + year + ' · ' + who,
      head: ['ΕΙΔΟΣ', 'ΔΙΚΑΙΟΥΤΑΙ', 'ΕΧΕΙ ΠΑΡΕΙ', 'ΜΕΝΟΥΝ'],
      rows: quotaBalances(s, c.id, year, undefined, today).map((b) => [b.quota.name, b.entitled, b.used, b.left]),
    });
    const lines: (string | number)[][] = [];
    if (card.opening) lines.push(['', 'ΥΠΟΛΟΙΠΟ ΑΠΟ ΠΕΡΣΙ', '', '', card.opening]);
    for (const r of card.rows) lines.push([dmy(r.d), r.what, r.gain || '', r.take || '', r.left]);
    out.push({
      name: LEAVE_SHEET_NAMES.apal,
      title: 'ΚΑΡΤΕΛΑ ΑΠΑΛΛΑΓΩΝ ' + year + ' · ' + who,
      head: ['ΜΕΡΑ', 'ΤΙ ΕΓΙΝΕ', 'ΚΕΡΔΙΣΕ', 'ΠΗΡΕ', 'ΜΕΝΟΥΝ'],
      rows: lines,
    });
  }
  return out;
}
