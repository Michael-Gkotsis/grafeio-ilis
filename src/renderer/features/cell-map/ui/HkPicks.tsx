// The small answer forms of the ΗΚΑΙ screen «Χάρτης…»: whom a heading counts, what it counts, and a text with the day.
//
// Purpose: `WhoPick` (the ΗΚΑΙ rows a heading or a cell counts, with quick buttons), `ColPickBox` (what it counts: a
//   state or a sum of states, placed, attached, a total), `DayText` (a text with the day in it) and `BackBtn` (back to
//   the summary).
// Does NOT: hold state (model/useHkPanel.ts does) or change the draft.
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#594, `WhoPick`, `ColPickBox`); the head panel and the cell panel share them.
// Covering test: test/cell-map-hk-screen.test.ts (render and the dialog flow in jsdom).
import type { Settings } from '../../../../core/model/settings';
import type { ISODate } from '../../../../core/lib/dates';
import { dmy } from '../../../../core/lib/dates';
import { upper } from '../../../../core/lib/text';
import { HK, hkRowLabel } from '../../../../core/model/unit';
import { absKeysOf, hkColLabel, hkRowList, hkRowsOf, kolKeysOf } from '../../../../core/people/hkRows';
import type { RowRule } from '../../../../core/excel-in/hkRules';
import { SEEN_WORDS } from '../../../../core/excel-in/cellMapSeen';
import { MAP_WORDS, mapText } from '../../../../core/excel-in/cellMap';
import { COL_PICKS, rowText, type ColPick } from '../../../../core/excel-in/cellMapHkDraft';
import { useStore } from '../../../shared/model';
import { SVC_PICK, svcColumns } from '../../../../core/excel-in/cellMapHkSvc';
import { Button, GoLink, Select, type ValueEvent } from '../../../shared/ui';
import type { ColPickState } from '../model/useHkPanel';

const WORD_LABEL: Record<string, string> = {
  '{date}': 'Ημερομηνία 16/11/2026',
  '{dateLong}': 'Ημερομηνία 16 ΝΟΕΜΒΡΙΟΥ 2026',
  '{weekday}': 'Ημέρα (ΔΕΥΤΕΡΑ)',
  '{out}': 'Ώρα εξόδου 17:00',
  '{back}': 'Ώρα επιστροφής 22:00',
  '{backDn}': 'Επιστροφή ΔΝ 06:00',
  ...Object.fromEntries(SEEN_WORDS.map((w) => [w.word, w.label])),
};

/** «‹ Πίσω στη σύνοψη»: clears the selection. */
export const BackBtn = ({ onBack }: { onBack: () => void }) => (
  <div>
    <Button size="sm" variant="ghost" onClick={onBack}>
      ‹ Πίσω στη σύνοψη
    </Button>
  </div>
);

/** One tick box of a group. */
function Tick({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="cmap__tick">
      <input type="checkbox" className="ui-check" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

const toggled = (keys: string[], key: string, on: boolean) => (on ? [...keys, key] : keys.filter((k) => k !== key));

/** Props of `WhoPick`; `row` null = no row yet. */
export interface WhoPickProps {
  settings: Settings;
  row: RowRule | null;
  onRow: (row: RowRule | null) => void;
}

/** The ΗΚΑΙ rows a heading or a cell counts. A limit the app read in the words (origin, rank) is shown and can go. */
export function WhoPick({ settings, row, onRow }: WhoPickProps) {
  const all = hkRowList(settings.lists);
  const groups = hkRowsOf(settings.lists);
  const keys = row?.keys || [];
  const set = (next: string[]) => onRow(next.length ? { keys: all.filter((k) => next.includes(k)) } : null);
  const limited = row && (row.origins || row.ranks || row.who);
  const limit = limited ? rowText(row, settings).replace(/^.*\(/, '').replace(/\)$/, '') : '';
  return (
    <div className="cmap__form">
      <div className="cmap__acts">
        <Button size="sm" variant="outline" onClick={() => set(all)}>
          Όλοι
        </Button>
        <Button size="sm" variant="outline" onClick={() => set(groups.off)}>
          Αξιωματικοί
        </Button>
        <Button size="sm" variant="outline" onClick={() => set(groups.nco)}>
          Οπλίτες
        </Button>
        <Button size="sm" variant="ghost" onClick={() => set([])}>
          Κανένας
        </Button>
      </div>
      <fieldset className="cmap__checks" aria-label={'Γραμμές της ' + HK() + ' που μετρά'}>
        {all.map((k) => (
          <Tick
            key={k}
            label={hkRowLabel(k, settings)}
            on={keys.includes(k)}
            onChange={(on) => set(toggled(keys, k, on))}
          />
        ))}
      </fieldset>
      {limit && (
        <p className="tm__help">
          Η εφαρμογή διάβασε περιορισμό: <b>{limit}</b>.{' '}
          <Button size="sm" variant="ghost" onClick={() => onRow({ keys })}>
            Χωρίς περιορισμό
          </Button>
        </p>
      )}
    </div>
  );
}

/** One group of states with a tick box each (the «Βλάβες» column is never a state of people). */
function StateGroup({
  title,
  keys,
  c,
  settings,
}: {
  title: string;
  keys: string[];
  c: ColPickState;
  settings: Settings;
}) {
  return (
    <div>
      <b className="cmap__grp">{title}</b>
      <fieldset className="cmap__checks" aria-label={title}>
        {keys
          .filter((k) => k !== 'bl')
          .map((k) => (
            <Tick
              key={k}
              label={hkColLabel(k, settings.lists)}
              on={c.keys.includes(k)}
              onChange={(on) => c.setKeys(toggled(c.keys, k, on))}
            />
          ))}
      </fieldset>
    </div>
  );
}

/** «Οι άνδρες της υπηρεσίας …»: the services that have a column of their own, and the way to make one (P-181). */
function SvcPick({ settings, c }: { settings: Settings; c: ColPickState }) {
  const list = svcColumns(settings);
  return (
    <div className="cmap__form">
      {list.length > 0 ? (
        <div className="field">
          <label className="field__label" htmlFor="hm-svc">
            Υπηρεσία
          </label>
          <Select
            id="hm-svc"
            className="ui-input"
            value={c.svcId}
            onChange={(e: ValueEvent) => c.setSvcId(e.target.value)}
          >
            <option value="">Διάλεξε υπηρεσία</option>
            {list.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name + ' (στήλη «' + x.col + '»)'}
              </option>
            ))}
          </Select>
        </div>
      ) : (
        <p className="tm__help">Καμία υπηρεσία δεν έχει δική σου στήλη ΗΚΑΙ ακόμα.</p>
      )}
      <p className="tm__help">
        Οι άνδρες μιας υπηρεσίας μετρούν σε στήλη δική τους: φτιάξε την στις{' '}
        <GoLink view="templates" params={{ tab: 'unit' }}>
          Ρυθμίσεις › Μονάδα και έντυπα › Δικές μου στήλες
        </GoLink>{' '}
        και διάλεξέ την στη «Στήλη ΗΚΑΙ» της υπηρεσίας.
      </p>
    </div>
  );
}

/** What a heading or a cell counts: the choice, and for «states» the states (two or more = their sum). */
export function ColPickBox({ settings, c }: { settings: Settings; c: ColPickState }) {
  return (
    <div className="cmap__form">
      <div className="field">
        <label className="field__label" htmlFor="hm-pick">
          Τι μετρά
        </label>
        <Select
          id="hm-pick"
          className="ui-input"
          value={c.pick}
          onChange={(e: ValueEvent) => c.setPick(e.target.value as ColPick)}
        >
          {[...COL_PICKS, SVC_PICK].map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </Select>
      </div>
      {c.pick === 'svc' && <SvcPick settings={settings} c={c} />}
      {c.pick === 'states' && (
        <>
          <StateGroup title="Κωλυόμενοι" keys={kolKeysOf(settings.lists)} c={c} settings={settings} />
          <StateGroup title="Απόντες" keys={absKeysOf(settings.lists)} c={c} settings={settings} />
          <p className="tm__help">
            Δύο ή περισσότερες μαζί = το άθροισμά τους (π.χ. «ΑΔΕΙΑ» = κανονικές + ειδικές). Για τους άνδρες μιας
            υπηρεσίας διάλεξε πάνω «{SVC_PICK.label}».
          </p>
        </>
      )}
    </div>
  );
}

/** Props of `DayText`. */
export interface DayTextProps {
  /** The id of the input. */
  id: string;
  label: string;
  text: string;
  setText: (text: string) => void;
  /** The day of the example (ISO). */
  date: ISODate;
  onPut: () => void;
  /** «Άδειο κελί»: the cells go out empty (a fixed text of the form that is not right). Without it the button is not shown. */
  onEmpty?: () => void;
}

/** A text with the day in it: the text, the three words of the day, what it writes for `date`, and «Βάλε». */
export function DayText({ id, label, text, setText, date, onPut, onEmpty }: DayTextProps) {
  const { state } = useStore();
  return (
    <div className="cmap__form">
      <div className="field">
        <label className="field__label" htmlFor={id}>
          {label}
        </label>
        <input id={id} className="ui-input" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <div className="cmap__acts">
        {MAP_WORDS.map((word) => (
          <Button
            key={word}
            size="sm"
            variant="outline"
            onClick={() => setText((text.replace(/\s+$/, '') + ' ' + word).trim())}
          >
            + {WORD_LABEL[word]}
          </Button>
        ))}
      </div>
      <p className="tm__help">
        Για τις {dmy(date)} θα γράψει: <b>{upper(mapText(text, date, state)) || '(κενό)'}</b>
      </p>
      <div className="cmap__put">
        <Button disabled={!text.trim()} why="Γράψε το κείμενο" onClick={onPut}>
          Βάλε
        </Button>
        {onEmpty && (
          <Button
            variant="outline"
            data-tip="Η εφαρμογή σβήνει ό,τι γράφει το αρχείο σε αυτό το κελί (π.χ. σταθερό όνομα ή ώρες που δεν ισχύουν)"
            onClick={onEmpty}
          >
            Άδειο κελί
          </Button>
        )}
      </div>
    </div>
  );
}
