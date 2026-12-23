// Duty totals of a period (prototype): the same table for soldiers and cadre.
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { addDays, dm, dmy, MONTHS, weekday, type ISODate } from '../../../../shared/dates';
import { isHol } from '../../../../shared/rules';
import { bucketsOf, tallyRows, type Split, type TallyCol, type TallyPerson, type TallyRow } from '../../../../core/cadre/dutyTally';
import { useNav, useStore } from '../../../shared/model';
import { Button, DateField, Segmented } from '../../../shared/ui';

const DOW = ['Κυρ', 'Δευ', 'Τρι', 'Τετ', 'Πεμ', 'Παρ', 'Σαβ'];
const monOf = (ym: string) => MONTHS[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4);
const val = (r: TallyRow, k: string): number | string =>
  k === '_t' ? r.total : k === '_w' ? r.total - r.hol : k === '_h' ? r.hol : k === '_l' ? r.last || '' : k === '_n' ? r.next || '9' : r.cells[k]?.n || 0;
const avg = (n: number, of: number) => (of ? (n / of).toLocaleString('el-GR', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) : '');
const last = (ym: string) => addDays(addDays(ym + '-28', 4).slice(0, 7) + '-01', -1);

export function DutyTotals({ people, cols, find, keep, word }: { people: TallyPerson[]; cols: TallyCol[]; find: ReactNode; keep: (key: string) => boolean; word: string }) {
  const { state, today } = useStore();
  const nav = useNav();
  const by = (nav.params.dtby || 's') as Split;
  const all = people.flatMap((p) => p.days.map((x) => x.d));
  const min = all.reduce((a, b) => (a < b ? a : b), today), max = all.reduce((a, b) => (a > b ? a : b), today);
  const ym = today.slice(0, 7);
  const prev = addDays(ym + '-01', -1).slice(0, 7);
  const prev3 = addDays(prev + '-01', -1).slice(0, 7);
  const mon = addDays(today, -((weekday(today) + 6) % 7));
  const chips: [string, ISODate, ISODate][] = [
    ['Όλες', min, max], ['Αυτή η εβδομάδα', mon, addDays(mon, 6)], ['Αυτός ο μήνας', ym + '-01', last(ym)], ['Προηγούμενος μήνας', prev + '-01', last(prev)],
    ['3 μήνες', prev3 + '-01', last(ym)], ['Αυτός ο χρόνος', ym.slice(0, 4) + '-01-01', ym.slice(0, 4) + '-12-31'],
  ];
  const from = String(nav.params.dtf || min), to = String(nav.params.dtt || max);
  const [sort, setSort] = useState<{ k: string; dir: 1 | -1 } | null>(null);
  const [open, setOpen] = useState('');
  const rows = useMemo(() => {
    const l = tallyRows(people, from, to, by, today).filter((r) => keep(r.key));
    return sort ? l.sort((a, b) => { const x = val(a, sort.k), y = val(b, sort.k); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir; }) : l;
  }, [people, from, to, by, keep, sort]);
  const mid = by === 's' ? cols.map((c) => ({ id: c.id, l: <>{c.short}</>, tip: c.name, hol: false })) : bucketsOf(from, to, by).map((b) =>
    by === 'm' ? { id: b, l: <>{MONTHS[+b.slice(5) - 1].slice(0, 3)} {b.slice(2, 4)}</>, tip: monOf(b), hol: false }
    : by === 'w' ? { id: b, l: <>{dm(b)}</>, tip: dmy(b) + ' – ' + dmy(addDays(b, 6)), hol: false }
    : { id: b, l: <>{+b.slice(8)}<small>{DOW[weekday(b)]}</small></>, tip: dmy(b), hol: isHol(state.settings, b) });
  const sum = (k: string) => rows.reduce((n, r) => n + Number(val(r, k)), 0);
  const lead = [['_t', 'Σύνολο'], ['_w', 'Καθημ.'], ['_h', 'ΣΚ / αργίες']] as const;
  const H = (k: string, l: ReactNode, cls: string, tip?: string) => (
    <th key={k} className={'dtot__c dtot__h ' + cls} aria-sort={sort?.k === k ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="chk__sort" data-tip={tip} onClick={() => setSort({ k, dir: sort?.k === k ? (sort.dir === 1 ? -1 : 1) : -1 })}>{l}{sort?.k === k ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''}</button>
    </th>
  );
  const cell = (r: TallyRow, id: string) => {
    const x = r.cells[id];
    if (!x) return by === 'd' ? '' : '·';
    return by === 'd' ? x.codes.join('/') : by === 's' ? x.n : <>{x.n}{x.hol > 0 && <span className="dtot__mh"> ({x.hol})</span>}</>;
  };
  const ends = by === 's';
  return (
    <div className="dtot">
      <div className="dtot__bar">
        <div className="dtot__chips">
          {chips.map(([l, f, t]) => (
            <button key={l} type="button" className="dtot__chip" aria-pressed={f === from && t === to} onClick={() => nav.set({ dtf: f, dtt: t })}>{l}</button>
          ))}
        </div>
        <span style={{ flex: 1 }} />
        <Button variant="outline">Αποθήκευση σε Excel</Button>
        <Button variant="outline">Εκτύπωση</Button>
      </div>
      <div className="dtot__bar dtot__bar--range">
        <div className="dtot__range">
          <span>Από</span><DateField aria-label="Από" value={from} onChange={(e) => nav.set({ dtf: e.target.value, dtt: e.target.value > to ? e.target.value : to })} />
          <span>Έως</span><DateField aria-label="Έως" value={to} min={from} onChange={(e) => nav.set({ dtf: from, dtt: e.target.value })} />
        </div>
        <Segmented small label="Στήλες" value={by} onChange={(v: string) => nav.set({ dtby: v })}
          items={[{ value: 's', label: 'Ανά υπηρεσία' }, { value: 'd', label: 'Ανά μέρα' }, { value: 'w', label: 'Ανά εβδομάδα' }, { value: 'm', label: 'Ανά μήνα' }]} />
      </div>
      {find}
      <div className="dtot__box">
        <table className={'dtot__table dtot__table--' + by}>
          <thead>
            <tr>
              <th className="dtot__c dtot__h dtot__name">Ονοματεπώνυμο</th>
              {lead.map(([k, l], i) => H(k, l, 'dtot__l dtot__l' + i))}
              {mid.map((v) => H(v.id, v.l, v.hol ? 'dtot__we' : '', v.tip))}
              {ends && H('_l', 'Τελευταία', '')}
              {ends && H('_n', 'Επόμενη', '')}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <Fragment key={r.key}>
                <tr className={r.total ? '' : 'dtot__zero'}>
                  <th className="dtot__c dtot__name"><button type="button" className="dtot__who" aria-expanded={open === r.key} onClick={() => setOpen(open === r.key ? '' : r.key)}><b>{r.rank}</b> {r.name}</button></th>
                  <td className="dtot__c dtot__l dtot__l0">{r.total}</td>
                  <td className="dtot__c dtot__l dtot__l1">{r.total - r.hol || '·'}</td>
                  <td className="dtot__c dtot__l dtot__l2">{r.hol || '·'}</td>
                  {mid.map((v) => <td key={v.id} className={'dtot__c' + (v.hol ? ' dtot__we' : '')}>{cell(r, v.id)}</td>)}
                  {ends && <td className="dtot__c">{r.last ? dm(r.last) : '—'}</td>}
                  {ends && <td className="dtot__c">{r.next ? dm(r.next) : '—'}</td>}
                </tr>
                {open === r.key && (
                  <tr><td colSpan={mid.length + 6} className="dtot__c dtot__days">
                    {[...new Set(r.days.map((x) => x.d.slice(0, 7)))].map((m) => (
                      <div key={m} className="dtot__month"><b>{monOf(m)}</b><div className="dtot__dl">
                        {r.days.filter((x) => x.d.startsWith(m)).map((x) => <span key={x.d} className={x.hol ? 'dtot__mh' : ''} data-tip={x.hol || undefined}>{DOW[weekday(x.d)]} {dm(x.d)} {x.codes.join('/')}</span>)}
                      </div></div>
                    ))}
                  </td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
          <tfoot>
            {['Σύνολο · ' + rows.length + ' ' + word, 'Μέσος όρος'].map((l, i) => {
              const f = (k: string) => (i ? avg(sum(k), rows.length) : sum(k));
              return (
                <tr key={i}>
                  <th className="dtot__c dtot__name dtot__f">{l}</th>
                  {lead.map(([k], j) => <td key={k} className={'dtot__c dtot__f dtot__l dtot__l' + j}>{f(k)}</td>)}
                  {mid.map((v) => <td key={v.id} className="dtot__c dtot__f">{i && by === 'd' ? '' : f(v.id)}</td>)}
                  {ends && <td className="dtot__c dtot__f" colSpan={2} />}
                </tr>
              );
            })}
          </tfoot>
        </table>
      </div>
      <p className="note dtot__note">Μετρούν και οι υπηρεσίες που είναι ήδη στο πρόγραμμα ως {dm(to < max ? to : max)}.{by === 'w' || by === 'm' ? ' Σε παρένθεση: ΣΚ και αργίες.' : ''}</p>
    </div>
  );
}
