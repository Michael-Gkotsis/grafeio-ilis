// «Κωδικοί που δεν αναγνωρίστηκαν» of the duty-check import: what each unknown code means.
// Purpose: `DutyAliases`; the choice is kept in the settings and applies to the next reads too.
// Does NOT: read the sheet; `SheetImportDialog` passes the unknown codes in. Also lists the choices saved earlier, so
//   they can be changed or taken back (PR 2.20, P-021).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/sources.ts (Phase 6); stays a component
//   (it reads the store).
// Covering test: test/screens-dialogs-forms.test.ts (snapshots sources-SheetImportDialog*), test/pr220-old-duties.test.ts.
import { KIND_NAME, codeKey, type AppState, type DutyKind } from '../../../../../shared/domain';
import { postsOf } from '../../../../../shared/rules';
import { Button, GoLink, Select, type ValueEvent } from '../../../../shared/ui';
import { useStore } from '../../../../shared/model';
import { aliasText } from '../../model/sourcesView';
import { aliasWords, savedAliases, serviceChoices } from '../../model/aliasChoices';

// A constant, not inline: the link label must not read as plain «Ρυθμίσεις › …» text in a hint (test/ux-names.test.ts).
const DUTY_SETTINGS = 'Ρυθμίσεις › Υπηρεσίες';

// The options of one select: «Δεν είναι υπηρεσία», the own services, the kinds without a seat, the seats.
function options(state: AppState) {
  const posts = postsOf(state.settings);
  const own = serviceChoices(state);
  return (
    <>
      <option value="ignore">Δεν είναι υπηρεσία</option>
      {own.length > 0 && (
        <optgroup label="Η υπηρεσία μου, χωρίς θέση (μετρά στη στήλη της)">
          {own.map((x) => (
            <option key={x.value} value={x.value}>
              {x.name}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label="Άλλη υπηρεσία χωρίς θέση">
        {(Object.keys(KIND_NAME) as DutyKind[]).map((k) => (
          <option key={k} value={'kind:' + k}>
            {KIND_NAME[k]}
          </option>
        ))}
      </optgroup>
      <optgroup label="Μία θέση (μόνο αν ο κωδικός είναι για ένα άτομο τη μέρα)">
        {posts.map((x) => (
          <option key={x.k} value={x.k}>
            {x.label}
            {x.code ? ' (' + x.code + ')' : ''}
          </option>
        ))}
      </optgroup>
    </>
  );
}

/** One select per unknown code, then the choices saved earlier (to change or take back). */
export function DutyAliases({ codes }: { codes: string[] }) {
  const { state, run } = useStore();
  const saved = savedAliases(state, codes);
  if (!codes.length && !saved.length) return null;
  const all = state.settings.dutyCodeAliases || {};
  const save = (raw: string, v: string) => {
    if (!v) return;
    run(
      {
        t: 'setSettings',
        settings: { dutyCodeAliases: { ...all, [codeKey(raw)]: v } },
        text: aliasText(state, raw, v),
      },
      false,
    );
  };
  // «Ρώτα ξανά»: the saved answer goes, the code is asked again at the next reading
  const forget = (raw: string) => {
    const { [raw]: _gone, ...rest } = all;
    run(
      {
        t: 'setSettings',
        settings: { dutyCodeAliases: rest },
        text: 'ο κωδικός «' + raw + '» στον έλεγχο υπηρεσιών ρωτιέται ξανά',
      },
      false,
    );
  };
  const row = (u: string, now: string, onChange: (v: string) => void) => (
    <div key={u} className="field-row" style={{ alignItems: 'center' }}>
      <span className="plan__fn" style={{ minWidth: '120px' }}>
        {u}
      </span>
      <Select
        className="ui-select"
        aria-label={'Τι σημαίνει ο κωδικός ' + u}
        value=""
        onChange={(e: ValueEvent) => onChange(e.target.value)}
      >
        <option value="">{now ? aliasWords(state, now) : 'Παραλείπεται (διάλεξε…)'}</option>
        {options(state)}
      </Select>
    </div>
  );
  return (
    <div className="field">
      {codes.length > 0 && (
        <>
          <span className="field__label">Κωδικοί που δεν αναγνωρίστηκαν: τι σημαίνει ο καθένας;</span>
          {codes.map((u) => row(u, '', (v) => save(u, v)))}
        </>
      )}
      {saved.length > 0 && (
        <details className="dutyalias__saved">
          <summary>Κωδικοί που έχεις ήδη διαλέξει ({saved.length})</summary>
          {saved.map(([u, v]) => (
            <div key={u} className="field-row" style={{ alignItems: 'center' }}>
              {row(u, v, (x) => save(u, x))}
              <Button size="sm" variant="ghost" onClick={() => forget(u)}>
                Ρώτα ξανά
              </Button>
            </div>
          ))}
        </details>
      )}
      <span className="field__help">
        Η επιλογή κρατιέται για τις επόμενες αναγνώσεις. Αν ο ίδιος κωδικός γράφεται για δύο θέσεις της ίδιας υπηρεσίας
        (π.χ. «ΠΛ» για την πύλη), διάλεξε την υπηρεσία, όχι μία θέση. Οι κωδικοί των θέσεων αλλάζουν στις{' '}
        <GoLink view="templates" params={{ tab: 'duty', dsub: 'blocks' }}>
          {DUTY_SETTINGS}
        </GoLink>
        .
      </span>
    </div>
  );
}
