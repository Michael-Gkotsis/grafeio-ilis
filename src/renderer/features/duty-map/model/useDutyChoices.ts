// The choices of the user on the screen «Αντιστοίχιση…» of the duty check: columns, codes and what «Δημιουργία» made.
//
// Purpose: `useDutyChoices` holds `picks` (column → role), `choices` (code → meaning) and `creates` (code → new service
//   or status), the setters, `now` (the answer shown for a code) and `dirty`.
// Does NOT: load the file, run the trial or save (useDutyMap does).
// Owner layer: renderer/features/duty-map. Imports shared/ and core only.
// Why: ported from main (#370). Every change of a choice clears the trial, so the trial table is never older than the choices.
// Covering test: test/duty-unit-grid.test.ts.
import { useMemo, useState } from 'react';
import { NEW_PREFIX, meaningOf, type CodeView, type Role } from '../../../../core/excel-in/dutyGrid';
import { buildLexicon } from '../../../../core/excel-in/lexicon';
import type { Settings } from '../../../../core/model/settings';
import type { DutyMeaning } from '../../../../core/model/tplStore';
import { answerOf, type DutyCreate } from './dutyNow';

/** The state and the setters of the choices. `clearTrial` runs at each change. */
export function useDutyChoices(settings: Settings, clearTrial: () => void) {
  const [picks, setPicks] = useState<Record<number, Role | ''>>({});
  const [choices, setChoices] = useState<Record<string, DutyMeaning | null>>({});
  const [creates, setCreates] = useState<Record<string, DutyCreate>>({});
  const [dirty, setDirty] = useState(false);
  const lex = useMemo(() => buildLexicon({ lists: settings.lists }), [settings.lists]);
  const edit = (f: () => void) => {
    setDirty(true);
    clearTrial();
    f();
  };
  const setChoice = (v: CodeView, value: string) =>
    edit(() => {
      setCreates((p) => omit(p, v.key));
      setChoices((p) => {
        const m = value ? meaningOf(value, v.text, settings, lex) : null;
        if (m) return { ...p, [v.key]: m };
        return value === '' ? { ...p, [v.key]: null } : omit(p, v.key);
      });
    });
  const setCreate = (v: CodeView, kind: 'service' | 'status', name: string) =>
    edit(() => {
      if (kind === 'service') {
        setCreates((p) => ({ ...p, [v.key]: { k: 'service', name, as: 'service' } }));
        setChoices((p) => ({ ...p, [v.key]: { t: 'seat', k: NEW_PREFIX + name, text: v.text } }));
      } else {
        setCreates((p) => ({ ...p, [v.key]: { k: 'status', name, as: 'status' } }));
        setChoices((p) => ({ ...p, [v.key]: { t: 'status', id: 'own:' + name.toUpperCase(), name, text: v.text } }));
      }
    });
  const setPick = (c: number, r: string) => edit(() => setPicks((p) => ({ ...p, [c]: r as Role | '' })));
  const reset = () => setPicks({});
  const now = (v: CodeView) => answerOf(v, choices, creates);
  return { picks, choices, creates, dirty, setDirty, setChoice, setCreate, setPick, reset, now };
}

const omit = <T>(o: Record<string, T>, key: string): Record<string, T> => {
  const n = { ...o };
  delete n[key];
  return n;
};
