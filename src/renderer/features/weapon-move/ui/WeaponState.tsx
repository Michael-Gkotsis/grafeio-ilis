// The state of one weapon row in words, and its one button «Έξοδος» or «Είσοδος».
// Purpose: `WeaponState` draws two cells: «ΕΝΤΟΣ» or «ΕΚΤΟΣ» with why and when (and the row's remarks, passed as
//   children), and the button. «Έξοδος» hands the person to the caller (`onExit`: he is ticked); «Είσοδος» opens the
//   entry pop-up of an open move. Armed duties are out automatically, with the times of the number, and are fixed with
//   «Διόρθωση…» on the time (Michael, 24/10). The facts come from `weaponStateFacts` (model/).
// Does NOT: hold the move log, or change a command; the pop-up and dialogs do.
// Owner layer: renderer/features/weapon-move. Why: new look of Οπλισμός, step 1 (words instead of the switch).
// Covering test: test/weapons.test.ts, test/weapons-look-screen.test.ts.
import type { ReactNode } from 'react';
import { armTxt, moveOutTxt } from '../../../../shared/weapons';
import { armWhen, calDay, hmOf } from '../../../../shared/armed';
import { dm } from '../../../../shared/dates';
import { shortName, type Person } from '../../../../shared/domain';
import { weaponBack } from '../../../../shared/ranks';
import { cx } from '../../../shared/lib/cx';
import { Button } from '../../../shared/ui';
import { when } from '../model/text';
import {
  weaponStateFacts,
  useWeaponState,
  type WeaponStateFacts,
  type WeaponStateProps,
} from '../model/useWeaponState';
import { DutyFixDialog } from './DutyFixDialog';
import { EditMoveDialog } from './EditMoveDialog';
import { InPop } from './InPop';

type Lists = Parameters<typeof weaponBack>[1];

/** The reason of an open move and when it left. */
function MoveWhy({ f, lists, today }: { f: WeaponStateFacts; lists: Lists; today: string }) {
  const { m, duty } = f;
  if (!m) return null;
  const tip =
    'Βγήκε: ' +
    moveOutTxt(m) +
    (m.note ? ' · ' + m.note : '') +
    (duty ? ' · και ένοπλη υπηρεσία: ' + duty : '') +
    ' · μπαίνει με ' +
    weaponBack(m.reason, lists);
  return (
    <span className="wst__why" data-tip={tip}>
      {m.reason} <span className="wst__from">από </span>
      {when(m.outDay, m.outTime, today)}
      {m.note ? <i> · {m.note}</i> : null}
    </span>
  );
}

/** What an armed duty does with the weapon: why it is out, who holds it. */
function DutyWhy({ f, pm }: { f: WeaponStateFacts; pm: Map<number, Person> }) {
  const { arm, cur, day, first } = f;
  if (!first) return null;
  const pn = (id: number) => (pm.get(id) ? shortName(pm.get(id) as Person) : '—');
  const tip =
    'Αυτόματα από τις ένοπλες υπηρεσίες: ' +
    first.reason +
    ' ' +
    (arm.live ? armWhen(first) : armTxt(day)) +
    (first.mode === 'post' ? '. Όπλο της θέσης: περνά από χέρι σε χέρι στις αλλαγές' : '') +
    '. Για άλλες ώρες: Διόρθωση…';
  return (
    <span className="wst__why" data-tip={tip}>
      {first.reason.replace(/^ΥΠΗΡΕΣΙΑ /, '')}
      {cur && cur.who !== cur.owner ? <i> · {pn(cur.who)}</i> : null}
    </span>
  );
}

/** For a weapon that is in: who holds it now, or when it goes out or came back. */
function SoonWhy({ f, pm, today }: { f: WeaponStateFacts; pm: Map<number, Person>; today: string }) {
  const { hold, nxt, prv } = f;
  const pn = (id: number) => (pm.get(id) ? shortName(pm.get(id) as Person) : '—');
  if (hold)
    return (
      <span
        className="wst__soon"
        data-tip={'Κρατά το όπλο της θέσης (' + hold.label + ') του ' + pn(hold.owner) + ' ως τις ' + hmOf(hold.in)}
      >
        κρατά το όπλο του {pn(hold.owner)} ως {hmOf(hold.in)}
      </span>
    );
  const back = prv && calDay(prv.day, prv.in) === today;
  if (!nxt && !back) return null;
  const when2 = (day: string, m: number) => (calDay(day, m) === today ? '' : dm(calDay(day, m)) + ' ') + hmOf(m);
  const tip = [
    nxt && 'Ένοπλη υπηρεσία: ' + nxt.reason + ' ' + armWhen(nxt),
    prv && 'Προηγούμενο νούμερο: ' + prv.reason + ' ' + armWhen(prv),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <span className="wst__soon" data-tip={tip}>
      {[nxt && 'βγαίνει ' + when2(nxt.day, nxt.out), back && 'γύρισε ' + hmOf(prv!.in)].filter(Boolean).join(' · ')}
    </span>
  );
}

/** «12:45–13:15»; a narrow window shows only «ως 13:15». */
function Times({ times }: { times: string }) {
  const cut = times.indexOf('–') + 1;
  if (!cut || cut <= times.lastIndexOf('–')) return <>{times}</>;
  return (
    <>
      <span className="wst__start">{times.slice(0, cut)}</span>
      <span className="wst__till">ως </span>
      {times.slice(cut)}
    </>
  );
}

/** The time of an automatic exit; one press changes it when there is one number to change. */
function ArmTime({ f, onFix }: { f: WeaponStateFacts; onFix: (r: NonNullable<WeaponStateFacts['cur']>) => void }) {
  const { auto, first, cur, day, times } = f;
  if (!auto || !first) return null;
  if (!cur && day.length !== 1)
    return (
      <span className="wst__time" data-tip="Για να αλλάξει μία ώρα: Κινήσεις › Διόρθωση…">
        <Times times={times} />
      </span>
    );
  return (
    <button
      type="button"
      className="wst__fix"
      onClick={() => onFix(cur || day[0])}
      aria-label={'Άλλαξε: ' + first.reason}
      data-tip="Άλλαξε: άλλαξε την ώρα εξόδου ή εισόδου αυτού του νούμερου, με λόγο"
    >
      <Times times={times} />
    </button>
  );
}

/** Props of the row state: `notes` are the remarks of the row, `onExit` ticks the person. */
export interface WeaponRowStateProps extends WeaponStateProps {
  notes?: ReactNode;
  onExit?: (id: number) => void;
  /** Shown instead of the button (e.g. «Παρέδωσε»). */
  action?: ReactNode;
}

/** The word of the state: `ΕΚΤΟΣ`, `ΑΠΩΝ`, `ΕΝΤΟΣ`, or what the row has instead. */
function stateWord(f: ReturnType<typeof weaponStateFacts>, repair: string | undefined) {
  if (!f.none && f.out && (f.m || f.has)) return { word: f.absent ? 'ΑΠΩΝ' : 'ΕΚΤΟΣ', out: true };
  if (repair) return { word: 'ΕΚΤΟΣ', out: true };
  if (!f.has) return { word: 'χωρίς όπλο', out: false };
  return { word: f.none ? '—' : 'ΕΝΤΟΣ', out: false };
}

/** The button of the row: «Είσοδος» when the weapon is out, else «Έξοδος». */
function RowButton(props: {
  f: ReturnType<typeof weaponStateFacts>;
  out: boolean;
  repair: string | undefined;
  onIn: () => void;
  onExit: () => void;
}) {
  const { f, out, repair, onIn, onExit } = props;
  if (!out)
    return f.has ? (
      <Button variant="outline" size="sm" className="wst__btn" onClick={onExit} data-tip="Τον τσεκάρει: ο λόγος διαλέγεται στη μπάρα κάτω (πλήκτρα 1-9)">
        Έξοδος
      </Button>
    ) : null;
  const move = !f.none && !!f.m;
  return (
    <Button
      variant="outline"
      size="sm"
      className="wst__btn"
      disabled={!move}
      why={
        repair
          ? 'Το όπλο είναι προς επισκευή: αλλάζει στο Μητρώο όπλων'
          : 'Ένοπλη υπηρεσία: μπαίνει αυτόματα. Για άλλη ώρα πάτα την ώρα'
      }
      onClick={onIn}
      data-tip={move ? 'Μπαίνει στον οπλοβαστό: ώρα και λόγος εισαγωγής' : undefined}
    >
      Είσοδος
    </Button>
  );
}

/** «Κατάσταση» of the row, and its button in the next cell. */
export function WeaponState(props: WeaponRowStateProps) {
  const { p, info, pm, notes, onExit, action } = props;
  const { lists, today, ref, open, setOpen, edit, setEdit, fix, setFix } = useWeaponState();
  const f = weaponStateFacts(props);
  const repair = !info.moves.has(p.id) ? info.repair.get(p.id) : undefined;
  const { word, out } = stateWord(f, repair);
  return (
    <>
      <span className={cx('wst', out && 'is-out', !f.none && f.auto && 'is-auto')}>
        <span className={cx('wst__word', !out && 'wst__word--in')}>{word}</span>
        {repair && (
          <span className="wst__why" data-tip={repair}>
            {repair}
          </span>
        )}
        {!f.none && f.m && <MoveWhy f={f} lists={lists} today={today} />}
        {!f.none && !f.m && f.auto && <DutyWhy f={f} pm={pm} />}
        {!f.none && !f.out && <SoonWhy f={f} pm={pm} today={today} />}
        {!f.none && <ArmTime f={f} onFix={setFix} />}
        {notes}
      </span>
      <span className="wst__act" ref={ref}>
        {action ?? <RowButton f={f} out={out} repair={repair} onIn={() => setOpen(true)} onExit={() => onExit?.(p.id)} />}
      </span>
      {open && !f.none && f.m && <InPop p={p} m={f.m} anchor={ref} onClose={() => setOpen(false)} onEdit={setEdit} />}
      {edit && <EditMoveDialog m={edit} onClose={() => setEdit(null)} />}
      {fix && <DutyFixDialog row={fix} onClose={() => setFix(null)} />}
    </>
  );
}
