// The tools line of «Οχήματα»: search, «Όλα τα είδη ▾», «Εκτύπωση ▾» and «Περισσότερα ▾».
// Purpose: `VehicleTools` draws the line; «Περισσότερα ▾» holds the rare things: Excel, categories and settings, the ΗΚΑΙ
//   switch, the explanation of the screen and «Καθάρισε».
// Does NOT: hold state (model/useVehicles.tsx), filter or build the Excel (main).
// Owner layer: renderer/pages/vehicles. Why: new look: one line for what the screen can do. The class names `wtools*` are
//   those of the tools line of «Οπλισμός».
// Covering test: test/oximata-redesign.test.ts.
import { useState } from 'react';
import { HK } from '../../../../shared/unit';
import { useHkVeh } from '../../../features/hk-veh-switch';
import { useStore } from '../../../shared/model';
import { fnShown } from '../../../shared/lib/functions';
import { Button, Dialog, MoreMenu, Select, type MoreRow, type ValueEvent } from '../../../shared/ui';
import type { VehiclesModel } from '../model/useVehicles';

/** The explanation of the screen, opened from «Περισσότερα ▾». */
function Help({ onClose }: { onClose: () => void }) {
  const { state } = useStore();
  return (
    <Dialog title="Οχήματα" onClose={onClose} footer={<Button onClick={onClose}>Εντάξει</Button>}>
      <div className="stack">
        <p>
          Κάθε όχημα της μονάδας με την καρτέλα του: συντηρήσεις, χιλιόμετρα (ώρες κινητήρα στα ερπυστριοφόρα), καύσιμα,
          παρελκόμενα, οδηγός, ακινησία και επισκευή. Με ↑/↓ πας στο προηγούμενο ή στο επόμενο.
        </p>
        <p>
          Οι αριθμοί πάνω δείχνουν πόσα είναι διαθέσιμα, σε ακινησία, προς επισκευή ή κοντά σε συντήρηση· πατώντας έναν
          φιλτράρεις τη λίστα. Κατηγορίες, τύποι και παρελκόμενα αλλάζουν από Ρυθμίσεις › Μητρώο οπλισμού και υλικού.
        </p>
        {fnShown(state.settings, 'hkai') && (
          <p>
            Η ενότητα «Κατάσταση οχημάτων» της {HK()} μπορεί να γεμίζει από εδώ ({HK()} › Στήσιμο › Πίσω σελίδα › «Από
            το μητρώο οχημάτων»): το έντυπο μένει ίδιο.
          </p>
        )}
      </div>
    </Dialog>
  );
}

/** «Εκτύπωση ▾»: the preview of the Excel file, and the file itself. */
function PrintMenu({ m }: { m: VehiclesModel }) {
  const { xl, exportXl } = m;
  const rows: MoreRow[] = [
    {
      key: 'print',
      label: 'Εκτύπωση (προεπισκόπηση)',
      disabled: xl,
      tip: 'Προεπισκόπηση εκτύπωσης του αρχείου «ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ»',
      onClick: () => exportXl(true),
    },
  ];
  return <MoreMenu className="veh__print" label="Εκτύπωση" sections={[{ key: 'print', rows }]} />;
}

function MoreTools({ m }: { m: VehiclesModel }) {
  const [help, setHelp] = useState(false);
  const hk = useHkVeh();
  const { xl, exportXl } = m;
  const files: MoreRow[] = [
    {
      key: 'excel',
      label: 'Αποθήκευση σε Excel «ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ»',
      disabled: xl,
      tip: 'Νέο αρχείο: ένα φύλλο ανά κατηγορία, ΚΑΥΣΙΜΑ και ΣΥΝΤΗΡΗΣΕΙΣ',
      onClick: () => exportXl(false),
    },
    {
      key: 'cats',
      label: 'Κατηγορίες, τύποι, παρελκόμενα…',
      tip: 'Ρυθμίσεις › Μητρώο οπλισμού και υλικού',
      onClick: () => m.nav.go('templates', { tab: 'assets' }),
    },
  ];
  const hkRows: MoreRow[] = hk.shown
    ? [{ key: 'hk', label: 'Τα οχήματα μπαίνουν στην ' + HK(), checked: hk.on, onClick: () => hk.set(!hk.on) }]
    : [];
  const rest: MoreRow[] = [
    { key: 'clear', label: 'Καθάρισε αναζήτηση και φίλτρα', onClick: m.clear },
    { key: 'help', label: 'Τι δείχνει η οθόνη', onClick: () => setHelp(true) },
  ];
  return (
    <>
      <MoreMenu
        sections={[
          { key: 'files', rows: files },
          { key: 'hk', rows: hkRows },
          { key: 'rest', rows: rest },
        ]}
      />
      {help && <Help onClose={() => setHelp(false)} />}
    </>
  );
}

/** The line. */
export function VehicleTools({ m }: { m: VehiclesModel }) {
  const { vrows, rows, filter, dq, cat } = m;
  const narrowed = !!filter || !!dq.trim() || !!cat;
  return (
    <div className="wtools">
      <div className="wtools__find">
        <input
          type="search"
          className="ui-input wtools__search"
          aria-label="Αναζήτηση οχημάτων"
          placeholder="Πινακίδα, τύπος, οδηγός"
          value={m.q}
          onChange={(e) => m.setQ(e.target.value)}
        />
      </div>
      <Select
        className="ui-select wtools__unit"
        aria-label="Είδος οχημάτων"
        value={cat}
        onChange={(e: ValueEvent) => m.setCat(e.target.value)}
      >
        <option value="">Όλα τα είδη</option>
        {m.vcats.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      {narrowed && (
        <span className="veh__shown">
          {rows.length} από {vrows.length}
          <Button variant="link" size="sm" onClick={m.clear}>
            Καθάρισε
          </Button>
        </span>
      )}
      <div className="veh__right">
        <PrintMenu m={m} />
        <MoreTools m={m} />
      </div>
    </div>
  );
}
