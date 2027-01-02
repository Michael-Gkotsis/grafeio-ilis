// State and actions of the «Νέος στρατιώτης» dialog.
// Purpose: `useNewPerson` holds the draft, the list of those added with «Προσθήκη και επόμενος», the unsaved-ask and the
//   save / save-and-next / Ctrl+Enter actions, for `NewPersonDialog`.
// Does NOT: draw anything. Every hook of the dialog is called here, in the order the dialog had them.
// Owner layer: renderer/features/person-edit. Why: moved verbatim from NewPersonDialog's body (Phase 5.3c).
// Covering test: test/dialog-cases.test.ts.
import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import type { Command } from '../../../../shared/commands';
import type { Person } from '../../../../shared/domain';
import { isUnit, newEssoOf } from '../../../../shared/mode';
import { newServe } from '../../../../core/leaves/service';
import { upper } from '../../../../core/lib/text';
import { useNewOwn } from '../../../entities/own-field';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { missingOf } from '../../../shared/lib/missingOf';
import { useToast } from '../../../shared/ui';

/** An empty form of a new soldier, with the most frequent ΕΣΣΟ and the given fields over it. */
function blankPerson(essos: string | undefined, c: Partial<Person>) {
  return {
    rank: 'ΣΤΡ',
    spec: '',
    last: '',
    first: '',
    father: '',
    asm: '',
    phone: '',
    room: null,
    si: 'Ι1',
    post: null,
    role: null,
    essos,
    attached: false,
    notes: '',
    weapon: '',
    ...c,
  } as Person;
}

/** The required fields with their values (unit mode also ΕΣΣΟ and date in). */
const required = (x: Person, unit: boolean): [string, unknown][] => [
  ['Επώνυμο', x.last.trim()],
  ['Όνομα', x.first.trim()],
  ...(unit
    ? ([
        ['ΕΣΣΟ', (x.essos || '').trim()],
        ['Ημερομηνία εισαγωγής', x.inOn],
      ] as [string, unknown][])
    : []),
];
// the man who was not there before: with desks the new number is not always the biggest one
function newMan(before: Person[], after: Person[]): Person | undefined {
  const had = new Set(before.map((p) => p.id));
  return after.find((p) => !had.has(p.id));
}
const DIRTY_KEYS = ['last', 'first', 'father', 'asm', 'phone', 'notes', 'weapon', 'post', 'role', 'came', 'sub'] as const;

// The command of one new soldier with his own values; null = a typed value cannot be taken (the toast says why).
function addCommand(
  person: Person,
  take: ReturnType<typeof useNewOwn>['take'],
  toast: ReturnType<typeof useToast>,
): Command | null {
  const got = take();
  if (got.error) {
    toast({ text: got.error, tone: 'bad' });
    return null;
  }
  return { t: 'addPerson', person, ...(got.own ? { own: got.own } : {}) };
}

/** The state of the dialog and its actions. */
export function useNewPerson(onClose: () => void) {
  const { run, state, undoMark, today } = useStore();
  const toast = useToast();
  const nav = useNav();
  const readOnly = useReadOnly();
  const unit = isUnit(state.settings);
  const essos = useMemo(() => newEssoOf(state.settings, state.people, today), [state.settings, state.people, today]);
  // unit mode: also the date in (today) and «Ήρθε από»
  // the months of service a new man starts with (`newServe`); the clerk can change them in the form
  const serve = newServe(state.settings);
  const blank = (c: Partial<Person> = {}) =>
    blankPerson(essos, {
      ...(unit ? { inOn: today, came: '', sub: undefined } : {}),
      ...(unit && serve !== 12 ? { serve } : {}),
      ...c,
    });
  const [x, setX] = useState<Person>(blank);
  const [done, setDone] = useState<string[]>([]); // όσοι μπήκαν με «Προσθήκη και επόμενος»
  const [gen, setGen] = useState(0);
  const fields = required(x, unit);
  const ok = fields.every(([, v]) => !!v);
  const miss = missingOf(fields);
  // γράφτηκε κάτι που δεν προστέθηκε: πριν κλείσει ρωτά (Michael, 19/10)
  const own = useNewOwn('p');
  const dirty = own.dirty || DIRTY_KEYS.some((k) => String(x[k] ?? '').trim());
  const [asking, setAsking] = useState<null | (() => void)>(null);
  const close = (after?: () => void) => {
    if (dirty)
      setAsking(() => () => {
        onClose();
        after?.();
      });
    else {
      onClose();
      after?.();
    }
  };
  // P-005: capitals with no accents, like the list (`upper`, not `toUpperCase`)
  const name = upper(x.last.trim()) + ' ' + upper(x.first.trim());
  const toExcel = () => {
    const b = state.settings.sources?.people;
    return !!b && b.write !== false;
  };
  const command = () => addCommand(x, own.take, toast);
  const save = async () => {
    const cmd = ok && command();
    if (!cmd) return;
    const next = await run(cmd, false);
    if (!next) return;
    onClose();
    if (readOnly) return; // L3.5c: an order to an office below; no new soldier here to open (the order dialog said it)
    const made = newMan(state.people, next.people);
    if (made) nav.openPerson(made.id);
    toast({
      text: 'Προστέθηκε ο ' + name + (toExcel() ? '. Γράφεται και στο Δυναμολόγιο.' : '.'),
      actions: [undoMark()],
    });
  };
  const saveNext = async () => {
    const cmd = ok && command();
    if (!cmd || !(await run(cmd, false))) return;
    own.reset();
    setDone((d) => [...d, name]);
    const keep = unit ? { inOn: x.inOn, came: x.came, sub: x.sub } : {};
    // PR 2.28 (P-008): the next form starts empty: rank, Ο/Σ and room of the soldier before do not stay
    setX(blank({ essos: x.essos, ...keep }));
    setGen((g) => g + 1);
  };
  useEffect(() => {
    if (gen) (document.getElementById('np-last') as HTMLInputElement | null)?.focus();
  }, [gen]);
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      saveNext();
    }
  };
  return { state, unit, x, setX, ownNode: own.node, done, gen, ok, miss, dirty, asking, setAsking, close, name, toExcel, save, saveNext, keys };
}

/** What `useNewPerson` returns. */
export type NewPersonModel = ReturnType<typeof useNewPerson>;
