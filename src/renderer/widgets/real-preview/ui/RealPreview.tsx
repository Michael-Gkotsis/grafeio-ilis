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
import { useEffect, useState } from 'react';
import type { FormPv, FormPvReq } from '../../../../shared/api';
import { cx } from '../../../shared/lib/cx';
import { isShown } from '../../../shared/lib/shown';
import { useMapOpen, useNav, useStore } from '../../../shared/model';
import { Alert, Button, pagesIn, PvPager, Segmented, usePvPages } from '../../../shared/ui';
import { useRealPreview } from '../model/useRealPreview';
import { markCss } from '../model/view';

/** «Οδηγός ΗΚΑΠ…», only while the page ΗΚΑΙ is open. */
function HkWizardButton() {
  const nav = useNav();
  const { settings } = useStore().state;
  if (!isShown(settings, 'hkai')) return null;
  return (
    <Button size="sm" onClick={() => nav.go('hkai', { hkwiz: '1' })}>
      Οδηγός ΗΚΑΠ…
    </Button>
  );
}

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
  const host = usePvPages(pv, i, pg, markCss(pv?.marks || []));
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
        {pages > 1 && <PvPager pg={pg} pages={pages} set={setPage} />}
      </div>
      {err && (
        <Alert tone="bad">
          <span>{err}</span>
          {stop && !stop.missing && !stop.ownOnly && (
            <Button size="sm" onClick={() => openMap(stop.form)}>
              Άνοιξε τον χάρτη…
            </Button>
          )}
          {stop?.ownOnly && !nav.params.hkwiz && <HkWizardButton />}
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
