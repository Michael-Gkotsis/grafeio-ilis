// The preview of the SAME file that the export writes, as pages as they will be printed.
//
// Purpose: `RealPreview` shows the pages main made from the real form (the template, the active blocks, the header and the
//   signatures that apply). Pink cells mark the empty seats of the ΦΡΟΥΡΑ (screen only). It makes the file again after
//   every change of the data (`watch`), the old pages stay until then.
//   When the unit's services file does not fill, «Άνοιξε τον χάρτη…» stands next to the reason (main #590).
// Does NOT: fill a form (main does: `formPreview`) or draw its own picture of the Excel.
// Owner layer: renderer/widgets/real-preview. Imports shared/ui, shared/lib and its own model.
// Why: ported from main (#377, src/renderer/realPreview.ts), @decision Michael 24/11: «πάντα να αντικατοπτρίζεται το σωστό
//   έντυπο». The pages live in a shadow root so the CSS of the print engine does not touch the app.
// Covering test: test/real-preview.test.ts, test/cell-map-stop.test.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormPv, FormPvReq } from '../../../../shared/api';
import { PAGE_CSS } from '../../../shared/lib/pageCss';
import { cx } from '../../../shared/lib/cx';
import { useMapOpen, useNav } from '../../../shared/model';
import { Alert, Button, Segmented } from '../../../shared/ui';
import { useRealPreview } from '../model/useRealPreview';
import { markCss, pagesIn } from '../model/view';

/**
 * Props of `RealPreview`.
 * @param req which file (kind, date…)
 * @param watch whatever changes when the data change (e.g. the state)
 * @param sheet which sheet to show; without it the sheets are tabs here
 * @param initial a ready preview (tests): nothing is asked
 */
export interface RealPreviewProps {
  req: FormPvReq;
  watch?: unknown;
  sheet?: number;
  initial?: FormPv;
  onLoad?: (pv: FormPv) => void;
  className?: string;
}

/** The pages of one sheet in a shadow root, in the full width of the frame (the numbers of the print engine are px of the page). */
function usePages(pv: FormPv | null, i: number, pg: number) {
  const host = useRef<HTMLDivElement>(null);
  const root = useRef<ShadowRoot | null>(null);
  const cur = pv?.sheets[i];
  const fit = useCallback(() => {
    const r = root.current;
    const el = host.current;
    if (!r || !el) return;
    const w = r.querySelector('.wrap') as HTMLElement | null;
    const p = r.querySelector('.pg:not([hidden])') as HTMLElement | null;
    if (w)
      (w.style as unknown as { zoom: string }).zoom = p
        ? String(Math.min(1, (el.clientWidth - 4) / p.offsetWidth))
        : '1';
  }, []);
  // `cur` follows `pv` and `i`
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (!root.current) root.current = el.attachShadow({ mode: 'open' });
    root.current.innerHTML =
      '<style>' +
      PAGE_CSS +
      (pv?.css || '') +
      markCss(pv?.marks || []) +
      '</style><div class="wrap">' +
      (cur?.html || '') +
      '</div>';
    const all = [...root.current.querySelectorAll<HTMLElement>('.pg')];
    for (const [k, p] of all.entries()) p.hidden = all.length > 1 && k !== pg - 1;
    fit();
  }, [pv, i, pg, fit]);
  useEffect(() => {
    const el = host.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);
  return host;
}

/** The pager «‹ Σελίδα 1 από 3 ›». */
function Pager({ pg, pages, set }: { pg: number; pages: number; set(n: number): void }) {
  return (
    <span className="rep-pvbar__pg">
      <Button
        size="icon"
        variant="ghost"
        aria-label="Προηγούμενη σελίδα"
        data-tip="Προηγούμενη σελίδα"
        disabled={pg <= 1}
        onClick={() => set(pg - 1)}
      >
        ‹
      </Button>
      <span role="status">{'Σελίδα ' + pg + ' από ' + pages}</span>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Επόμενη σελίδα"
        data-tip="Επόμενη σελίδα"
        disabled={pg >= pages}
        onClick={() => set(pg + 1)}
      >
        ›
      </Button>
    </span>
  );
}

/** The preview. */
export function RealPreview({ req, watch, sheet, initial, onLoad, className }: RealPreviewProps) {
  const { pv, busy, err, stop, again, key } = useRealPreview(req, watch, initial, onLoad);
  const openMap = useMapOpen();
  const nav = useNav();
  const [tab, setTab] = useState(0);
  const [page, setPage] = useState(1);
  const i = Math.min(sheet ?? tab, Math.max(0, (pv?.sheets.length || 1) - 1));
  const cur = pv?.sheets[i];
  const pages = cur ? pagesIn(cur.html) : 0;
  const pg = Math.max(1, Math.min(page, pages || 1));
  // back to the first page when the sheet or the file changes
  useEffect(() => {
    setPage(1);
  }, [i, key]);
  const host = usePages(pv, i, pg);
  return (
    <div className={cx('realpv', className)}>
      <div className="rep-pvbar">
        {sheet == null && pv && pv.sheets.length > 1 && (
          <Segmented
            small={true}
            value={String(i)}
            onChange={(v: string) => setTab(+v)}
            items={pv.sheets.map((s, k) => ({ value: String(k), label: s.name }))}
          />
        )}
        {busy && pv && (
          <span className="realpv__busy" role="status">
            Ενημερώνεται…
          </span>
        )}
        {pages > 1 && <Pager pg={pg} pages={pages} set={setPage} />}
      </div>
      {err && (
        <Alert tone="bad">
          <span>{err}</span>
          {stop && !stop.missing && !stop.ownOnly && (
            <Button size="sm" onClick={() => openMap(stop.form)}>
              Άνοιξε τον χάρτη…
            </Button>
          )}
          {stop?.ownOnly && !nav.params.hkwiz && (
            <Button size="sm" onClick={() => nav.go('hkai', { hkwiz: '1' })}>
              Οδηγός ΗΚΑΠ…
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={again}>
            Ξαναδοκίμασε
          </Button>
        </Alert>
      )}
      <div className={cx('rep-pv', busy && 'is-busy')}>
        <div ref={host} className="rep-pv__page" />
        {!pv && !err && <div className="empty">Φτιάχνεται η προεπισκόπηση…</div>}
      </div>
      {pv && pv.warnings.length > 0 && (
        <ul className="realpv__warn">
          {pv.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      {pv?.mapOpen && (
        <Button size="sm" variant="outline" onClick={() => openMap(pv.mapOpen!.form)}>
          {pv.mapOpen.see ? 'Δες τα' : 'Άνοιξε τον χάρτη…'}
        </Button>
      )}
    </div>
  );
}
