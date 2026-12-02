// The choices of the user in the mapping dialog «Πρότυπο μονάδας»: columns, rows, words, back page and what «Δημιουργία» makes.
//
// Purpose: `useChoices` holds the `Choices` and the creates, and every setter clears the trial and marks the dialog dirty.
// Does NOT: load the model, call main or draw anything.
// Owner layer: renderer/features/tpl-map. Imports core only.
// Why: split out of `useTplMap` so each hook stays under the function size limit. A change of a choice clears the trial,
//   so the trial table is never older than the choices.
// Covering test: test/tpl-map-screen.test.ts (the body); the dialog is driven by hand.
import { useState } from 'react';
import { phraseKey } from '../../../../core/excel-in/lexicon';
import type { BackFormat } from '../../../../core/excel-in/backForm';
import { emptyChoices, type Choices, type ColChoice, type TplCreate } from '../../../../core/excel-in/tplMap';

/** A copy of `obj` without `key` (or with `key` set to `x` when `x` is given). */
function put<T>(obj: Record<string, T>, key: string | number, x: T | null): Record<string, T> {
  const out = { ...obj };
  if (x) out[key] = x;
  else delete out[key];
  return out;
}

/** The choices, the creates and their setters. `clearTrial` runs before each change. */
export function useChoices(clearTrial: () => void) {
  const [ch, setCh] = useState<Choices>(emptyChoices());
  const [creates, setCreates] = useState<Record<string, TplCreate>>({});
  const [dirty, setDirty] = useState(false);
  const edit = (f: () => void) => {
    setDirty(true);
    clearTrial();
    f();
  };
  const drop = (key: string) => setCreates((p) => put(p, key, null));
  const setCol = (c: number, x: ColChoice | null) =>
    edit(() => {
      setCh((p) => ({ ...p, cols: put(p.cols, c, x) }));
      if (!x || x.k !== 'keys') drop('c:' + c);
    });
  const setRow = (r: number, x: Choices['rows'][string] | null) =>
    edit(() => {
      setCh((p) => ({ ...p, rows: put(p.rows, r, x) }));
      if (!x || x.k !== 'row') drop('r:' + r);
    });
  const setWord = (w: string, id: string) => edit(() => setCh((p) => ({ ...p, words: put(p.words, w, id || null) })));
  const setSkip = (w: string, on: boolean) =>
    edit(() =>
      setCh((p) => {
        const k = phraseKey(w);
        const cur = (p.skip || []).filter((x) => x !== k);
        return { ...p, skip: on ? [...cur, k] : cur };
      }),
    );
  const setBack = (patch: Partial<BackFormat>) =>
    edit(() => setCh((p) => ({ ...p, back: { ...(p.back || {}), ...patch } })));
  const accept = (key: string) =>
    edit(() =>
      setCh((p) => ({ ...p, back: { ...(p.back || {}), accepted: [...new Set([...(p.back?.accepted || []), key])] } })),
    );
  const setCreate = (k: string, x: TplCreate | null) => edit(() => setCreates((p) => put(p, k, x)));
  return { ch, setCh, creates, dirty, setDirty, setCol, setRow, setWord, setSkip, setBack, accept, setCreate };
}
