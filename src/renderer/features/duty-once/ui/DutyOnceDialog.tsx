// «2 υπηρεσίες την ίδια μέρα»: how many duties the day counts for each person who got a 2nd duty.
// Purpose: `DutyOnceDialog`. One person: two buttons («Μετρά για 1», «Μετρά για 2»; Esc = 2). Many people (auto-fill):
//   one list with 1/2 for each and one «Αποθήκευση».
// Does NOT: find whom to ask (core/cadre/dutyOnceAsk.ts) or count anything (the command `setDutyOnce` keeps the answer).
// Owner layer: renderer/features/duty-once. Why: @decision Michael 26/11 (main #414); the default stays «every duty
//   counts», so closing the dialog changes nothing.
// Covering test: test/duty-once-2611.test.ts.
import { useState } from 'react';
import { dmy } from '../../../../shared/dates';
import { onceText, type OnceItem } from '../../../../core/cadre/dutyOnceAsk';
import { useStore } from '../../../shared/model';
import { Button, Dialog, Segmented, useToast } from '../../../shared/ui';

/** Props of `DutyOnceDialog`. */
export interface DutyOnceDialogProps {
  /** The people to ask about (one or more), as `onceCandidates` gives them. */
  items: OnceItem[];
  onClose: () => void;
}

const ONE_TWO = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
];
const TITLE = '2 υπηρεσίες την ίδια μέρα';

/** The question after an assign or a fill that gave someone a 2nd duty on a day. */
export function DutyOnceDialog({ items, onClose }: DutyOnceDialogProps) {
  const { run, undoMark } = useStore();
  const toast = useToast();
  const [pick, setPick] = useState<Record<string, string>>({});
  const keyOf = (x: OnceItem) => x.date + x.who;
  const save = async (ones: OnceItem[]) => {
    onClose();
    let n = 0;
    // one command per person, in order: each one is its own undo step, as in main
    for (const x of ones) if (await run({ t: 'setDutyOnce', date: x.date, who: x.who, once: true }, false)) n++;
    if (n)
      toast({
        text: n === 1 ? 'Η μέρα μετρά για 1 υπηρεσία' : n + ' μέρες μετρούν για 1 υπηρεσία',
        actions: [undoMark()],
      });
  };
  if (items.length === 1) {
    const x = items[0];
    const footer = (
      <>
        <Button variant="outline" onClick={() => save([x])}>
          Μετρά για 1
        </Button>
        <Button data-autofocus="" onClick={onClose}>
          {'Μετρά για ' + x.n}
        </Button>
      </>
    );
    return (
      <Dialog title={TITLE} onClose={onClose} footer={footer}>
        <p className="duty-once__text">{onceText(x)}</p>
      </Dialog>
    );
  }
  const footer = (
    <>
      <Button variant="outline" onClick={onClose}>
        Κλείσε
      </Button>
      <Button data-autofocus="" onClick={() => save(items.filter((x) => pick[keyOf(x)] === '1'))}>
        Αποθήκευση
      </Button>
    </>
  );
  return (
    <Dialog
      title={TITLE}
      description="Πόσες υπηρεσίες μετρά η μέρα για καθέναν; Αν δεν αλλάξεις κάτι, μετρούν όλες."
      onClose={onClose}
      footer={footer}
    >
      <ul className="hist duty-once__list">
        {items.map((x) => (
          <li key={keyOf(x)} className="duty-once__row">
            <span className="num">{dmy(x.date)}</span>
            <span className="duty-once__who">
              <b>{x.name}</b> · {x.codes.join('/')}
            </span>
            <Segmented
              small={true}
              label={'Πόσες μετρούν: ' + x.name}
              value={pick[keyOf(x)] || '2'}
              onChange={(v: string) => setPick({ ...pick, [keyOf(x)]: v })}
              items={ONE_TWO}
            />
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
