// Στελέχη › Υπηρεσίες στελεχών › «Έλεγχος» (prototype).
import { Fragment, useMemo, useState } from 'react';
import { dm, dmy, MONTHS, weekday } from '../../../../shared/dates';
import { monthLabel, shiftMonth } from '../../../../shared/cadrePlan';
import { rankTxt } from '../../../../shared/ranks';
import { cadreTally, type TallyRow } from '../../../../core/cadre/dutyTally';
import { useNav, useStore } from '../../../shared/model';
import { Button, Segmented } from '../../../shared/ui';
import { CadreFindBar } from './CadreFindBar';
import { useCadreFind } from '../model/useCadreFind';
import { groupChoices, matchCadre, sexChoices } from '../model/cadreFind';

const DOW = ['Κυρ', 'Δευ', 'Τρι', 'Τετ', 'Πεμ', 'Παρ', 'Σαβ'];
type Sort = { k: string; dir: 1 | -1 } | null;
const val = (r: TallyRow, k: string): number | string =>
  k === 'total' ? r.total : k === 'work' ? r.total - r.hol : k === 'hol' ? r.hol : k === 'last' ? r.last || '' : k === 'next' ? r.next || '9' : k.startsWith('m:') ? r.byMonth[k.slice(2)]?.n || 0 : r.bySvc[k] || 0;
const avg = (n: number, of: number) => (of ? (n / of).toLocaleString('el-GR', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) : '');

export function CadreCheckView() {
  const { state, today } = useStore();
  const nav = useNav();
  const F = useCadreFind();
  const per = String(nav.params.ckp || 'all');
  const by = nav.params.ckb === 'm' ? 'm' : 's';
  const ym = String(nav.params.cmonth || today.slice(0, 7));
  const [sort, setSort] = useState<Sort>(null);
  const [open, setOpen] = useState<string>(String(nav.params.cko || ''));
  const [from, to] = per === 'm' ? [ym + '-01', ym + '-31'] : per === 'y' ? [ym.slice(0, 4) + '-01-01', ym.slice(0, 4) + '-12-31'] : ['0000', '9999'];
  const t = useMemo(() => cadreTally(state, from, to, today), [state, from, to, today]);
  const rows = useMemo(() => {
    const l = t.rows.filter((r) => matchCadre(r.c, F.applied, state));
    if (!sort) return l;
    return [...l].sort((a, b) => { const x = val(a, sort.k), y = val(b, sort.k); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir; });
  }, [t, F.applied, sort, state]);
  const sum = (k: string) => rows.reduce((n, r) => n + Number(val(r, k)), 0);
  const mid = by === 'm' ? t.months.map((m) => ({ id: 'm:' + m, short: MONTHS[+m.slice(5) - 1].slice(0, 3) + ' ' + m.slice(2, 4), name: monthLabel(m) })) : t.cols;
  const H = ({ k, l, tip }: { k: string; l: string; tip?: string }) => (
    <th className={'ctally__c ctally__h' + (k === 'total' ? ' ctally__tot' : '')} aria-sort={sort?.k === k ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="chk__sort" data-tip={tip} onClick={() => setSort(sort?.k === k ? { k, dir: sort.dir === 1 ? -1 : 1 } : { k, dir: -1 })}>
        {l}{sort?.k === k ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''}
      </button>
    </th>
  );
  const step = (n: number) => nav.set({ cmonth: shiftMonth(ym, per === 'y' ? n * 12 : n) });
  return (
    <div className="ctally">
      <div className="plan__bar">
        <Segmented small label="Διάστημα" value={per} onChange={(v: string) => nav.set({ ckp: v === 'all' ? undefined : v })}
          items={[{ value: 'all', label: 'Όλες' }, { value: 'y', label: 'Έτος' }, { value: 'm', label: 'Μήνας' }, { value: 'r', label: 'Από – έως' }]} />
        {per !== 'all' && (
          <div className="plan__month">
            <Button variant="outline" size="icon" aria-label="Πριν" onClick={() => step(-1)}>‹</Button>
            <b>{per === 'y' ? ym.slice(0, 4) : monthLabel(ym)}</b>
            <Button variant="outline" size="icon" aria-label="Μετά" onClick={() => step(1)}>›</Button>
          </div>
        )}
        <Segmented small label="Στήλες" value={by} onChange={(v: string) => nav.set({ ckb: v === 'm' ? 'm' : undefined })}
          items={[{ value: 's', label: 'Ανά υπηρεσία' }, { value: 'm', label: 'Ανά μήνα' }]} />
        <span style={{ flex: 1 }} />
        <Button variant="outline">Αποθήκευση σε Excel</Button>
        <Button variant="outline">Εκτύπωση</Button>
      </div>
      <CadreFindBar find={F.find} onQ={(q) => F.set({ q })} onRank={(rank) => F.set({ rank })} onSex={(sex) => F.set({ sex })}
        grp={F.find.grp} groups={groupChoices(state.settings)} onGrp={(grp) => F.set({ grp })} sexes={sexChoices(state.cadreList)} />
      <div className="ctally__box">
        <table className="ctally__table">
          <thead>
            <tr>
              <th className="ctally__c ctally__h ctally__name">Στέλεχος</th>
              <H k="total" l="Σύνολο" />
              <H k="work" l="Καθημερινές" />
              <H k="hol" l="ΣΚ και αργίες" />
              {mid.map((v) => <H key={v.id} k={v.id} l={v.short} tip={v.name} />)}
              <H k="last" l="Τελευταία" />
              <H k="next" l="Επόμενη" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <Fragment key={r.c.id}>
                <tr className={'ctally__row' + (r.total ? '' : ' is-zero')}>
                  <th className="ctally__c ctally__name">
                    <button type="button" className="ctally__who" aria-expanded={open === r.c.id} onClick={() => setOpen(open === r.c.id ? '' : r.c.id)}>
                      <b>{rankTxt(r.c)}</b> {r.c.last} {r.c.first}
                    </button>
                  </th>
                  <td className="ctally__c ctally__tot">{r.total}</td>
                  <td className="ctally__c">{r.total - r.hol || '·'}</td>
                  <td className="ctally__c ctally__hol">{r.hol || '·'}</td>
                  {mid.map((v) => {
                    const m = by === 'm' ? r.byMonth[v.id.slice(2)] : undefined;
                    return <td key={v.id} className="ctally__c">{by === 'm' ? (m ? <>{m.n}{m.hol > 0 && <span className="ctally__mh"> ({m.hol})</span>}</> : '·') : r.bySvc[v.id] || '·'}</td>;
                  })}
                  <td className="ctally__c">{r.last ? dm(r.last) : '—'}</td>
                  <td className="ctally__c">{r.next ? dm(r.next) : '—'}</td>
                </tr>
                {open === r.c.id && (
                  <tr>
                    <td colSpan={mid.length + 6} className="ctally__c ctally__days">
                      {t.months.filter((m) => r.byMonth[m]).map((m) => (
                        <div key={m} className="ctally__month">
                          <b>{monthLabel(m)}</b>
                          <div className="ctally__dl">{r.days.filter((x) => x.d.startsWith(m)).map((x) => (
                            <span key={x.d} className={'ctally__day' + (x.hol ? ' ctally__day--hol' : '')} data-tip={dmy(x.d) + (x.hol ? ' · ' + x.hol : '')}>
                              {DOW[weekday(x.d)]} {dm(x.d)} {x.codes.join('/')}
                            </span>
                          ))}</div>
                        </div>
                      ))}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
          <tfoot>
            {(['Σύνολο', 'Μέσος όρος'] as const).map((l, i) => {
              const f = (k: string) => (i ? avg(sum(k), rows.length) : sum(k));
              return (
                <tr key={l}>
                  <th className="ctally__c ctally__name ctally__f">{l}{i ? '' : ' · ' + rows.length + ' στελέχη'}</th>
                  <td className="ctally__c ctally__f ctally__tot">{f('total')}</td>
                  <td className="ctally__c ctally__f">{f('work')}</td>
                  <td className="ctally__c ctally__f ctally__hol">{f('hol')}</td>
                  {mid.map((v) => <td key={v.id} className="ctally__c ctally__f">{f(v.id)}</td>)}
                  <td className="ctally__c ctally__f" colSpan={2} />
                </tr>
              );
            })}
          </tfoot>
        </table>
      </div>
      <p className="note ctally__note">Μετρούν και οι υπηρεσίες που είναι ήδη στο πρόγραμμα ως 31/12.{by === 'm' ? ' Σε παρένθεση: ΣΚ και αργίες.' : ''}</p>
    </div>
  );
}
