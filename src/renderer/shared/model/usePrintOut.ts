// A window «Εκτύπωση…»: the live preview of the real file and the three ways out.
//
// Purpose: `usePrintPreview` asks main 250 ms after the last change (the newest answer wins and the old pages stay until
//   it comes); `usePrintExport` sends the paper out as Excel, PDF or print.
// Does NOT: draw (shared/ui/print), choose what to print or make a file (main does).
// Owner layer: renderer/shared/model. Why: the θάλαμοι and the weapons room have the same window.
// Covering test: test/room-print-window.test.ts, test/armory-print-window.test.ts.
import { useEffect, useRef, useState } from 'react';
import type { CardHow } from '../../../core/card';
import type { AppState } from '../../../core/model/state';
import type { CardResult } from '../../../shared/ipc/card';
import type { FormPv } from '../../../shared/ipc/layout';
import type { Fail } from '../../../shared/ipc/results';
import { fileWhere } from '../lib/folderTail';
import { useToast } from '../ui';

const WAIT = 250;

/**
 * @param why '' = ask; else nothing can be printed and main is not asked
 * @param make fills in the pictures of a paper
 */
export function usePrintPreview<P>(
  state: AppState,
  paper: P,
  why: string,
  make: (state: AppState, paper: P) => Promise<P>,
  send: (full: P) => Promise<FormPv | Fail>,
) {
  const [pv, setPv] = useState<FormPv | null>(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState('');
  const seq = useRef(0);
  const first = useRef(true);
  const key = JSON.stringify(paper);
  useEffect(
    () => () => {
      seq.current++;
    },
    [],
  );
  useEffect(() => {
    const n = ++seq.current;
    if (why) return setBusy(false);
    setBusy(true);
    const ask = async () => {
      try {
        const full = await make(state, JSON.parse(key) as P);
        if (n !== seq.current) return;
        const x = await send(full);
        if (n !== seq.current) return;
        setBusy(false);
        if ('ok' in x) return setErr(x.error);
        setErr('');
        setPv(x);
      } catch (e) {
        if (n !== seq.current) return;
        setBusy(false);
        setErr(String(e));
      }
    };
    const t = setTimeout(() => void ask(), first.current ? 0 : WAIT);
    first.current = false;
    return () => clearTimeout(t);
  }, [key, state, why]);
  return { pv, busy, err };
}

/** `run(how)` sends the paper out once at a time and says where the file went. */
export function usePrintExport<P>(
  state: AppState,
  paper: P,
  make: (state: AppState, paper: P) => Promise<P>,
  send: (full: P, how: CardHow) => Promise<CardResult>,
) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const run = async (how: CardHow) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const r = await send(await make(state, paper), how);
      if (!r) return;
      if (!r.ok) return toast({ tone: 'bad', text: r.error });
      if (how !== 'print') toast({ text: fileWhere(r.file) });
      if (r.warnings.length) toast({ tone: 'warn', text: r.warnings.join(' · ') });
    } catch (e) {
      toast({ tone: 'bad', text: String(e) });
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return { busy, run };
}
