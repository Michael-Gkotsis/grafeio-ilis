// The page «Υπηρεσίες › Ρύθμιση › Κανόνες υπηρεσιών» (and «Ώρες»): the body of the rules dialog drawn inside the tab.
// Purpose: `RulesPage` draws the SAME three tabs (Κανόνες · Πώς διαλέγει η εφαρμογή · Ώρες), one draft and one
//   «Αποθήκευση» as `RulesDialog`, but as a page under a back line (mockup B17, Michael 15/12).
// Does NOT: hold state or save anything itself (`useRulesDialog` does, the same hook and commands as the dialog) or
//   replace the dialog: the «⋯» menu of Θέσεις still opens the dialog.
// Owner layer: renderer/pages/guard. Why: PA.6b moves the setup of the duties next to the seats; a page in the tab
//   needs no window, and the unsaved draft is declared with `usePending`, so a click away asks first.
// Covering test: test/pa6b-guard-setup.test.ts.
import { requestLeave, usePending } from '../../../../shared/lib/pending';
import { Button, Card, Segmented, Why } from '../../../../shared/ui';
import { useRulesDialog } from '../../model/useRulesDialog';
import { hoursTab } from '../HoursTab';
import { orderTab } from '../OrderTab';
import { rulesTab } from '../RulesTab';

/** Props of {@link RulesPage}. */
export interface RulesPageProps {
  /** The tab to open on: `rules`, `order` or `hours`. */
  first: string;
  /** Back to the list of the parts (after a save or «Άκυρο»). */
  onBack: () => void;
  /** Open another tab of the screen «Υπηρεσίες» (`who`, `skips`, `check`). */
  onTab: (tab: string) => void;
  /** Open the dialog of the permanent Λ/Υ-Δ/Υ (on the tab «Θέσεις»). */
  onFixed: () => void;
}

/** The page. */
export function RulesPage({ first, onBack, onTab, onFixed }: RulesPageProps) {
  const d = useRulesDialog(onBack, first);
  const { tab, setTab, badHour, badT, badTxt, dirty, save } = d;
  usePending(dirty, {
    label: 'Κανόνες υπηρεσιών',
    bar: false,
    save: async () => {
      if (badT) return false;
      await save();
      return true;
    },
    discard: onBack,
  });
  return (
    <Card title="Κανόνες υπηρεσιών">
      <p className="note">
        Ποιος μπαίνει σε υπηρεσία και με ποια σειρά. Ισχύουν στην επιλογή ατόμου και στην αυτόματη συμπλήρωση.
      </p>
      <Segmented
        value={tab}
        onChange={setTab}
        label="Καρτέλες των κανόνων"
        items={[
          { value: 'rules', label: 'Κανόνες' },
          { value: 'order', label: 'Πώς διαλέγει η εφαρμογή' },
          { value: 'hours', label: 'Ώρες' + (badHour ? ' ⚠' : '') },
        ]}
      />
      {tab === 'rules'
        ? rulesTab(
            d,
            (t) => requestLeave(() => onTab(t)),
            () => requestLeave(onFixed),
          )
        : tab === 'order'
          ? orderTab(d, (t) => requestLeave(() => onTab(t)))
          : hoursTab(d)}
      <div className="toolbar rulespage__foot">
        <Why text={badT && badTxt} />
        <Button variant="outline" onClick={() => requestLeave(onBack)}>
          Άκυρο
        </Button>
        <Button disabled={badT} why={badTxt} onClick={save}>
          Αποθήκευση
        </Button>
      </div>
    </Card>
  );
}
