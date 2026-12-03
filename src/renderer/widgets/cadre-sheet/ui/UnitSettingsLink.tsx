// The link «Ρυθμίσεις › Μονάδα και έντυπα» of the leave tab and its dialog.
// Purpose: `UnitSettingsLink` opens the settings box where the leave kinds are set (route `templates`, tab `unit`).
// Does NOT: know the route table (GoLink does the going, and asks about unsaved changes).
// Owner layer: renderer/widgets/cadre-sheet. Why: a hint that names a settings section must be a link, never plain text
//   (UX Χ5); one component keeps the wording in one place.
// Covering test: test/ux-names.test.ts.
import { GoLink } from '../../../shared/ui';

/** The link, as one line of text. */
export function UnitSettingsLink() {
  return (
    <GoLink view="templates" params={{ tab: 'unit' }}>
      Ρυθμίσεις › Μονάδα και έντυπα
    </GoLink>
  );
}
