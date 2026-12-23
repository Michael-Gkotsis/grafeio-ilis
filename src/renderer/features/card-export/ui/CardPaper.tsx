// The right side of «Εξαγωγή καρτέλας»: the pages of the real file.
//
// Purpose: `CardPaper` shows one page at a time with the pager; the old pages stay while new ones are made.
// Does NOT: ask main (model/useCardPreview.ts).
// Owner layer: renderer/features/card-export.
// Covering test: test/card-export-ui.test.ts.
import { useEffect, useState } from 'react';
import type { FormPv } from '../../../../shared/api';
import { Alert, pagesIn, PvPager, usePvPages } from '../../../shared/ui';

export function CardPaper({ pv, busy, err }: { pv: FormPv | null; busy: boolean; err: string }) {
  const [page, setPage] = useState(1);
  const cur = pv?.sheets[0];
  const pages = cur ? pagesIn(cur.html) : 0;
  const pg = Math.max(1, Math.min(page, pages || 1));
  useEffect(() => {
    if (page !== pg) setPage(pg);
  }, [page, pg]);
  const host = usePvPages(pv, 0, pg);
  return (
    <div className="cardx__paper">
      <div className="cardx__bar">
        {pages > 1 && <PvPager pg={pg} pages={pages} set={setPage} className="cardx__pager" />}
        {busy && pv && <span role="status">Ενημερώνεται…</span>}
      </div>
      {err && <Alert tone="bad">{err}</Alert>}
      <div ref={host} className="cardx__page" />
      {!pv && !err && <p className="cardx__wait">Φτιάχνεται η προεπισκόπηση…</p>}
    </div>
  );
}
