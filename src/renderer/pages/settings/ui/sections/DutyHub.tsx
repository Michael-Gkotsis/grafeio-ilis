// The hub «Ρυθμίσεις › Υπηρεσίες»: seven rows, each with a sentence, what is set now and «Άνοιξε ›».
// Purpose: `DutyHub` (UX v2 step 4, plan section 9): the setup of the services opens on sentences, not on three levels
//   of tabs; a row opens its page (with the line «‹ Ρυθμίσεις › Υπηρεσίες › …») or the dialog of the screen «Υπηρεσίες».
// Does NOT: change a setting (every row only opens) or hold state.
// Owner layer: renderer/pages/settings. Why: rule R12 (each setting shows its value) and R11 (a page for a large job).
// Covering test: test/ux-duty-hub.test.ts.
import { requestLeave } from '../../../../shared/lib/pending';
import { useNav, useStore } from '../../../../shared/model';
import { settingShown } from '../../../../shared/lib/shown';
import { NextStep, SettingList, SettingRow } from '../../../../shared/ui';
import { HUB_ROWS, hubNow } from '../../model/dutyHub';

/** The hub: a line that says where «Ποιος κάνει τι» is, and the seven rows. */
export function DutyHub() {
  const nav = useNav();
  const { state } = useStore();
  return (
    <div className="stack">
      <NextStep tone="info" title="«Ποιος κάνει τι» και «Εξαιρέσεις» ενός ατόμου μένουν στην οθόνη «Υπηρεσίες».">
        Εδώ βάζεις τους κανόνες για όλη τη μονάδα.
      </NextStep>
      <SettingList>
        {HUB_ROWS.filter((r) => !('tab' in r.go) || settingShown(state.settings, r.go.tab)).map((r) => (
          <SettingRow
            key={r.key}
            title={r.title}
            text={r.text}
            now={hubNow(r.key, state)}
            onClick={() =>
              requestLeave(() =>
                'view' in r.go ? nav.go(r.go.view, { gopen: r.go.gopen }) : nav.set({ tab: r.go.tab, dsub: r.go.dsub }),
              )
            }
          />
        ))}
      </SettingList>
    </div>
  );
}
