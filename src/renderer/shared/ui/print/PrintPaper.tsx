// The right side of a window «Εκτύπωση…»: the pages of the real file.
//
// Purpose: `PrintPaper` shows one page at a time with the pager; the old pages stay while new ones are made.
// Does NOT: ask main (shared/model/usePrintOut.ts).
// Owner layer: renderer/shared/ui/print.
// Covering test: test/room-print-window.test.ts, test/armory-print-window.test.ts.
import { useEffect, useMemo, useState } from 'react';
import type { FormPv } from '../../../../shared/api';
import { Alert, pagesIn, PvPager, usePvPages } from '..';

export function PrintPaper({ pv, busy, err }: { pv: FormPv | null; busy: boolean; err: string }) {
  const [page, setPage] = useState(1);
  // each θάλαμος or rack is its own sheet: the pager walks through all of them
  const pages = useMemo(() => (pv ? pv.sheets.map((s) => pagesIn(s.html)) : []), [pv]);
  const total = pages.reduce((a, b) => a + b, 0);
  const pg = Math.max(1, Math.min(page, total || 1));
  useEffect(() => {
    if (page !== pg) setPage(pg);
  }, [page, pg]);
  let sheet = 0;
  let inSheet = pg;
  while (sheet < pages.length - 1 && inSheet > pages[sheet]) inSheet -= pages[sheet++];
  const host = usePvPages(pv, sheet, inSheet);
  return (
    <div className="rprint__paper">
      <div className="rprint__bar">
        {total > 1 && <PvPager pg={pg} pages={total} set={setPage} className="rprint__pager" />}
        {busy && pv && <span role="status">Ενημερώνεται…</span>}
      </div>
      {err && <Alert tone="bad">{err}</Alert>}
      {pv?.warnings.length ? <Alert tone="warn">{pv.warnings.join(' · ')}</Alert> : null}
      <div ref={host} className="rprint__page" />
      {!pv && !err && <p className="rprint__wait">Φτιάχνεται η προεπισκόπηση…</p>}
    </div>
  );
}
