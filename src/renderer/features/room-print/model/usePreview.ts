// The live preview of a paper of the θάλαμοι: the real file as pages, 250 ms after the last change.
//
// Purpose: `usePreview` draws the pictures and asks main (`roomPreview`); the newest answer wins and the old pages stay
//   until it comes.
// Does NOT: draw the pages or ask while `why` says that nothing can be printed.
// Owner layer: renderer/features/room-print. Why: a feature may not import the real-preview widget.
// Covering test: test/room-print-window.test.ts.
import { useEffect, useRef, useState } from 'react';
import type { FormPv } from '../../../../shared/api';
import type { AppState } from '../../../../core/model/state';
import type { RoomPaper } from '../../../../core/rooms/paper';
import type { PictureMaker } from './pictures';

const WAIT = 250;

export function usePreview(state: AppState, paper: RoomPaper, why: string, make: PictureMaker) {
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
        const full = await make(state, JSON.parse(key) as RoomPaper);
        if (n !== seq.current) return;
        const x = await window.api.roomPreview(full);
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
