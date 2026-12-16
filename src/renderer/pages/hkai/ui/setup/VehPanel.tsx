// The panel of «ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ»: «Από το μητρώο οχημάτων» and the vehicle line that is the same every day.
// Purpose: `VehPanel` is the part of the old card «Ενότητες της ΗΚΑΙ» that holds the vehicle fields, moved here with the same commands.
// Does NOT: switch the section (the switch of the row does) or hold state (`useHkaiSections` does).
// Owner layer: renderer/pages/hkai. Why: PC.6c (Michael 15/12, mockup C14). Same saves as before, so a vehicle saved here reads the same everywhere.
// Covering test: test/pc6c-parts-screen.test.ts, test/screens-main.test.ts.
import { REG_NOTE } from '../../../../features/hk-veh-switch';
import { Button } from '../../../../shared/ui';
import { HK } from '../../../../../shared/unit';
import type { useHkaiSections } from '../../model/useHkaiSections';
import { VEHICLE_FIELDS, parseCount } from '../../model/view';

/** The panel; `sec` is the result of `useHkaiSections`. */
export function VehPanel({ sec }: { sec: ReturnType<typeof useHkaiSections> }) {
  const { toast, cur, veh, setVeh, save, vehDirty } = sec;
  return (
    <div className="hkback__form">
      <h3 className="hkstates__title">ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ</h3>
      <label className="rule">
        <input
          type="checkbox"
          className="ui-check"
          checked={!!cur.vehReg}
          onChange={async (e) => {
            const on = e.target.checked;
            const text = on ? 'κατάσταση οχημάτων από το μητρώο' : 'κατάσταση οχημάτων με το χέρι';
            if (await save({ ...cur, vehReg: on || undefined }, text))
              toast({
                text: on
                  ? 'Η κατάσταση οχημάτων γεμίζει από το μητρώο οχημάτων'
                  : 'Η κατάσταση οχημάτων γράφεται όπως την έχεις ορίσει εδώ',
              });
          }}
        />
        <span>
          <b>Από το μητρώο οχημάτων</b>
          <small>
            Προβλέπονται, σε κίνηση (km ή γέμισμα τη μέρα), για συντήρηση (επισκευή ή καθυστέρηση), ακινησία και είδος
            βγαίνουν από την οθόνη Οχήματα. Ό,τι γράψεις παρακάτω υπερισχύει· άφησε κενό ό,τι θες να υπολογίζεται.
            {cur.vehReg ? ' ' + REG_NOTE : ''}
          </small>
        </span>
      </label>
      <div className="field">
        <span className="field__label">Όχημα (ίδιο κάθε μέρα)</span>
        <div className="settings-grid">
          <label className="field">
            <span className="field__help">Είδος</span>
            <input className="ui-input" value={veh.type} onChange={(e) => setVeh({ ...veh, type: e.target.value })} />
          </label>
          {VEHICLE_FIELDS.map(([k, l]) => (
            <label key={k} className="field">
              <span className="field__help">{l}</span>
              <input
                className="ui-input"
                type="number"
                min="0"
                value={veh[k] ?? ''}
                onChange={(e) => setVeh({ ...veh, [k]: parseCount(e.target.value) })}
              />
            </label>
          ))}
        </div>
        {vehDirty && (
          <div className="toolbar">
            <Button
              size="sm"
              onClick={async () => {
                if (await save({ ...cur, veh }, 'όχημα')) toast({ text: 'Αποθηκεύτηκε το όχημα της ' + HK() });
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
