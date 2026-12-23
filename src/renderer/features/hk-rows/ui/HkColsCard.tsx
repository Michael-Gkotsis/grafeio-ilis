// The «Δικές μου στήλες» card: the user's own ΗΚΑΙ columns (Ρυθμίσεις › Μονάδα και έντυπα), next to «Γραμμές της ΗΚΑΙ».
// Purpose: `HkColsCard` lists the columns with a name, a group (Κωλυόμενοι or Απόντες) and an optional short name, and
//   saves them with one `setHkCols` command. A new column goes at the end of its group, just before the group total, in
//   the app and in the Excel. The user picks it in the duty form, in the leave kinds and in the κωλυόμενος declaration.
// Does NOT: count anything (core/people/hkCols.ts and core/duty/hkaiCount.ts do) or write the Excel (main/shared/forms/hkaiCols.ts).
// Owner layer: renderer/features/hk-rows. Why: ported from main (screens/hkcols.ts, #356, 17/11).
// Covering test: test/hk-own-cols.test.ts, test/ux-names.test.ts.
import { useEffect, useState } from 'react';
import { HK_COLS_MAX, hkColsOf } from '../../../../shared/ranks';
import { HK_COL_NAME_MAX, HK_COL_SHORT_MAX, type HkColInput } from '../../../../shared/hkCols';
import { HK } from '../../../../shared/unit';
import { requestLeave, usePending } from '../../../shared/lib/pending';
import { fnShown } from '../../../shared/lib/functions';
import { useNav, useStore } from '../../../shared/model';
import { goneUsers } from '../model/hkShown';
import { Alert, Button, Card, Segmented, useToast } from '../../../shared/ui';

const GRP: ['kol' | 'abs', string][] = [
  ['kol', 'Κωλυόμενοι'],
  ['abs', 'Απόντες'],
];

/** The rows being edited, the saved ones and the save action; the card leaves with the pending bar when it is dirty. */
function useHkColsState() {
  const { state, run } = useStore();
  const toast = useToast();
  const saved: HkColInput[] = hkColsOf(state.settings.lists).map((x) => ({
    key: x.key,
    name: x.name,
    grp: x.grp,
    short: x.short || '',
  }));
  const [rows, setRows] = useState<HkColInput[]>(saved);
  const sig = JSON.stringify(saved);
  // why: the rows follow the saved list when it changes elsewhere (undo, import)
  useEffect(() => setRows(saved), [sig]);
  const dirty = JSON.stringify(rows) !== sig;
  const save = async () => {
    const ok = await run({ t: 'setHkCols', cols: rows.map((x) => ({ ...x, name: x.name.trim() })) }, false);
    if (ok) toast({ text: 'Οι δικές σου στήλες της ' + HK() + ' αποθηκεύτηκαν.' });
    return !!ok;
  };
  usePending(dirty, { label: 'Δικές μου στήλες', save, discard: () => setRows(saved) });
  return { rows, setRows, saved, dirty, save };
}

/** One column: name, group, short name and «Διαγραφή». */
function colRow(
  x: HkColInput,
  i: number,
  set: (i: number, patch: Partial<HkColInput>) => void,
  drop: (i: number) => void,
  onLeave: (() => void) | null,
) {
  return (
    <div key={x.key || 'n' + i} className="field-row" style={{ alignItems: 'flex-end' }}>
      <div className="field" style={{ flex: '2 1 200px' }}>
        <label className="field__label" htmlFor={'hc-n' + i}>
          Όνομα
        </label>
        <input
          id={'hc-n' + i}
          className="ui-input"
          maxLength={HK_COL_NAME_MAX}
          placeholder="π.χ. Καραντίνα"
          value={x.name}
          onChange={(e) => set(i, { name: e.target.value })}
        />
      </div>
      <div className="field" style={{ flex: 'none' }}>
        <span className="field__label">Ομάδα</span>
        <Segmented
          value={x.grp}
          onChange={(grp) => set(i, { grp })}
          items={GRP.map(([value, label]) => ({ value, label }))}
        />
      </div>
      <div className="field" style={{ flex: '1 1 110px' }}>
        <label className="field__label" htmlFor={'hc-s' + i}>
          Συντομία
        </label>
        <input
          id={'hc-s' + i}
          className="ui-input"
          maxLength={HK_COL_SHORT_MAX}
          placeholder="προαιρετικό"
          value={x.short || ''}
          onChange={(e) => set(i, { short: e.target.value })}
        />
      </div>
      {onLeave && x.key && x.grp === 'abs' && (
        <Button size="sm" variant="outline" onClick={() => onLeave()}>
          Είδος άδειας για αυτή τη στήλη…
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={() => drop(i)}>
        Σβήσε
      </Button>
    </div>
  );
}

/** The card of the user's own ΗΚΑΙ columns. */
export function HkColsCard() {
  const { rows, setRows, saved, dirty, save } = useHkColsState();
  const set = (i: number, patch: Partial<HkColInput>) =>
    setRows(rows.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const nav = useNav();
  // P-044: the leave kind that counts in an own column is made in «Είδη άδειας»; the row opens that list straight
  // (PA.1: it lives in Καταστάσεις › Άδειες › Λίστες now; a feature may not import another, so the route is written here)
  const toLeaveKinds = () =>
    requestLeave(() => nav.go('records', { stTab: 'leave', leaveTab: 'lists', list: 'leaveKinds' }));
  const { settings } = useStore().state;
  const leave = fnShown(settings, 'records.leave') ? toLeaveKinds : null;
  const gone = saved.filter((x) => !rows.some((r) => r.key === x.key));
  return (
    <Card title="Δικές μου στήλες">
      <p className="note" style={{ marginTop: 0 }}>
        Η νέα στήλη μπαίνει στο τέλος της ομάδας της, ακριβώς πριν από το «Σύνολο απόντων» ή το «Σύνολο κωλυομένων». Ο
        τύπος του συνόλου και οι «Διαθέσιμοι» τη μετράνε.
      </p>
      {rows.length === 0 && <p className="muted">Δεν έχεις δικές σου στήλες. Η {HK()} βγαίνει όπως το έντυπο.</p>}
      {rows.map((x, i) => colRow(x, i, set, (k) => setRows(rows.filter((_, j) => j !== k)), leave))}
      {gone.length > 0 && (
        <Alert tone="warn">
          <span>
            Θα σβηστεί{gone.length > 1 ? 'ν οι στήλες ' : ' η στήλη '}
            {gone.map((x) => '«' + x.name + '»').join(', ')}. Ό,τι τη χρησιμοποιούσε ({goneUsers(settings)}) γυρνά στην
            προεπιλογή του και το Ιστορικό το γράφει· κανείς δεν χάνεται από την {HK()}.
          </span>
        </Alert>
      )}
      <div className="toolbar">
        <Button
          size="sm"
          variant="outline"
          disabled={rows.length >= HK_COLS_MAX}
          why={'Το πολύ ' + HK_COLS_MAX + ' δικές σου στήλες'}
          onClick={() => setRows([...rows, { name: '', grp: 'kol', short: '' }])}
        >
          + Νέα στήλη
        </Button>
        {dirty && (
          <>
            <Button size="sm" onClick={save}>
              Αποθήκευση
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRows(saved)}>
              Άκυρο
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
