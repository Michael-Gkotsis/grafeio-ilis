// «Οι άνδρες της υπηρεσίας …» in the ΗΚΑΙ map: the services that count in a column of their own (PR 2.14, P-181).
//
// Purpose: `svcColumns` lists the services of the unit whose «Στήλη ΗΚΑΙ» is one of the user's own columns («Δικές μου
//   στήλες»); a label that counts such a column counts exactly the men of that service. `SVC_PICK` is the choice of the
//   screen «Τι μετρά» that offers them.
// Does NOT: count anybody or make the rule (cellMapHkDraft.ts `colOfPick` does: the rule is the state of the column).
// Owner layer: core/excel-in (pure).
// Why: the sergeant did not find the way «own column» → «Στήλη ΗΚΑΙ» of the service → the label, and used a trick that
//   breaks when somebody is really in the column he borrowed.
// Covering test: test/pr214-hk.test.ts.
import { splitLy } from '../model/splitLy';
import type { Settings } from '../model/settings';
import { hkColOwn } from '../people/hkRows';

/** The choice of «Τι μετρά» that lists the services with a column of their own. */
export const SVC_PICK = { value: 'svc', label: 'Οι άνδρες της υπηρεσίας …' } as const;

/** One service with a column of its own: the id of the service, its name, the key and the name of the column. */
export interface SvcColumn {
  id: string;
  name: string;
  key: string;
  col: string;
}

/** The services (every duty form, not the deleted or inactive ones) whose «Στήλη ΗΚΑΙ» is an own column. */
export function svcColumns(settings: Settings): SvcColumn[] {
  const forms = [settings.blocks, settings.blocksSpen, ...(settings.phases || []).map((phase) => phase.blocks)];
  const seen = new Set<string>();
  return forms.flatMap((blocks) =>
    splitLy(blocks || []).flatMap((block): SvcColumn[] => {
      const own = block.hkCol && !block.hidden && !block.gone ? hkColOwn(block.hkCol, settings.lists) : undefined;
      if (!own || seen.has(block.id)) return [];
      seen.add(block.id);
      return [{ id: block.id, name: block.name, key: own.key, col: own.name }];
    }),
  );
}
