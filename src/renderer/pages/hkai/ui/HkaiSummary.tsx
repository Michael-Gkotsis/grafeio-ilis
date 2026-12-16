// The left column of the «ΗΚΑΙ» page: the numbers card and the cards below it.
// Purpose: `hkaiSummary`, a plain function the screen calls (not a component: render counts stay as they were).
// Does NOT: hold state (the screen passes `useHkai()` in; the open rows live in HkaiNumbersCard, the folds in the
//   folding card) or the rules. The KPI strip is `hkaiStrip` (HkaiStrip.tsx).
// Owner layer: renderer/pages/hkai. Why: moved from screens/other.ts (Phase 6); U13 put the counters in the shared
//   KpiStrip, the names into HkaiNumbersCard and the three cards that do not change from day to day into the folded
//   «Ρυθμίσεις της ΗΚΑΙ» at the end; PC.6a moved them to the page «Στήσιμο» and left `HkSetupEntry`.
// Covering test: test/screens-main.test.ts.
import { Writable } from '../../../shared/model';
import { RequestsLink } from '../../../widgets/requests';
import type { useHkai } from '../model/useHkai';
import { HkaiManualCard } from './HkaiManualCard';
import { HkaiMovesCard } from './HkaiMovesCard';
import { HkaiNumbersCard } from './HkaiNumbersCard';
import { HkSetupEntry } from './HkSetupEntry';

/** The summary column (or the «Σύνοψη» tab on a phone); `s` is the result of `useHkai()`. */
export function hkaiSummary(s: ReturnType<typeof useHkai>) {
  const { date, cadre } = s;
  return (
    <div className="hkai__stack">
      <HkaiNumbersCard s={s} />
      <RequestsLink date={date} />
      <HkaiMovesCard date={date} />
      {/* two editors: a read-only office shows nothing of them, also not their headers (Office levels 1.7) */}
      <Writable>
        <HkaiManualCard date={date} />
      </Writable>
      <HkSetupEntry warn={!cadre} />
    </div>
  );
}
