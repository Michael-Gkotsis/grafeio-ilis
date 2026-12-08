// This time's header choice of one form.
// Purpose: `useHeadPick` keeps the choice of the picker; `take()` gives it to the export and forgets it, so the next
//   document starts with the default header again.
// Does NOT: draw anything by itself (`node`/`nodeAt` are ready pickers) or save the choice in the settings.
// Owner layer: renderer/entities/doc-head. Why: every form that can be exported needs the same three lines.
// Covering test: test/head-pick.test.ts.
import { useCallback, useId, useRef, useState, type ReactNode } from 'react';
import type { SigForm } from '../../../../shared/sigs';
import { HeadPick } from '../ui/HeadPick';

/** What `useHeadPick` gives: the picker (`node`, or `nodeAt(key)` for more places), the choice, and `take`. */
export interface HeadPickState {
  node: ReactNode;
  /** The same picker in another place of the screen: each place needs its own key (and so its own id). */
  nodeAt: (key: string) => ReactNode;
  headId: string | undefined;
  /** Returns this time's choice and forgets it. */
  take: () => string | undefined;
}

/** The header choice of `form` (and of the own report `own`). */
export function useHeadPick(form: SigForm, own?: string): HeadPickState {
  const [v, setV] = useState<string | undefined>();
  const uid = useId();
  const ref = useRef<string | undefined>();
  ref.current = v;
  const take = useCallback(() => {
    const x = ref.current;
    if (x !== undefined) setV(undefined);
    return x;
  }, []);
  const nodeAt = (key: string) => (
    <HeadPick key={key} form={form} own={own} value={v} onChange={setV} id={'hp' + uid.replace(/:/g, '') + key} />
  );
  return { node: nodeAt(''), nodeAt, headId: v, take };
}
