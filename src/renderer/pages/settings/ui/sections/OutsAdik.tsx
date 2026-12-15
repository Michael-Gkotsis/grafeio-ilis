// «Ρυθμίσεις › Υπογραφές › Εξοδούχοι»: the group Β of the ΔΥΝΑΜΗ page for Άγνοια, Λιποταξία and Αδικ. απουσία.
// Purpose: `OutsAdik`, shown under the Εξοδούχοι signatures when the out list has the «Όλη η δύναμη» shape.
// Does NOT: write the Excel (main/shared/forms/outsAll.ts) or pick the group (core/model/status.ts `adikGroupOf`).
// Owner layer: renderer/pages/settings. Why: the setting is part of the same «Όλη η δύναμη» sheet as OutsSig2.
// Covering test: test/audit-1811-phase1.test.ts, test/screens-settings-guide.test.ts.
import {
  ADIK_GROUPS,
  ADIK_APS_TYPES,
  TYPES,
  adikGroupDefault,
  adikGroupOf,
  type AdikGroup,
} from '../../../../../shared/domain';
import { DAY_GROUPS } from '../../../../../shared/outsDay';
import { useStore } from '../../../../shared/model';
import { Select, type ValueEvent } from '../../../../shared/ui';

const groupTitle = (g: AdikGroup) => DAY_GROUPS.find((x) => x[0] === g)?.[2] ?? '';

/** «Στη ΔΥΝΑΜΗ των Εξοδούχων μπαίνει στην ομάδα». */
export function OutsAdik() {
  const { state, run } = useStore();
  const pick = (type: string, g: AdikGroup) => {
    const cur = { ...(state.settings.outsAdik ?? {}) };
    if (g === adikGroupDefault(type)) delete cur[type];
    else cur[type] = g;
    return run(
      {
        t: 'setSettings',
        settings: { outsAdik: Object.keys(cur).length ? cur : undefined },
        text: 'ΔΥΝΑΜΗ εξοδούχων, ' + TYPES[type as 'AGN'].label + ': ομάδα ' + groupTitle(g),
      },
      false,
    );
  };
  return (
    <div
      className="adikgrp"
      style={{ marginTop: '14px', paddingTop: '10px', borderTop: '1px solid var(--line, #d0d4c4)' }}
    >
      <div style={{ marginBottom: '6px' }}>
        <b>Στη ΔΥΝΑΜΗ των Εξοδούχων μπαίνει στην ομάδα</b>
      </div>
      {ADIK_APS_TYPES.map((ty) => (
        <div key={ty} className="toolbar" style={{ alignItems: 'center', marginBottom: '4px' }}>
          <span style={{ minWidth: '170px' }}>{TYPES[ty].label}</span>
          <Select
            className="ui-select"
            aria-label={'Ομάδα ΔΥΝΑΜΗΣ για: ' + TYPES[ty].long}
            value={adikGroupOf(state.settings, ty)}
            onChange={(e: ValueEvent) => pick(ty, e.target.value as AdikGroup)}
          >
            {ADIK_GROUPS.map((g) => (
              <option key={g} value={g}>
                {'Β' + g[1] + '. ' + groupTitle(g)}
              </option>
            ))}
          </Select>
        </div>
      ))}
      <p className="note" style={{ marginTop: 0 }}>
        Ισχύει στη μορφή «Όλη η δύναμη», στη σελίδα 2 (ΔΥΝΑΜΗ). Οι ομάδες Β5 και Β6 γράφονται μόνο όταν υπάρχει κάποιος
        σε αυτήν.
      </p>
    </div>
  );
}
