// The «Κατάσταση» dialog of a cadre member.
// Purpose: `StatusDialog` adds or changes one status (a ΗΚΑΙ column) of a cadre member; one per day, a clash is replaced.
// Does NOT: write anything itself (the `addCadreAbs` command does).
// Owner layer: renderer/features/cadre-edit. Why: moved verbatim from screens/cadre.ts (Phase 5.3c).
// Covering test: test/cadre.test.ts, test/dialog-cases.test.ts.
import { useMemo, useState } from 'react';
import { addDays, dm } from '../../../../shared/dates';
import { cadreAbsKinds, rankTxt, type UserLists } from '../../../../shared/ranks';
import { HK, hkRowLabel } from '../../../../shared/unit';
import { cadreClash, cadreStatusOf, colShort, groupOfCol, type CadreGroup } from '../../../../shared/cadre';
import type { Cadre, CadreAbs } from '../../../../shared/domain';
import { useNav, useStore } from '../../../shared/model';
import {
  Alert,
  Button,
  DateRangeField,
  Dialog,
  Select,
  Why,
  useDirty,
  useToast,
  type ValueEvent,
} from '../../../shared/ui';
import { absRange } from '../../../entities/person';
import { useStatusWarnings } from '../model/useStatusWarnings';
import { StatusWarnings } from './StatusWarnings';
import { inText } from '../../../../core/lib/text';
import { cadreDutiesIn } from '../../../../core/cadre/dutyIn';
import { FreeDialog, findFill } from './FreeDialog';

/** Props of `StatusDialog`. */
export interface StatusDialogProps {
  c: Cadre;
  abs?: CadreAbs;
  /** A new status starts as «Απαλλαγή» for one day (the «+ Πήρε απαλλαγή…» button of the leave tab). */
  apal?: boolean;
  onClose: () => void;
}

/** The draft of the dialog. */
interface StatusDraft {
  kind: string;
  from: string;
  to: string;
  note: string;
}

/** What `kindField` needs. */
interface KindFieldProps {
  f: StatusDraft;
  setF: (f: StatusDraft) => void;
  group: (g: CadreGroup) => ReturnType<typeof cadreAbsKinds>;
  st: ReturnType<typeof cadreStatusOf>;
  c: Cadre;
  lists: UserLists | undefined;
}

/** The status dropdown (grouped) and the sentence that says how it counts in the ΗΚΑΙ. */
function kindField({ f, setF, group, st, c, lists }: KindFieldProps) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="ca-k">
        Κατάσταση (στήλη της {HK()})
      </label>
      <Select
        id="ca-k"
        className="ui-input"
        data-autofocus=""
        value={f.kind}
        onChange={(e: ValueEvent) => setF({ ...f, kind: e.target.value })}
      >
        {(['kol', 'apo', 'list'] as CadreGroup[]).map(
          (g) =>
            group(g).length > 0 && (
              <optgroup key={g} label={g === 'kol' ? 'Κωλυόμενοι' : g === 'apo' ? 'Απόντες' : 'Μόνο στη λίστα'}>
                {group(g).map(([k, l, col]) => (
                  <option key={k} value={k}>
                    {l}
                    {col ? ' (' + colShort(col, lists) + ')' : ''}
                  </option>
                ))}
              </optgroup>
            ),
        )}
      </Select>
      <span className="field__help">
        {st.group === 'list'
          ? 'Δεν μετρά στην ' + HK() + ', φαίνεται μόνο στη λίστα.'
          : 'Μετρά στην ' +
            HK() +
            ' στους ' +
            (st.group === 'kol' ? 'κωλυόμενους' : 'απόντες') +
            ', στήλη «' +
            colShort(st.col, lists) +
            '», γραμμή «' +
            hkRowLabel(c.hk) +
            '».'}
      </span>
    </div>
  );
}

/** The warning when the new status falls on days that already have one. */
function clashAlert(clash: CadreAbs[], lists: UserLists | undefined) {
  return (
    <Alert tone="warn">
      <span>
        Έχει ήδη {clash.map((a) => inText(cadreStatusOf(a, lists).label) + ' ' + absRange(a)).join(', ')}. Στην {HK()}{' '}
        μετρά μία κατάσταση τη μέρα: με «Αποθήκευση στη θέση της» η παλιά κόβεται σε αυτές τις μέρες και κρατά τις
        υπόλοιπες.
      </span>
    </Alert>
  );
}

/** The kinds to pick from. The current one stays in the list even when it was hidden in the settings. */
function kindOptions(abs: CadreAbs | undefined, lists: UserLists | undefined) {
  const kinds = cadreAbsKinds(lists);
  return abs && !kinds.some((k) => k[0] === abs.kind)
    ? [...kinds, ...cadreAbsKinds(lists, true).filter((k) => k[0] === abs.kind)]
    : kinds;
}

// Κατάσταση στελέχους = στήλη της ΗΚΑΙ. Μία τη μέρα: αν πέφτει πάνω σε άλλη, ρωτά και η νέα μπαίνει στη θέση της
export function StatusDialog({ c, abs, apal, onClose }: StatusDialogProps) {
  const { run, today, state } = useStore();
  const toast = useToast();
  const nav = useNav();
  const lists = state.settings.lists;
  const [f, setF] = useState({
    kind: abs?.kind || (apal ? 'apal' : 'ka'),
    from: abs?.from || today,
    to: abs?.to || (apal ? today : addDays(today, 4)),
    note: abs?.note || '',
  });
  const opts = kindOptions(abs, lists);
  const st = cadreStatusOf({ id: '', cid: c.id, ...f }, lists);
  const clash = cadreClash(state, { id: abs?.id, cid: c.id, from: f.from, to: f.to });
  const bad = f.to < f.from;
  const dirty = useDirty(f);
  // ⚠ a leave over the balance of the year, or an exemption with none left (does not block, Michael 17/11)
  const { over, apalOver } = useStatusWarnings(c, abs, f, bad);
  // Michael 4/12 (Q1): the duties he would keep inside the new status; the dialog asks before it saves
  const [freeAsk, setFreeAsk] = useState(false);
  const duties = useMemo(
    () => (bad ? [] : cadreDutiesIn(state, c.id, f.kind, f.from, f.to, today)),
    [state, c.id, f.kind, f.from, f.to, bad, today],
  );
  const save = async (free = false) => {
    const r = await run(
      {
        t: 'addCadreAbs',
        abs: { id: abs?.id, cid: c.id, ...f, note: f.note.trim() || undefined },
        replace: clash.length > 0,
        ...(free ? { free: true } : {}),
      },
      false,
    );
    if (r) {
      onClose();
      toast({
        text:
          rankTxt(c) +
          ' ' +
          c.last +
          ': ' +
          inText(st.label) +
          ' ' +
          dm(f.from) +
          (f.to !== f.from ? '–' + dm(f.to) : ''),
        ...(free && duties.length ? { actions: [findFill(duties[0], nav)] } : {}),
      });
    }
  };
  const group = (g: CadreGroup) => opts.filter((k) => groupOfCol(k[2], lists) === g);
  return (
    <Dialog
      title={(abs ? 'Αλλαγή κατάστασης: ' : 'Κατάσταση: ') + rankTxt(c) + ' ' + c.last}
      onClose={onClose}
      dirty={dirty && 'Η κατάσταση δεν αποθηκεύτηκε. Αν κλείσεις, χάνεται.'}
      footer={
        <>
          <Why text={bad && '«Έως» πριν από «Από»'} />
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={bad} why="«Έως» πριν από «Από»" onClick={() => (duties.length ? setFreeAsk(true) : save())}>
            {clash.length ? 'Αποθήκευση στη θέση της' : 'Αποθήκευση'}
          </Button>
        </>
      }
    >
      {freeAsk && (
        <FreeDialog
          list={duties}
          onClose={() => setFreeAsk(false)}
          onPick={(free: boolean) => {
            setFreeAsk(false);
            save(free);
          }}
        />
      )}
      {kindField({ f, setF, group, st, c, lists })}
      <DateRangeField from={f.from} to={f.to} onChange={(from: string, to: string) => setF({ ...f, from, to })} />
      <div className="field">
        <label className="field__label" htmlFor="ca-n">
          Παρατήρηση
        </label>
        <input
          id="ca-n"
          className="ui-input"
          value={f.note}
          onChange={(e: ValueEvent) => setF({ ...f, note: e.target.value })}
        />
      </div>
      <StatusWarnings over={over} apalOver={apalOver} />
      {clash.length > 0 && clashAlert(clash, lists)}
    </Dialog>
  );
}
