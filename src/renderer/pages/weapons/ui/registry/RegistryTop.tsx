// The head of the registry tabs: the screen head (title and tabs), then help, summary, the main button and the menus.
// Purpose: `RegistryTop` draws the screen head and the row of «Μητρώο όπλων» and «Υλικό»: one main button (+ new item), the rest in
//   the menu «Περισσότερα», the explanation behind the «?» button.
// Does NOT: hold state (model/useRegistry.tsx) or run a command.
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts RegistryView, #382, Michael 24/11).
// Covering test: test/oplismos-redesign.test.ts.
import type { ReactNode } from 'react';
import { WeaponsHead } from '../WeaponsHead';
import { useWeaponFile } from '../../model/useWeaponFile';
import type { RegistryModel } from '../../model/useRegistry';
import { Button, Icon } from '../../../../shared/ui';
import { HelpPop, MenuBtn, type MenuItem } from '../../../../widgets/registry-kit';
import { useStore } from '../../../../shared/model';
import { sideShown } from '../../../../shared/lib/functions';
import { joinWords } from '../../../../shared/lib/joinWords';

/** The «?»: the explanation of the tab, away from the screen. */
function HelpBtn({ weapon }: { weapon: boolean }) {
  const { settings } = useStore().state;
  const who = joinWords([sideShown(settings, 'p') && 'στρατιώτη', sideShown(settings, 'c') && 'στελέχους'], 'ή');
  return (
    <HelpPop title={weapon ? 'Μητρώο όπλων' : 'Υλικό'}>
      {weapon ? (
        <>
          <p>
            {'Όλα τα όπλα της μονάδας, ένα ανά γραμμή. Ο αριθμός όπλου ενός ' + who + ' (καρτέλα «Όπλα ανά άτομο»)'}{' '}
            είναι το ίδιο όπλο: φαίνεται εδώ από το Δυναμολόγιο και γίνεται εγγραφή του μητρώου όταν το αλλάξεις
            (συντήρηση, κατάσταση, παρατηρήσεις…). Ο κάτοχος, ο τύπος και η θέση οπλοβαστού του κύριου όπλου αλλάζουν
            και από τις δύο πλευρές και μένουν πάντα ίδια.
          </p>
          <p>
            Τσέκαρε πολλές γραμμές για μαζική ενέργεια (συντήρηση, χρέωση, επισκευή, εκτύπωση). Με ↑/↓ πας στην
            προηγούμενη ή την επόμενη γραμμή.
          </p>
          <p>
            Το υλικό (διόπτρες, ασύρματοι, ιματισμός…) έχει δική του καρτέλα, «Υλικό». Τα οχήματα είναι στην οθόνη
            Οχήματα.
          </p>
        </>
      ) : (
        <>
          <p>
            Το υλικό της μονάδας (διόπτρες, ασύρματοι, ιματισμός, λοιπό υλικό) με ποσότητα, σειριακό, κάτοχο και θέση,
            χωρίς οπλοβαστό. Τα πεδία κάθε κατηγορίας (π.χ. κανάλι ασυρμάτου) φαίνονται στην καρτέλα δεξιά.
          </p>
          <p>Κατηγορίες, τύποι, παρελκόμενα και πεδία αλλάζουν από Ρυθμίσεις › Μητρώο οπλισμού και υλικού.</p>
        </>
      )}
    </HelpPop>
  );
}

/** The summary line: the numbers of the tab. */
function summary(m: RegistryModel, weapon: boolean): string {
  const total = m.mine.length;
  if (weapon)
    return total + (total === 1 ? ' όπλο · ' : ' όπλα · ') + m.held + ' χρεωμένα · ' + m.repair + ' προς επισκευή';
  const cats = new Set(m.mine.map((r) => r.a.cat)).size;
  return (
    'Υλικό: ' + total + (total === 1 ? ' είδος' : ' είδη') + ' σε ' + cats + ' κατηγορίες · ' + m.free + ' αχρέωτα'
  );
}

/** Props of `RegistryTop`. */
export interface RegistryTopProps {
  m: RegistryModel;
  /** The tabs of the screen (the page owns them). */
  tabs: ReactNode;
}

/** The two top rows. */
export function RegistryTop({ m, tabs }: RegistryTopProps) {
  const weapon = m.mode === 'weapon';
  const file = useWeaponFile();
  const { xl, exportXl, checked, chk } = m;
  const printItems: MenuItem[] = [
    {
      label: 'Εκτύπωση (προεπισκόπηση)',
      fn: () => exportXl(true),
      disabled: xl,
      tip: 'Προεπισκόπηση εκτύπωσης του «ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ», όπως φαίνεται το φίλτρο',
    },
    {
      label: 'Εκτύπωση επιλεγμένων (' + chk.size + ')',
      fn: () =>
        exportXl(
          true,
          checked.map((r) => r.key),
        ),
      disabled: xl || !chk.size,
      tip: 'Μόνο οι τσεκαρισμένες γραμμές',
    },
    { sep: true },
    {
      label: 'Αποθήκευση σε Excel «ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ»',
      fn: () => exportXl(false),
      disabled: xl,
      tip: 'Νέο αρχείο: ένα φύλλο ανά τύπο όπλου, ένα ανά κατηγορία υλικού και ΣΥΝΟΛΑ. Βγάζει ό,τι φαίνεται (κατηγορία, φίλτρο, αναζήτηση).',
    },
  ];
  const moreItems: MenuItem[] = [
    ...(weapon
      ? [
          {
            label: 'Αρχείο οπλισμού μονάδας…',
            fn: file.pick,
            tip: 'Έχει η μονάδα σου δικό της αρχείο οπλισμού; Δείξε τι είναι κάθε φύλλο, στήλη και λέξη και πέρασέ το στο Μητρώο. Το αρχείο σου δεν αλλάζει ποτέ',
          },
        ]
      : []),
    {
      label: 'Κατηγορίες, τύποι, παρελκόμενα…',
      fn: () => m.nav.go('templates', { tab: 'assets' }),
      tip: 'Ρυθμίσεις › Μητρώο οπλισμού και υλικού',
    },
    { label: 'Καθάρισε αναζήτηση και φίλτρα', fn: m.clear },
  ];
  return (
    <>
      {file.dialog}
      <WeaponsHead tabs={tabs} />
      <div className="op__top">
        <HelpBtn weapon={weapon} />
        <span className="op__sum">{summary(m, weapon)}</span>
        <span className="op__topacts">
          <Button onClick={() => m.setDlg({ t: 'edit' })}>{weapon ? '+ Νέο όπλο' : '+ Νέο υλικό'}</Button>
          {weapon && (
            <Button
              variant="outline"
              onClick={file.pick}
              data-tip="Έχει η μονάδα σου δικό της αρχείο οπλισμού; Δείξε τι είναι κάθε φύλλο, στήλη και λέξη. Το αρχείο σου δεν αλλάζει ποτέ"
            >
              Αρχείο οπλισμού μονάδας…
            </Button>
          )}
          <MenuBtn label="Περισσότερα" items={moreItems} />
          <span className="op__split">
            <Button
              variant="outline"
              disabled={xl}
              onClick={() => exportXl(true)}
              data-tip="Προεπισκόπηση εκτύπωσης του ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ, όπως φαίνεται το φίλτρο"
            >
              {Icon.print}Εκτύπωση
            </Button>
            <MenuBtn caretOnly items={printItems} label="Επιλογές εκτύπωσης" />
          </span>
        </span>
      </div>
    </>
  );
}
