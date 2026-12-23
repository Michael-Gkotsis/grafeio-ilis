// «Ρυθμίσεις › Μονάδα και έντυπα» card: unit kind, form header, title unit, place, cadre counts and the folders list.
// Purpose: `SettingsCard`, the first card of the «Μονάδα» section (the signatures and ΗΚΑΙ rows cards follow it).
// Does NOT: hold state (model/useUnit.ts) or the rules (model/unitView.ts).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/settings.ts (Phase 6, S4); the markup, keys
//   and
//   text nodes are exactly what the htm version rendered.
// Covering test: test/screens-settings-guide.test.ts, test/settings-unit-view.test.ts.
import type { ChangeEvent } from 'react';
import { cadreCountRows } from '../../../../../shared/ranks';
import { HK, hkRowLabel } from '../../../../../shared/unit';
import { HkHeadFields, HkRowsButton, UnitKindField } from '../../../../features/hk-rows';
import { UnitKindDialog } from '../../../../features/unit-kind';
import { Button, Card, Segmented } from '../../../../shared/ui';
import { tipProps } from '../../../../shared/lib/fieldTips';
import { fnShown } from '../../../../shared/lib/functions';
import { useUnit } from '../../model/useUnit';

type UnitModel = ReturnType<typeof useUnit>;

/** One text node: the sentence and the space before the «Αντίγραφο τώρα» link. */
const BACKUP_NOTE =
  'Κάθε μέρα αυτόματα και πριν από κάθε εισαγωγή (όλα των 14 τελευταίων ημερών, 1 ανά εβδομάδα για 8 εβδομάδες, ' +
  '1 ανά μήνα). ';

const MODES = [
  { value: 'centre' as const, label: 'Κέντρο εκπαίδευσης (ΕΣΣΟ)' },
  { value: 'unit' as const, label: 'Μονάδα (συνεχής ροή)' },
];

/** «Λειτουργία»: training centre (one ΕΣΣΟ at a time) or unit (steady flow); it applies at once. */
function modeField(m: UnitModel) {
  return (
    <div className="field">
      <span className="field__label" {...tipProps('unit.mode')}>
        Λειτουργία
      </span>
      <Segmented value={m.mode} onChange={m.setMode} items={MODES} />
      <span className="field__help">
        <b>Κέντρο:</b> όπως σήμερα, μία ΕΣΣΟ τη φορά και «Νέα ΕΣΣΟ» όταν έρχεται η επόμενη σειρά. <b>Μονάδα:</b> σταθερό
        Δυναμολόγιο με στρατιώτες από πολλές ΕΣΣΟ, που μπαίνουν και βγαίνουν από τη δύναμη όποτε χρειαστεί (μετάθεση,
        απόσπαση, απόλυση). Η αλλαγή δεν σβήνει τίποτα· γυρνάς πίσω όποτε θέλεις.
      </span>
    </div>
  );
}

/** The three header lines of the forms. */
function headerLines(m: UnitModel) {
  return (
    <div className="field">
      <span className="field__label" {...tipProps('unit.head')}>
        Κεφαλίδα εντύπων (3 γραμμές)
      </span>
      <div className="field-row">
        {[0, 1, 2].map((i) => (
          <input
            key={i}
            className="ui-input"
            style={{ flex: 1, minWidth: '160px' }}
            value={m.s.unit[i]}
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              const u = [...m.s.unit] as [string, string, string];
              u[i] = e.target.value;
              m.setS({ ...m.s, unit: u });
            }}
          />
        ))}
      </div>
    </div>
  );
}

/** The cadre counts per rank and their help. */
function cadreCounts(m: UnitModel) {
  const { s, setS, state } = m;
  return (
    <div className="field">
      <span
        className="field__label"
        style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}
        {...tipProps('unit.cadre')}
      >
        Στελέχη ανά βαθμό ({HK()}, στήλη «Τοποθετημένοι») <HkRowsButton />
      </span>
      <div className="settings-grid">
        {cadreCountRows(state.settings.lists).map((r) => (
          <label key={r} className="field">
            <span className="field__help">{hkRowLabel(r)}</span>
            <input
              className="ui-input"
              type="number"
              min="0"
              value={s.cadre[r] || 0}
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                setS({ ...s, cadre: { ...s.cadre, [r]: Math.max(0, +e.target.value || 0) } })
              }
            />
          </label>
        ))}
      </div>
      <span className="field__help">
        Μόνο τα στελέχη, χωρίς ονόματα. Οι στρατιώτες του Δυναμολογίου μετρώνται μόνοι τους, στη γραμμή του βαθμού τους.
      </span>
    </div>
  );
}

/** Where the files, the data and the backups are, and the version. */
function whereList(m: UnitModel) {
  const { state, boot, toast } = m;
  return (
    <dl className="kv">
      <dt>Αρχεία</dt>
      <dd>
        Στο {state.settings.outputDir || boot.outputDir}, εκτός αν διάλεξες άλλο στους <b>Φακέλους αρχείων</b>
        {' παρακάτω.'}
      </dd>
      <dt>Δεδομένα</dt>
      <dd>
        {boot.dataDir}{' '}
        <Button variant="link" onClick={() => window.api.openFolder('data')}>
          Άνοιξε
        </Button>
      </dd>
      <dt>Αντίγραφα</dt>
      <dd>
        {BACKUP_NOTE}
        <Button
          variant="link"
          onClick={async () => {
            const r = await window.api.backup();
            toast({
              ...(r.ok
                ? { text: 'Κρατήθηκε αντίγραφο της βάσης' }
                : { tone: 'bad' as const, title: 'Δεν κρατήθηκε αντίγραφο.', text: r.error }),
              actions: [{ label: 'Φάκελος', fn: () => window.api.openFolder('backups') }],
            });
          }}
        >
          Αντίγραφο τώρα
        </Button>
      </dd>
      <dt>Έκδοση</dt>
      <dd>{boot.version}</dd>
    </dl>
  );
}

/** «Μονάδα και έντυπα». */
export function SettingsCard() {
  const m = useUnit();
  const { s, setS, setKind, save, askKind, setAskKind, kindOnly, switchAll } = m;
  const hkai = fnShown(m.state.settings, 'hkai');
  return (
    <Card title="Μονάδα και έντυπα">
      {askKind && (
        <UnitKindDialog
          state={m.state}
          to={askKind}
          onAll={() => switchAll(askKind)}
          onKindOnly={() => {
            kindOnly(askKind);
            setAskKind(null);
          }}
          onClose={() => setAskKind(null)}
        />
      )}
      {fnShown(m.state.settings, 'people') && modeField(m)}
      <UnitKindField value={s.unitKind} onChange={setKind} report={hkai} />
      {headerLines(m)}
      {hkai && (
        <HkHeadFields
          value={s.head}
          onChange={(head: string[]) => setS({ ...s, head })}
          kind={s.unitKind}
          inSettings={true}
        />
      )}
      <div className="field-row">
        {hkai && (
          <div className="field">
            <label className="field__label" htmlFor="st-un">
              Μονάδα στον τίτλο της {HK()}
            </label>
            <input
              id="st-un"
              className="ui-input"
              value={s.unitName}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setS({ ...s, unitName: e.target.value })}
            />
          </div>
        )}
        <div className="field">
          <label className="field__label" htmlFor="st-pl">
            Τόπος (υπογραφές)
          </label>
          <input
            id="st-pl"
            className="ui-input"
            value={s.place}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setS({ ...s, place: e.target.value })}
          />
        </div>
      </div>
      {hkai && cadreCounts(m)}
      {fnShown(m.state.settings, 'outs') && (
        <p className="note" style={{ margin: 0 }}>
          Οι θάλαμοι εξόδου του Σαββατοκύριακου είναι στους <b>Θαλάμους και ουλαμούς</b>.
        </p>
      )}
      <div>
        <Button onClick={save}>Αποθήκευση ρυθμίσεων</Button>
      </div>
      <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '16px 0' }} />
      {whereList(m)}
    </Card>
  );
}
