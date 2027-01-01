// The two small windows of «Συμπλήρωση σε πίνακα…»: «Βάλε σε όλους…» and the panel of a `many` or `long` cell.
//
// Purpose: `FillAllDialog` (one value for the rows shown, only the empty ones or all) and `CellPanel`.
// Does NOT: write the cells itself (the caller's `onDone` does).
// Owner layer: renderer/features/own-fields.
// Covering test: test/own-fields-many.test.ts.
import { useState } from 'react';
import type { OwnField } from '../../../../core/model/ownField';
import { typeOf } from '../../../../core/people/ownFields';
import { ValueInput, withTyped } from '../../../entities/own-field';
import { useCapsInput } from '../../../shared/model';
import { Button, Dialog, Segmented, useToast } from '../../../shared/ui';
import { editText } from '../model/table';

// One input of the field; `done` gets the stored form of what was chosen, a typed new choice ticked.
function useValue(f: OwnField, start: string) {
  const caps = useCapsInput();
  const toast = useToast();
  const [value, setValue] = useState(start);
  const [typed, setTyped] = useState('');
  const done = (use: (value: string) => void) => {
    const all = withTyped([f], { [f.id]: value }, { [f.id]: typed });
    if ('error' in all) return toast({ text: all.error, tone: 'bad' });
    use(all.draft[f.id] || '');
  };
  const input = (
    <ValueInput f={f} value={value} stored={start} typed={typed} caps={caps} onChange={setValue} onType={setTyped} />
  );
  return { value, typed, input, done };
}

const WHOM = [
  { value: 'empty', label: 'Μόνο στους κενούς' },
  { value: 'all', label: 'Σε όλους' },
];

/** Props of `FillAllDialog`. `count` = the rows shown; `onDone` gets the text as a cell holds it. */
export interface FillAllDialogProps {
  f: OwnField;
  count: number;
  onDone: (raw: string, onlyEmpty: boolean) => void;
  onClose: () => void;
}

export function FillAllDialog({ f, count, onDone, onClose }: FillAllDialogProps) {
  const [whom, setWhom] = useState('empty');
  const { value, typed, input, done } = useValue(f, '');
  const put = () =>
    done((v) => {
      onDone(editText({ ...f, vals: v ? { x: v } : {} }, 'x'), whom === 'empty');
      onClose();
    });
  const nothing = !value && !typed.trim();
  return (
    <Dialog
      title={'Βάλε σε όλους: ' + f.name}
      description={count === 1 ? '1 γραμμή στον πίνακα' : count + ' γραμμές στον πίνακα'}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={nothing} why="Διάλεξε τιμή" onClick={put}>
            Βάλε
          </Button>
        </>
      }
    >
      <div className="ownf__grid">
        <div className="ownf__wide">{input}</div>
        <div className="ownf__wide">
          <Segmented label="Σε ποιους" value={whom} items={WHOM} onChange={setWhom} />
        </div>
      </div>
    </Dialog>
  );
}

/** Props of `CellPanel`. `raw` = what the cell holds now. */
export interface CellPanelProps {
  f: OwnField;
  name: string;
  raw: string;
  onDone: (raw: string) => void;
  onClose: () => void;
}

export function CellPanel({ f, name, raw, onDone, onClose }: CellPanelProps) {
  const { input, done } = useValue(f, raw);
  const put = () =>
    done((v) => {
      onDone(v);
      onClose();
    });
  return (
    <Dialog
      title={`${f.name}: ${name}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={put}>Εντάξει</Button>
        </>
      }
    >
      <div className="ownf__grid">
        <div className={typeOf(f) === 'long' ? 'ownf__wide' : ''}>{input}</div>
      </div>
    </Dialog>
  );
}
