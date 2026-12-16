// The panel of «Προβλέπονται από τη σύνθεση»: one number for each rank, the same every day.
// Purpose: `ProvPanel` is the part of the old card «Ενότητες της ΗΚΑΙ» that holds the provided numbers, moved here with the same save.
// Does NOT: switch the section (the switch of the row does) or hold state (`useHkaiSections` does).
// Owner layer: renderer/pages/hkai. Why: PC.6c (Michael 15/12): «Προβλέπονται» is a column of the FRONT page, so it is on the tab «Μπροστά σελίδα».
// Covering test: test/pc6c-parts-screen.test.ts, test/screens-main.test.ts.
import { hkRowList } from '../../../../../shared/ranks';
import { hkRowLabel } from '../../../../../shared/unit';
import { Button } from '../../../../shared/ui';
import type { useHkaiSections } from '../../model/useHkaiSections';
import { parseCount, withProvided } from '../../model/view';

/** The panel; `sec` is the result of `useHkaiSections`. */
export function ProvPanel({ sec }: { sec: ReturnType<typeof useHkaiSections> }) {
  const { state, toast, cur, prov, setProv, save, provDirty } = sec;
  return (
    <div className="hkback__form">
      <h3 className="hkstates__title">Προβλέπονται από τη σύνθεση</h3>
      <div className="field">
        <span className="field__label">Προβλέπονται από τη σύνθεση</span>
        <div className="settings-grid">
          {hkRowList(state.settings.lists).map((r) => (
            <label key={r} className="field">
              <span className="field__help">{hkRowLabel(r)}</span>
              <input
                className="ui-input"
                type="number"
                min="0"
                placeholder="0"
                value={prov[r] || ''}
                onChange={(e) => setProv(withProvided(prov, r, parseCount(e.target.value)))}
              />
            </label>
          ))}
        </div>
        {provDirty && (
          <div className="toolbar">
            <Button
              size="sm"
              onClick={async () => {
                if (await save({ ...cur, prov }, 'προβλέπονται')) toast({ text: 'Αποθηκεύτηκαν τα «Προβλέπονται»' });
              }}
            >
              Αποθήκευση
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
