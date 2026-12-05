// Έντυπα: asks main for the picture of a form a little after the last change (not on every key: the Atom makes one
// xlsx each time).
// Purpose: `usePreview`, `PreviewState`.
// Does NOT: draw the picture (ui/Preview.tsx) or make it (main, IPC `repPreview`).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts with the same logic.
// Covering test: test/rep-page.test.ts.
import { useEffect, useRef, useState } from 'react';
import type { RepPreview, RepSource } from '../../../../shared/api';
import { previewKey } from '../../../../shared/repPage';
import type { Report } from '../../../../shared/reports';

/** What `usePreview` gives: the last picture, whether one is being made, and the error text of the last try. */
export interface PreviewState {
  pv: RepPreview | null;
  busy: boolean;
  err: string;
}

/**
 * The picture of the form `r` for the day `d` with the people `ids`, 450 ms after the last change. `raw` = the
 * template as it is, with nothing filled. `sample` = how many rows each table shows (0 = all); without it the first
 * 120 people, as before.
 */
export function usePreview(
  src: RepSource | null,
  r: Report,
  ids: (number | string)[],
  d: string,
  raw: boolean,
  sample?: number,
): PreviewState {
  const [pv, setPv] = useState<RepPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const key = previewKey(src, r, ids, d, raw, sample);
  // one picture at a time: of the changes made while one is being made, only the last is asked (each takes time on the Atom)
  const inflight = useRef<Promise<unknown> | null>(null);
  useEffect(() => {
    if (!src) {
      setPv(null);
      return;
    }
    let live = true;
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        while (inflight.current) {
          await inflight.current.catch(() => {});
          if (!live) return;
        }
        const req = window.api.repPreview(
          src,
          r,
          sample == null ? ids.slice(0, 120) : ids,
          d,
          raw,
          sample == null ? undefined : { sample },
        );
        inflight.current = req;
        req
          .finally(() => {
            if (inflight.current === req) inflight.current = null;
          })
          .catch(() => {});
        const x = await req;
        if (!live) return;
        if ('ok' in x && !x.ok) {
          setErr(x.error);
          setPv(null);
        } else {
          setErr('');
          setPv(x as RepPreview);
        }
      } catch (e) {
        if (live) setErr(String(e));
      } finally {
        if (live) setBusy(false);
      }
    }, 450);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // everything the picture depends on is in `key`
  }, [key]);
  return { pv, busy, err };
}
