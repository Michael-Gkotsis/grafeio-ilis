// The live preview of the card: the real file as pages, 250 ms after the last tick.
//
// Purpose: `useCardPreview` asks main (`cardPreview`); the newest answer wins and the old pages stay until it comes.
// Does NOT: draw the pages or ask while `paused` (a span of days that is not complete).
// Owner layer: renderer/features/card-export. Why: a feature may not import the real-preview widget.
// Covering test: test/card-export-ui.test.ts.
import { useEffect, useRef, useState } from 'react';
import type { CardPick, CardWho } from '../../../../core/card';
import type { FormPv } from '../../../../shared/api';

const WAIT = 250;

/**
 * @param watch changes when the data change (the state)
 * @param paused keeps the last pages
 */
export function useCardPreview(who: CardWho, pick: CardPick, watch: unknown, paused: boolean) {
  const [pv, setPv] = useState<FormPv | null>(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState('');
  const seq = useRef(0);
  const first = useRef(true);
  const key = JSON.stringify([who, pick]);
  useEffect(
    () => () => {
      seq.current++;
    },
    [],
  );
  useEffect(() => {
    if (paused) {
      seq.current++;
      setBusy(false);
      return;
    }
    const n = ++seq.current;
    setBusy(true);
    const ask = async () => {
      try {
        const [w, p] = JSON.parse(key) as [CardWho, CardPick];
        const x = await window.api.cardPreview(w, p);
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
    const t = setTimeout(ask, first.current ? 0 : WAIT);
    first.current = false;
    return () => clearTimeout(t);
  }, [key, watch, paused]);
  return { pv, busy, err };
}
