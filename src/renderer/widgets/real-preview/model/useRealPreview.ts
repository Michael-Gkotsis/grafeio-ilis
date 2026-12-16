// The state of the real preview: asks main for the file, keeps the old pages while the new ones are made.
//
// Purpose: `useRealPreview` calls `formPreview` for `req`; a change of `req` asks at once, a change of the data (`watch`)
//   after a short wait (the Atom makes one xlsx at a time). The answer of an older request is dropped. A hidden window
//   asks nothing.
//   When the unit's services file does not fill, main sends `tplStop` with the error: the hook keeps it as `stop`.
// Does NOT: draw the pages (RealPreview does) or fill a form (main does).
// Owner layer: renderer/widgets/real-preview. Imports shared/api only.
// Why: ported from main (#377, src/renderer/realPreview.ts); no `.then` chain: async/await.
// Covering test: test/real-preview.test.ts.
import { useEffect, useRef, useState } from 'react';
import type { FormPv, FormPvReq, TplStop } from '../../../../shared/api';

/** ms after the last change of the data (the Atom makes one xlsx at a time). */
const WAIT = 500;

/** Is the window in front? A hidden one asks nothing. */
function useVisible(): boolean {
  const [vis, setVis] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden');
  useEffect(() => {
    const f = () => setVis(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  return vis;
}

/**
 * @param req which file (kind, date…)
 * @param watch whatever changes when the data change (e.g. the state)
 * @param initial a ready preview (tests): nothing is asked
 * @param onLoad called with each new preview
 */
export function useRealPreview(req: FormPvReq, watch: unknown, initial?: FormPv, onLoad?: (pv: FormPv) => void) {
  const [pv, setPv] = useState<FormPv | null>(initial || null);
  const [busy, setBusy] = useState(!initial);
  const [err, setErr] = useState('');
  const [stop, setStop] = useState<TplStop | null>(null);
  const [retry, setRetry] = useState(0);
  const seq = useRef(0);
  const last = useRef('');
  const now = useRef(false);
  const onLoadRef = useRef(onLoad);
  onLoadRef.current = onLoad;
  const key = JSON.stringify(req);
  const vis = useVisible();
  useEffect(
    () => () => {
      seq.current++;
    },
    [],
  );
  // `watch` and `retry` only trigger a new request; `initial` is for tests
  useEffect(() => {
    if (initial || !vis) return;
    const n = ++seq.current;
    setBusy(true);
    const ask = async () => {
      try {
        const x = await window.api.formPreview(JSON.parse(key));
        if (n !== seq.current) return; // a newer request has started: this answer is old
        setBusy(false);
        if ('ok' in x) {
          setErr(x.error);
          setStop(x.tplStop || null);
          // ΗΚΑΠ with no file of the unit (PB.2b): there is no paper at all, so an older picture must not stay on screen
          if (x.tplStop?.ownOnly) setPv(null);
          return;
        }
        setErr('');
        setStop(null);
        setPv(x);
        onLoadRef.current?.(x);
      } catch (e) {
        if (n === seq.current) {
          setBusy(false);
          setErr(String(e));
          setStop(null);
        }
      }
    };
    // another file or day: at once; a change of the data: after a short wait
    const t = setTimeout(ask, last.current === key && !now.current ? WAIT : 0);
    now.current = false;
    last.current = key;
    return () => clearTimeout(t);
  }, [key, watch, retry, vis]);
  const again = () => {
    now.current = true;
    setRetry((n) => n + 1);
  };
  return { pv, busy, err, stop, again, key };
}
