// The «Κατάσταση» dialog of a cadre member.
// Purpose: `StatusDialog` adds or changes one status (a ΗΚΑΙ column) of a cadre member; one per day, a clash is replaced.
// Does NOT: write anything itself (the `addCadreAbs` command does).
// Owner layer: renderer/features/cadre-edit. Why: moved verbatim from screens/cadre.ts (Phase 5.3c).
// Covering test: test/cadre.test.ts, test/dialog-cases.test.ts.
import { useState } from 'react';
import { addDays } from '../../../../shared/dates';
import { cadreAbsKinds, rankTxt, type UserLists } from '../../../../shared/ranks';
import { HK, hkRowLabel } from '../../../../shared/unit';
import { cadreClash, cadreStatusOf, colShort, groupOfCol, type CadreGroup } from '../../../../shared/cadre';
import type { Cadre, CadreAbs } from '../../../../shared/domain';
import { cadreAbsFn, fnShown } from '../../../shared/lib/functions';
import { useStore } from '../../../shared/model';
import { Alert, Button, DateRangeField, Dialog, Select, Why, useDirty, type ValueEvent } from '../../../shared/ui';
import { absRange } from '../../../entities/person';
import { useStatusWarnings } from '../model/useStatusWarnings';
import { StatusWarnings } from './StatusWarnings';
import { CadreLeaveFields } from './CadreLeaveFields';
import { useCadreLeaveDraft } from '../model/useCadreLeaveDraft';
import { inText } from '../../../../core/lib/text';
import { readyCadreOf } from '../../../../core/people/cadreAbsOwn';
import { isCadreReprimand, REPRIMAND_NOTE } from '../../../../core/people/reprimand';
import { FreeDialog } from './FreeDialog';
import { CadrePunFields, RecordDay } from './CadrePunFields';
import { punDraftOf, punOfDraft } from '../model/punDraft';
import { useStatusSave } from '../model/useStatusSave';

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
  group: (g: CadreGroup | 'more') => ReturnType<typeof cadreAbsKinds>;
  st: ReturnType<typeof cadreStatusOf>;
  c: Cadre;
  lists: UserLists | undefined;
  /** «ΗΚΑΙ» is open: the column words and the sentence show. */
  hkai: boolean;
  /** «Επίπληξη»: a record that counts nowhere. */
  record: boolean;
}

const GROUP_LABEL = { kol: 'Κωλυόμενοι', apo: 'Απόντες', list: 'Μόνο στη λίστα', more: 'Άλλες άδειες' };

/** The status dropdown (grouped) and the sentence that says how it counts in the ΗΚΑΙ. */
function kindField({ f, setF, group, st, c, lists, hkai, record }: KindFieldProps) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="ca-k">
        {hkai ? <>Κατάσταση (στήλη της {HK()})</> : 'Κατάσταση'}
      </label>
      <Select
        id="ca-k"
        className="ui-input"
        data-autofocus=""
        value={f.kind}
        onChange={(e: ValueEvent) => setF({ ...f, kind: e.target.value })}
      >
        {(['kol', 'apo', 'list', 'more'] as (CadreGroup | 'more')[]).map(
          (g) =>
            group(g).length > 0 && (
              <optgroup key={g} label={GROUP_LABEL[g]}>
                {group(g).map(([k, l, col]) => (
                  // P-058: cadre have no «Σχολείο»; the search «σχολ» finds the secondment
                  <option key={k} value={k} data-search={k === 'allh' ? 'σχολείο' : undefined}>
                    {l}
                    {col && hkai ? ' (' + colShort(col, lists) + ')' : ''}
                  </option>
                ))}
              </optgroup>
            ),
        )}
      </Select>
      {record ? <span className="field__help">{REPRIMAND_NOTE}</span> : hkai && countsHelp(st, c, lists)}
    </div>
  );
}

/** The sentence under the dropdown: where the status counts in the ΗΚΑΙ. */
function countsHelp(st: ReturnType<typeof cadreStatusOf>, c: Cadre, lists: UserLists | undefined) {
  return (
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
  );
}

/** «Από» / «Έως», or the one day of an «Επίπληξη». */
function daysField(f: StatusDraft, setF: (f: StatusDraft) => void, record: boolean) {
  return record ? (
    <RecordDay value={f.from} onChange={(from) => setF({ ...f, from, to: from > f.to ? from : f.to })} />
  ) : (
    <DateRangeField from={f.from} to={f.to} onChange={(from: string, to: string) => setF({ ...f, from, to })} />
  );
}

const noteField = (f: StatusDraft, setF: (f: StatusDraft) => void) => (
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
);

/** The warning when the new status falls on days that already have one. */
function clashAlert(clash: CadreAbs[], lists: UserLists | undefined, hkai: boolean) {
  const had = clash.map((a) => inText(cadreStatusOf(a, lists).label) + ' ' + absRange(a)).join(', ');
  return (
    <Alert tone="warn">
      {hkai ? (
        <span>
          Έχει ήδη {had}. Στην {HK()} μετρά μία κατάσταση τη μέρα: με «Αποθήκευση στη θέση της» η παλιά κόβεται σε αυτές
          τις μέρες και κρατά τις υπόλοιπες.
        </span>
      ) : (
        <span>
          {'Έχει ήδη ' +
            had +
            '. Μετρά μία κατάσταση τη μέρα: με «Αποθήκευση στη θέση της» η παλιά κόβεται σε αυτές τις μέρες και κρατά τις υπόλοιπες.'}
        </span>
      )}
    </Alert>
  );
}

/**
 * The kinds to pick from: those of the open status pages. The kind of the record stays in the list, also when it was
 * hidden in the settings or its page is closed.
 */
function kindOptions(abs: CadreAbs | undefined, settings: Parameters<typeof fnShown>[0] & { lists?: UserLists }) {
  const lists = settings.lists;
  const kinds = cadreAbsKinds(lists).filter((k) => k[0] === abs?.kind || fnShown(settings, cadreAbsFn(k[2])));
  return abs && !kinds.some((k) => k[0] === abs.kind)
    ? [...kinds, ...cadreAbsKinds(lists, true).filter((k) => k[0] === abs.kind)]
    : kinds;
}

/** «Άκυρο» and the save button. */
const footerButtons = (bad: boolean, replace: boolean, onClose: () => void, submit: () => void) => (
  <>
    <Why text={bad && '«Έως» πριν από «Από»'} />
    <Button variant="outline" onClick={onClose}>
      Άκυρο
    </Button>
    <Button disabled={bad} why="«Έως» πριν από «Από»" onClick={submit}>
      {replace ? 'Αποθήκευση στη θέση της' : 'Αποθήκευση'}
    </Button>
  </>
);

// Κατάσταση στελέχους = στήλη της ΗΚΑΙ. Μία τη μέρα: αν πέφτει πάνω σε άλλη, ρωτά και η νέα μπαίνει στη θέση της
export function StatusDialog({ c, abs, apal, onClose }: StatusDialogProps) {
  const { today, state } = useStore();
  const lists = state.settings.lists;
  const hkai = fnShown(state.settings, 'hkai');
  const opts = kindOptions(abs, state.settings);
  const want = apal ? 'apal' : 'ka';
  const [f, setF] = useState({
    kind: abs?.kind || (opts.some((k) => k[0] === want) ? want : (opts[0]?.[0] ?? want)),
    from: abs?.from || today,
    to: abs?.to || (apal ? today : addDays(today, 4)),
    note: abs?.note || '',
  });
  const [pun, setPun] = useState(() => punDraftOf(abs?.pun));
  const st = cadreStatusOf({ id: '', cid: c.id, ...f }, lists);
  // «Επίπληξη» is only a record of one day: it takes the place of nothing
  const record = st.col === 'tim' && isCadreReprimand({ pun: { kind: pun.kind } }, lists);
  const days = record ? { from: f.from, to: f.from } : { from: f.from, to: f.to };
  const clash = record ? [] : cadreClash(state, { id: abs?.id, cid: c.id, ...days });
  const bad = days.to < days.from;
  const dirty = useDirty([f, pun]);
  // ⚠ a leave over the balance of the year, or an exemption with none left (does not block, Michael 17/11)
  const leave = useCadreLeaveDraft(c, abs, { ...f, ...days }, bad);
  const { over, apalOver } = useStatusWarnings(c, abs, { ...f, free: leave.free }, bad);
  const { duties, freeAsk, setFreeAsk, save } = useStatusSave({
    c,
    abs,
    f: { ...f, ...days, ...(leave.free ? { free: leave.free } : {}) },
    label: st.label,
    replace: clash.length > 0,
    bad,
    // only a penalty keeps the penalty fields
    pun: st.col === 'tim' ? punOfDraft(pun) : undefined,
    record,
    onClose,
  });
  // duties of a closed function are not asked about: the app takes the answer it proposes («Βγάλ' τον από αυτές»)
  const asked = duties.filter((x) => fnShown(state.settings, x.kind === 'duty' ? 'cadre.duty' : 'guard'));
  const submit = () => (asked.length ? setFreeAsk(true) : save(duties.length > 0));
  // the ready leaves come last, under «Άλλες άδειες»
  const ready = readyCadreOf(lists);
  const group = (g: CadreGroup | 'more') =>
    opts.filter((k) => (ready.has(k[0]) ? g === 'more' : groupOfCol(k[2], lists) === g));
  return (
    <Dialog
      title={(abs ? 'Αλλαγή κατάστασης: ' : 'Κατάσταση: ') + rankTxt(c) + ' ' + c.last}
      onClose={onClose}
      dirty={dirty && 'Η κατάσταση δεν αποθηκεύτηκε. Αν κλείσεις, χάνεται.'}
      footer={footerButtons(bad, clash.length > 0, onClose, submit)}
    >
      {freeAsk && (
        <FreeDialog
          list={asked}
          onClose={() => setFreeAsk(false)}
          onPick={(free: boolean) => {
            setFreeAsk(false);
            save(free);
          }}
        />
      )}
      {kindField({ f, setF, group, st, c, lists, hkai, record })}
      {daysField(f, setF, record)}
      {st.col === 'tim' && (
        <CadrePunFields c={c} from={days.from} to={days.to} value={pun} onChange={(p) => setPun({ ...pun, ...p })} />
      )}
      {noteField(f, setF)}
      {fnShown(state.settings, 'records.leave') && (
        <>
          <CadreLeaveFields leave={leave} />
          <StatusWarnings over={over} apalOver={apalOver} notes={leave.notes} />
        </>
      )}
      {clash.length > 0 && clashAlert(clash, lists, hkai)}
    </Dialog>
  );
}
