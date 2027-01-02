// The «Άδειες και απαλλαγές» tab of the cadre card (Michael, 17/11, a sergeant's proposal).
// Purpose: `LeaveTab` shows the leave balances of one year (a tile per kind), the extra leaves and the balance from last year,
//   and the exemptions card (what each duty gave, what each «Απαλλαγή» status took).
// Does NOT: compute the numbers (core/cadre/balance.ts) or write the Excel file (main does).
// Owner layer: renderer/widgets/cadre-sheet. Why: ported from main (screens/cadreLeave.ts); the settings box moved to
//   pages/settings/ui/sections/CadreLeaveCard.tsx.
// Covering test: test/cadre-leave-screens.test.ts, test/cadre-balance.test.ts.
import { useMemo, useState } from 'react';
import { apalDue, dueCell, type ApalDue } from '../../../../core/cadre/apalDue';
import { readyLeaveTiles } from '../../../../core/cadre/leaveTiles';
import { cadreHome } from '../../../../core/cadre/officeOf';
import type { ApalRow, QuotaBal } from '../../../../core/cadre/balance';
import { APAL, apalCard, apalLedger, daysTxt, leaveCfgOf, quotaBalances } from '../../../../shared/cadreBalance';
import { dm } from '../../../../shared/dates';
import type { Cadre, CadreGrant } from '../../../../shared/domain';
import { FekLink, useReadOnly, useStore, Writable } from '../../../shared/model';
import { fileWhere, folderAction } from '../../../shared/lib/folderTail';
import { fnShown } from '../../../shared/lib/functions';
import { Badge, Button, Select, useToast, type ValueEvent } from '../../../shared/ui';
import { countedPrev } from '../model/leavePrev';
import { GrantDialog, type GrantKind } from './GrantDialog';
import { ReadyLeaveTile } from './ReadyLeaveTile';
import { LeaveTile } from './LeaveTile';
import { UnitSettingsLink } from './UnitSettingsLink';

/** Props of `LeaveTab`. `onApal` opens the status dialog on «Απαλλαγή». */
export interface LeaveTabProps {
  c: Cadre;
  year: number;
  setYear: (year: number) => void;
  years: number[];
  onApal: () => void;
}

type GrantAsk = { kind: GrantKind; grant?: CadreGrant } | null;

/** The year picker and the button of the Excel card of the member. */
function LeaveTop({ c, year, setYear, years }: Omit<LeaveTabProps, 'onApal'>) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const exportXl = async () => {
    setBusy(true);
    try {
      const r = await window.api.exportCadreLeave(year, c.id);
      toast(
        r.ok
          ? {
              text: 'Βγήκε ' + fileWhere(r.file) + ': υπόλοιπα αδειών και καρτέλα απαλλαγών.',
              actions: [folderAction()],
            }
          : { tone: 'bad', title: 'Δεν βγήκε.', text: r.error },
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="lv__top">
      {/* biome-ignore lint/a11y/noLabelWithoutControl: the Select inside the label is its control */}
      <label className="lv__year">
        <b>Έτος</b>
        <Select
          className="ui-select"
          aria-label="Έτος"
          value={String(year)}
          onChange={(e: ValueEvent) => setYear(Number(e.target.value))}
        >
          {years.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </Select>
      </label>
      {/* a paper: none in a read-only office (Office levels 1.7) */}
      <Writable>
        <Button variant="outline" size="sm" disabled={busy} onClick={exportXl}>
          {busy ? 'Δημιουργία…' : 'Αποθήκευση σε Excel'}
        </Button>
      </Writable>
    </div>
  );
}

/** The extra leaves and the balances from last year of the year, each with «Αλλαγή» and «Διαγραφή». */
function GrantList({
  grants,
  bals,
  onChange,
}: {
  grants: CadreGrant[];
  bals: QuotaBal[];
  onChange: (g: CadreGrant) => void;
}) {
  const { state, run, undoMark } = useStore();
  const toast = useToast();
  // in a total: the quota names of his own office
  const cfg = leaveCfgOf(cadreHome(state, grants[0]?.cid ?? '').settings);
  const qname = (id: string) => cfg.quotas.find((q) => q.id === id)?.name || id;
  const del = async (g: CadreGrant) => {
    if (await run({ t: 'deleteCadreGrant', id: g.id }, false)) toast({ text: 'Διαγράφηκε', actions: [undoMark()] });
  };
  // last year's days written by hand: what the app counts, and the button that goes back to it
  const back = async (g: CadreGrant, counted: number) => {
    if (await run({ t: 'deleteCadreGrant', id: g.id }, false))
      toast({ text: 'Από πέρσι: ' + daysTxt(counted) + ', όπως τις μετρά η εφαρμογή', actions: [undoMark()] });
  };
  const countedOf = (g: CadreGrant) => (g.kind === 'carry' ? countedPrev(bals, g.quota)?.counted : undefined);
  return (
    <ul className="rec lv__grants">
      {grants.map((g) => ({ g, counted: countedOf(g) })).map(({ g, counted }) => (
        <li key={g.id}>
          <div>
            <b>{qname(g.quota)}</b> · {g.kind === 'carry' ? 'από πέρσι' : 'έξτρα'}{' '}
            <b>
              {g.days > 0 ? '+' : ''}
              {daysTxt(g.days)}
            </b>
            {g.note ? <small>{g.note}</small> : ''}
            {counted != null && <small>Η εφαρμογή μετρά {daysTxt(counted)}.</small>}
          </div>
          <Writable>
            {counted != null && (
              <Button size="sm" variant="outline" onClick={() => back(g, counted)}>
                Όπως τις μετρά η εφαρμογή
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => onChange(g)}>
              Αλλαγή
            </Button>
            <Button size="sm" variant="ghost" onClick={() => del(g)}>
              Σβήσε
            </Button>
          </Writable>
        </li>
      ))}
    </ul>
  );
}

/** The cell «Πάρ’ την ως»: the take day, or the last day (bold when it is near or past). */
function DueCell({ x, today }: { x: ApalDue | undefined; today: string }) {
  const { text, warn } = dueCell(x, today);
  return <td className={'num' + (warn ? ' lv-due' : '')}>{text}</td>;
}

/** The table of the exemptions card: opening balance, then one row per move with the running balance. */
function LedgerTable({
  card,
  year,
  onStart,
  due,
  today,
}: {
  /** The last day of each duty row; null = the column is off in the settings. */
  due: Map<ApalRow, ApalDue> | null;
  today: string;
  card: ReturnType<typeof apalCard>;
  year: number;
  onStart: (id?: string) => void;
}) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className={'lv-table' + (due ? ' lv-table--due' : '')}>
        <thead>
          <tr>
            <th>Μέρα</th>
            <th>Τι έγινε</th>
            {due && (
              <th>
                Πάρ’ την ως <FekLink id="apalDue" />
              </th>
            )}
            <th className="r">Κέρδισε</th>
            <th className="r">Πήρε</th>
            <th className="r">Μένουν</th>
          </tr>
        </thead>
        <tbody>
          {card.opening !== 0 && (
            <tr className="lv-open">
              <td />
              <td>Υπόλοιπο από πέρσι</td>
              {due && <td />}
              <td />
              <td />
              <td className="r">{daysTxt(card.opening)}</td>
            </tr>
          )}
          {card.rows.map((r, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the rows of the card have no id of their own; the place is the identity
            <tr key={i}>
              <td className="num">{dm(r.d)}</td>
              <td>
                {r.what}
                <Writable>
                  {r.kind === 'start' && r.id && (
                    <>
                      {' '}
                      <button type="button" className="linkish" onClick={() => onStart(r.id)}>
                        Αλλαγή
                      </button>
                    </>
                  )}
                </Writable>
              </td>
              {due && <DueCell x={due.get(r)} today={today} />}
              <td className="r">{r.gain ? '+' + daysTxt(r.gain) : ''}</td>
              <td className="r">{r.take ? '−' + daysTxt(r.take) : ''}</td>
              <td className={'r' + (r.left < 0 ? ' lv-neg' : '')}>{daysTxt(r.left)}</td>
            </tr>
          ))}
          {!card.rows.length && (
            <tr>
              <td colSpan={due ? 6 : 5} className="muted" style={{ textAlign: 'center', padding: '12px' }}>
                Καμία κίνηση το {year}.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** The exemptions card of the year: the table of moves and the line that explains the rules. */
function ApalLedger({
  c,
  year,
  onApal,
  ask,
}: Pick<LeaveTabProps, 'c' | 'year' | 'onApal'> & { ask: (a: GrantAsk) => void }) {
  const { state, today } = useStore();
  // in a total: the rules and holidays of his own office, as on its own screen
  const own = cadreHome(state, c.id).settings;
  const cfg = leaveCfgOf(own);
  const ledger = useMemo(
    () => apalLedger(state, c, today),
    [state.cadreDuties, state.guards, state.dutyLog, state.cadreAbs, state.cadreGrants, state.settings, state.cadreList, c, today],
  );
  const card = useMemo(() => apalCard(ledger, year, cfg.apalExpire), [ledger, year, cfg.apalExpire]);
  const due = useMemo(
    () => (cfg.apalDue === false ? null : apalDue(ledger, own, cfg.apalExpire, today)),
    [ledger, own, cfg.apalDue, cfg.apalExpire, today],
  );
  const grantOf = (id?: string) => (state.cadreGrants || []).find((g) => g.id === id);
  const start = (state.cadreGrants || []).find((g) => g.cid === c.id && g.quota === APAL && g.year === year);
  // «κάθε υπηρεσία δίνει…» is said only while «Υπηρεσίες στελεχών» is open
  const duty = fnShown(state.settings, 'cadre.duty');
  const expires = cfg.apalExpire === 'year' ? '. Στο τέλος της χρονιάς οι απαλλαγές που έμειναν λήγουν' : '';
  return (
    <section className="lv-led" data-cadre-apal="">
      <div className="lv-led__head">
        <h3>Καρτέλα απαλλαγών</h3>
        <Badge tone={card.left < 0 ? 'bad' : 'ok'}>{daysTxt(card.left)} μένουν</Badge>
        <span style={{ flex: 1 }} />
        <Writable>
          {fnShown(state.settings, 'records.leave') && (
            <Button size="sm" onClick={onApal}>
              + Πήρε απαλλαγή…
            </Button>
          )}
        </Writable>
      </div>
      <LedgerTable card={card} due={due} today={today} year={year} onStart={(id) => ask({ kind: 'start', grant: grantOf(id) })} />
      <div className="lv-led__foot">
        <span>
          {duty ? (
            <>
              Κάθε υπηρεσία δίνει {daysTxt(cfg.apalPerDuty)} απαλλαγ{cfg.apalPerDuty === 1 ? 'ή' : 'ές'}
              {cfg.apalHolExtra ? ' (+' + daysTxt(cfg.apalHolExtra) + ' σε ΣΚ/αργία)' : ''} μόνη της. Η «Απαλλαγή» που
              γράφεις στις Καταστάσεις την αφαιρεί
              {expires}. Για ό,τι έγινε πριν από την εφαρμογή:{' '}
            </>
          ) : (
            <>
              Η «Απαλλαγή» που γράφεις στις Καταστάσεις αφαιρείται από εδώ{expires}. Για ό,τι έγινε πριν από την
              εφαρμογή:{' '}
            </>
          )}
        </span>
        <Writable>
          <Button size="sm" variant="outline" onClick={() => ask({ kind: 'start', grant: start })}>
            Αρχικό υπόλοιπο…
          </Button>
        </Writable>
      </div>
    </section>
  );
}

/** The tab: tiles of the year, the grants, the exemptions card and the dialog. */
export function LeaveTab({ c, year, setYear, years, onApal }: LeaveTabProps) {
  const { state, today } = useStore();
  const [dlg, setDlg] = useState<GrantAsk>(null);
  const bals = useMemo(
    () => quotaBalances(state, c.id, year, undefined, today),
    [state.cadreAbs, state.cadreGrants, state.settings, c.id, year, today],
  );
  const grants = (state.cadreGrants || []).filter((g) => g.cid === c.id && g.year === year && g.quota !== APAL);
  const carry = bals.reduce((sum, b) => sum + (b.prev?.days ?? b.carry), 0);
  // the button changes the number written by hand, when there is one
  const typed = grants.find((g) => g.kind === 'carry' && bals.some((b) => b.prev && b.quota.id === g.quota));
  const ready = useMemo(
    () => readyLeaveTiles(state, c.id, year, today),
    [state.cadreAbs, state.settings, c.id, year, today],
  );
  const ro = useReadOnly(); // a read-only office: the balance from last year as text, no button that opens the dialog
  return (
    <div className="lv" data-cadre-leave="">
      <LeaveTop c={c} year={year} setYear={setYear} years={years} />
      {bals.length || ready.length ? (
        <div className="lv-tiles">
          {bals.map((b) => (
            <LeaveTile key={b.quota.id} bal={b} year={year} today={today} />
          ))}
          {ready.map((t) => (
            <ReadyLeaveTile key={t.id} tile={t} />
          ))}
        </div>
      ) : (
        <p className="note" style={{ margin: 0 }}>
          Δεν υπάρχει είδος άδειας για το {year}. Όρισέ τα στις <UnitSettingsLink />.
        </p>
      )}
      <div className="lv__acts">
        <Writable>
          <Button variant="outline" size="sm" onClick={() => setDlg({ kind: 'extra' })}>
            + Έξτρα άδεια σε αυτόν…
          </Button>
        </Writable>
        {ro ? (
          <span>Υπόλοιπο από πέρσι: {daysTxt(carry)}</span>
        ) : (
          <Button variant="outline" size="sm" onClick={() => setDlg({ kind: 'carry', grant: typed })}>
            Υπόλοιπο από πέρσι: {daysTxt(carry)}
          </Button>
        )}
        <span className="muted" style={{ fontSize: '12px' }}>
          Οι μέρες του κάθε είδους αλλάζουν στις <UnitSettingsLink />.
        </span>
        <FekLink id="cadreKan" />
      </div>
      {grants.length > 0 && <GrantList grants={grants} bals={bals} onChange={(g) => setDlg({ kind: g.kind, grant: g })} />}
      <ApalLedger c={c} year={year} onApal={onApal} ask={setDlg} />
      {dlg && <GrantDialog c={c} year={year} kind={dlg.kind} grant={dlg.grant} onClose={() => setDlg(null)} />}
    </div>
  );
}
