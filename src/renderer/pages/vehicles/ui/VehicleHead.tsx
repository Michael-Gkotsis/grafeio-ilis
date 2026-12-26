// The head of the «Οχήματα» screen: title, «?», summary line, «+ Νέο όχημα», «Περισσότερα ▾» and «Εκτύπωση ▾», and the strip.
// Purpose: `VehicleTop` draws the one-line head (same look as «Οπλισμός») and `VehicleKpis` the five counts that also work
//   as filters.
// Does NOT: hold state (model/useVehicles.tsx), build the Excel (main) or run a command.
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts VehiclesScreen, #383, Michael 24/11).
// Covering test: test/oximata-redesign.test.ts.
import { cx } from '../../../shared/lib/cx';
import { Button, Icon } from '../../../shared/ui';
import { HelpPop, MenuBtn, type MenuItem } from '../../../widgets/registry-kit';
import { HK } from '../../../../shared/unit';
import type { VehiclesModel } from '../model/useVehicles';
import type { VehicleFilter } from '../model/view';
import { useStore } from '../../../shared/model';
import { fnShown } from '../../../shared/lib/functions';

/** The explanation behind the «?». */
function Help() {
  return (
    <HelpPop title="Οχήματα">
      <p>
        Κάθε όχημα της μονάδας με την καρτέλα του: συντηρήσεις, χιλιόμετρα (ώρες κινητήρα στα ερπυστριοφόρα), καύσιμα,
        παρελκόμενα, οδηγός, ακινησία και επισκευή. Με ↑/↓ πας στο προηγούμενο ή στο επόμενο.
      </p>
      <p>
        Η λωρίδα πάνω δείχνει πόσα είναι διαθέσιμα, σε ακινησία, προς επισκευή ή κοντά σε συντήρηση· πατώντας ένα κουτί
        φιλτράρεις τον πίνακα. Κατηγορίες, τύποι και παρελκόμενα αλλάζουν από Ρυθμίσεις › Μητρώο οπλισμού και υλικού.
      </p>
      {fnShown(useStore().state.settings, 'hkai') && (
        <p>
          Η ενότητα «Κατάσταση οχημάτων» της {HK()} μπορεί να γεμίζει από εδώ ({HK()} › Στήσιμο › Πίσω σελίδα › «Από το
          μητρώο οχημάτων»): το έντυπο μένει ίδιο.
        </p>
      )}
    </HelpPop>
  );
}

/** The summary line: the numbers of the screen. */
const summary = (m: VehiclesModel): string =>
  m.vrows.length +
  (m.vrows.length === 1 ? ' όχημα · ' : ' οχήματα · ') +
  m.kpis.avail +
  ' διαθέσιμα · ' +
  (m.kpis.immobile + m.kpis.repair) +
  ' ακινησία / επισκευή';

/** The one-line head. */
export function VehicleTop({ m }: { m: VehiclesModel }) {
  const { xl, exportXl } = m;
  const printItems: MenuItem[] = [
    {
      label: 'Εκτύπωση (προεπισκόπηση)',
      fn: () => exportXl(true),
      disabled: xl,
      tip: 'Προεπισκόπηση εκτύπωσης του αρχείου «ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ»',
    },
    { sep: true },
    {
      label: 'Αποθήκευση σε Excel «ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ»',
      fn: () => exportXl(false),
      disabled: xl,
      tip: 'Νέο αρχείο: ένα φύλλο ανά κατηγορία, ΚΑΥΣΙΜΑ και ΣΥΝΤΗΡΗΣΕΙΣ',
    },
  ];
  const moreItems: MenuItem[] = [
    {
      label: 'Κατηγορίες, τύποι, παρελκόμενα…',
      fn: () => m.nav.go('templates', { tab: 'assets' }),
      tip: 'Ρυθμίσεις › Μητρώο οπλισμού και υλικού',
    },
    { label: 'Καθάρισε αναζήτηση και φίλτρα', fn: m.clear },
  ];
  return (
    <div className="op__top">
      <h1>Οχήματα</h1>
      <Help />
      <span className="op__sum">{summary(m)}</span>
      <span className="op__topacts">
        <Button onClick={() => m.setDlg({ t: 'edit' })}>+ Νέο όχημα</Button>
        <MenuBtn label="Περισσότερα" items={moreItems} />
        <span className="op__split">
          <Button
            variant="outline"
            disabled={xl}
            onClick={() => exportXl(true)}
            data-tip="Προεπισκόπηση εκτύπωσης της ΚΑΤΑΣΤΑΣΗΣ ΟΧΗΜΑΤΩΝ"
          >
            {Icon.print}Εκτύπωση
          </Button>
          <MenuBtn caretOnly items={printItems} label="Επιλογές εκτύπωσης" />
        </span>
      </span>
    </div>
  );
}

/** One tile of the strip: a button that turns its filter on or off. */
function Tile(p: { m: VehiclesModel; f: VehicleFilter; label: string; n: number; tone?: string; tip?: string }) {
  const { m, f, label, n, tone, tip } = p;
  return (
    <button
      type="button"
      className={cx('op__kpi', tone && n > 0 && 'op__kpi--' + tone)}
      aria-pressed={m.filter === f && f !== ''}
      data-tip={tip}
      onClick={() => m.setFilter(m.filter === f ? '' : f)}
    >
      <span className="op__kpi-n">{n}</span>
      <span className="op__kpi-l">{label}</span>
    </button>
  );
}

/** The strip of counts: what needs a service first (PR 2.34). */
export function VehicleKpis({ m }: { m: VehiclesModel }) {
  const { kpis: k, cfg } = m;
  const warn = cfg.warnDays;
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other filter rows
    <div className="op__kpis" role="group" aria-label="Μετρήσεις">
      <Tile m={m} f="repair" label="Προς επισκευή" n={k.repair} tone="bad" />
      <Tile
        m={m}
        f="due"
        label={'Συντήρηση σε ≤' + warn + ' μέρες'}
        n={k.due}
        tone="warn"
        tip={'Επόμενη συντήρηση σε ' + warn + ' μέρες ή στα χιλιόμετρα, και όσα έχουν περάσει το όριο'}
      />
      <Tile m={m} f="avail" label="Διαθέσιμα" n={k.avail} tone="ok" tip="Λειτουργικά, όχι σε ακινησία ή επισκευή" />
      <Tile m={m} f="immobile" label="Σε ακινησία" n={k.immobile} tone="bad" />
      <Tile m={m} f="" label="Σύνολο" n={k.total} tip="Όλα τα οχήματα του μητρώου" />
    </div>
  );
}
