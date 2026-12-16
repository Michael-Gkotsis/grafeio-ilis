// Step 2 «Γραμμές και στήλες» of the «Οδηγός ΗΚΑΙ»: the rows (ranks), the own columns and the cadre per rank.
//
// Purpose: `StepRows` (mockup A12) shows the SAME cards as Ρυθμίσεις › Μονάδα και έντυπα and the ΗΚΑΙ screen: the rows
//   card (`HkRowsCard`), «Δικές μου στήλες» (`HkColsCard`) and «Στελέχη ανά βαθμό» (`CadreCard`). They save by themselves.
// Does NOT: add a setting or a card of its own.
// Owner layer: renderer/pages/hkai. Why: PB.2a.
// Covering test: test/pb2-hk-wizard-ui.test.ts.
import { HkColsCard, HkRowsCard } from '../../../../features/hk-rows';
import { CadreCard } from '../CadreCard';

/** The step. */
export function StepRows() {
  return (
    <div className="hkwiz__step">
      <HkRowsCard bare={true} />
      <HkColsCard />
      <CadreCard warn={false} />
    </div>
  );
}
