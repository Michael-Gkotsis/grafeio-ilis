// «Ρυθμίσεις › Εμφάνιση» card (second half): theme, density, menu, Excel preview zoom and «βαθμός πριν το όνομα».
// Purpose: `AppearanceCard`, the settings of THIS PC (not of the database): they apply at once, no restart.
// Does NOT: save to the database; `usePrefs` keeps them in localStorage (`grafeio.prefs`).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/settings.ts (Phase 6, S4); the markup, keys
//   and
//   text nodes are exactly what the htm version rendered. The row is a plain function, not a component.
// Covering test: test/screens-settings-guide.test.ts, test/prefs.test.ts.
import { usePrefs, type Prefs } from '../../../../shared/lib/prefs';
import { Card, Segmented } from '../../../../shared/ui';
import { CapsRow, DockRow, SizeRows, SizeSample, TipsRow } from './SizeRows';

/** One preference row: label, help and the segmented choice. */
function prefRow<K extends 'theme' | 'density' | 'nav' | 'xlZoom'>(
  m: ReturnType<typeof usePrefs>,
  k: K,
  label: string,
  help: string,
  items: { value: Prefs[K]; label: string }[],
) {
  return (
    <div className="pref" key={k}>
      <div>
        <b>{label}</b>
        <small>{help}</small>
      </div>
      <Segmented small={true} value={m.prefs[k]} onChange={(v: Prefs[K]) => m.set(k, v)} items={items} />
    </div>
  );
}

/** «Εμφάνιση (αυτός ο υπολογιστής)». */
export function AppearanceCard() {
  const m = usePrefs();
  const { prefs, set } = m;
  return (
    <Card title="Εμφάνιση (αυτός ο υπολογιστής)">
      <SizeRows />
      {prefRow(m, 'theme', 'Θέμα', 'Στα Windows 7 το «Όπως τα Windows» είναι φωτεινό.', [
        { value: 'light', label: 'Φωτεινό' },
        { value: 'dark', label: 'Σκοτεινό' },
        { value: 'auto', label: 'Όπως τα Windows' },
      ])}
      {prefRow(m, 'density', 'Μέγεθος οθόνης', 'Το πυκνό χωρά περισσότερες γραμμές σε οθόνη 1024×768.', [
        { value: 'normal', label: 'Άνετο' },
        { value: 'compact', label: 'Πυκνό' },
      ])}
      {prefRow(m, 'nav', 'Μενού αριστερά', 'Αυτόματο: μόνο εικόνες σε οθόνες κάτω από 1024px. Αλλάζει και με Ctrl+B.', [
        { value: 'full', label: 'Με λέξεις' },
        { value: 'rail', label: 'Μόνο εικόνες' },
        { value: 'auto', label: 'Αυτόματο' },
      ])}
      {prefRow(
        m,
        'xlZoom',
        'Το χαρτί στην οθόνη',
        'Το «Να χωρά όλο» μικραίνει το έντυπο για να φαίνεται όλο το πλάτος.',
        [
          { value: 'fit', label: 'Να χωρά όλο' },
          { value: '100', label: 'Πραγματικό μέγεθος' },
        ],
      )}
      <div className="pref">
        <div>
          <b>Βαθμός και όπλο πριν το όνομα</b>
          <small>π.χ. ΣΤΡ (ΠΖ) ΠΑΠΑΔΟΠΟΥΛΟΣ Γ. στις οθόνες· τα Excel δεν αλλάζουν</small>
        </div>
        <Segmented
          small={true}
          value={prefs.rankNames ? 'on' : 'off'}
          onChange={(v: string) => set('rankNames', v === 'on')}
          items={[
            { value: 'on', label: 'Ναι' },
            { value: 'off', label: 'Όχι' },
          ]}
        />
      </div>
      <DockRow />
      <TipsRow />
      <SizeSample />
      <CapsRow />
    </Card>
  );
}
