// The two lines above the register list and the bar of the ticked rows.
// Purpose: `KindLine` (the weapon types or the categories as a strip with counts, the explanation, «Εκτύπωση ▾»,
//   «Περισσότερα ▾»), `FindLine` (search, «Όλα | Χρεωμένα | Αχρέωτα», every other filter in one menu, the filter that is
//   on) and `RegistryDock` (the group actions of the ticked rows).
// Does NOT: hold state (model/useRegistry.tsx) or run a command (the dialogs do).
// Owner layer: renderer/pages/weapons. Why: new look, steps 3 and 4 (the strip takes the place of the list at the left).
// Covering test: test/oplismos-redesign.test.ts, test/pr233-register-view.test.ts.
import { catOf } from '../../../../../core/assets/assets';
import { normGreek } from '../../../../../core/lib/text';
import { HelpPop, MenuBtn, type MenuItem } from '../../../../widgets/registry-kit';
import { useStore } from '../../../../shared/model';
import { cx } from '../../../../shared/lib/cx';
import { sideShown } from '../../../../shared/lib/functions';
import { joinWords } from '../../../../shared/lib/joinWords';
import { ActiveFilter, Button, Segmented, useMedia } from '../../../../shared/ui';
import type { RegistryModel } from '../../model/useRegistry';
import { useWeaponFile } from '../../model/useWeaponFile';
import { ALL_TYPES, typeNote } from '../../model/typeRegister';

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

/** One choice of the strip. */
interface Kind {
  key: string;
  title: string;
  count: number;
  tip: string;
}

/** The numbers of the whole tab, in the tip of «Όλα». */
function summary(m: RegistryModel): string {
  const total = m.mine.length;
  if (m.mode === 'weapon')
    return total + (total === 1 ? ' όπλο · ' : ' όπλα · ') + m.held + ' χρεωμένα · ' + m.repair + ' προς επισκευή';
  const cats = new Set(m.mine.map((r) => r.a.cat)).size;
  return total + (total === 1 ? ' είδος' : ' είδη') + ' σε ' + cats + ' κατηγορίες · ' + m.free + ' αχρέωτα';
}

/** The types (weapons: biggest first, «Όλα» last) or the categories (material: «Όλα» first), and the chosen one. */
function kindsOf(m: RegistryModel): { kinds: Kind[]; chosen: string; choose: (k: string) => void } {
  if (m.mode === 'weapon') {
    const stats = m.tr.stats.map((s) => ({ key: s.key, title: s.title, count: s.total, tip: typeNote(s) }));
    const total = stats.reduce((n, s) => n + s.count, 0);
    return {
      kinds: [...stats, { key: ALL_TYPES, title: 'Όλα', count: total, tip: summary(m) }],
      chosen: m.tr.type || ALL_TYPES,
      choose: m.tr.setType,
    };
  }
  const cats = m.kinds.map((c) => ({ key: c.id, title: c.name, count: m.ccounts.get(c.id) || 0, tip: c.name }));
  const total = [...m.ccounts.values()].reduce((a, b) => a + b, 0);
  return {
    kinds: [{ key: '', title: 'Όλα', count: total, tip: summary(m) }, ...cats],
    chosen: m.cat,
    choose: m.setCat,
  };
}

/** The strip: what fits as buttons, the rest in «Άλλα ▾». The chosen one is always a button. */
function Strip({ m }: { m: RegistryModel }) {
  const narrow = useMedia('(max-width: 1100px)');
  const { kinds, chosen, choose } = kindsOf(m);
  const max = narrow ? 4 : 6;
  let shown = kinds;
  if (kinds.length > max) {
    // «Όλα» is a button in both orders
    const all = kinds.find((k) => k.title === 'Όλα' && (k.key === '' || k.key === ALL_TYPES))!;
    const first = kinds.filter((k) => k !== all).slice(0, max - 2);
    const on = kinds.find((k) => k.key === chosen);
    if (on && on !== all && !first.includes(on)) first[first.length - 1] = on;
    shown = m.mode === 'weapon' ? [...first, all] : [all, ...first];
  }
  const rest: MenuItem[] = kinds
    .filter((k) => !shown.includes(k))
    .map((k) => ({ label: k.title + ' (' + k.count + ')', fn: () => choose(k.key), on: k.key === chosen }));
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset adds border and legend styling
    <div className="reg__kinds" role="group" aria-label={m.mode === 'weapon' ? 'Τύποι όπλων' : 'Κατηγορίες'}>
      {shown.map((k) => (
        <button
          key={k.key}
          type="button"
          className="reg__kind"
          aria-pressed={k.key === chosen}
          data-tip={k.tip}
          onClick={() => choose(k.key)}
        >
          <span>{k.title}</span>
          <b>{k.count}</b>
        </button>
      ))}
      {rest.length > 0 && <MenuBtn label="Άλλα" variant="ghost" items={rest} />}
    </div>
  );
}

/** «Εκτύπωση ▾»: the preview, only the ticked rows, and the Excel file. */
function printItems(m: RegistryModel): MenuItem[] {
  const { xl, exportXl, checked, chk } = m;
  return [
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
}

/** The strip and the tools of the tab. */
export function KindLine({ m }: { m: RegistryModel }) {
  const weapon = m.mode === 'weapon';
  const file = useWeaponFile();
  const more: MenuItem[] = [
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
    <div className="wtools reg__line">
      {file.dialog}
      <Strip m={m} />
      <span className="reg__tools">
        <HelpBtn weapon={weapon} />
        <MenuBtn label="Εκτύπωση" items={printItems(m)} />
        <MenuBtn label="Περισσότερα" items={more} />
      </span>
    </div>
  );
}

/** One choice of the filter menu, with ✓ when it is on. */
function Pick({ on, label, count, onClick }: { on: boolean; label: string; count?: number; onClick: () => void }) {
  return (
    <button type="button" className={cx('wmenu__item', on && 'is-on')} aria-pressed={on} onClick={onClick}>
      <span>{label}</span>
      {count !== undefined && <span className="reg__muted">{count}</span>}
    </button>
  );
}

const SEGMENTS = ['all', 'held', 'free'];

/** Every filter that is not in the segments: the state, and for weapons the category and the types. */
function FilterPanel({ m }: { m: RegistryModel }) {
  const weapon = m.mode === 'weapon';
  const rest = m.chips.filter(([k]) => !SEGMENTS.includes(k));
  return (
    <div className="reg__filters">
      <b>Κατάσταση</b>
      {rest.map(([k, l]) => (
        <Pick
          key={k}
          on={m.filter === k}
          label={l}
          count={m.fcounts[k] || 0}
          onClick={() => m.setFilter(m.filter === k ? 'all' : k)}
        />
      ))}
      {weapon && (
        <>
          <b>Κατηγορία</b>
          <Pick on={!m.cat} label="Όλες" onClick={() => m.setCat('')} />
          {m.kinds.map((c) => (
            <Pick
              key={c.id}
              on={m.cat === c.id}
              label={c.name}
              count={m.ccounts.get(c.id) || 0}
              onClick={() => m.setCat(c.id)}
            />
          ))}
          <b>Τύποι όπλων</b>
          {m.typeList.map((t) => (
            <label key={t.n} className="check">
              <input
                type="checkbox"
                checked={m.tset.has(normGreek(t.n))}
                onChange={(e) =>
                  m.setTypes((l) => (e.target.checked ? [...l, t.n] : l.filter((x) => normGreek(x) !== normGreek(t.n))))
                }
              />
              <span>
                {t.n} <small className="muted">{t.c}</small>
              </span>
            </label>
          ))}
          {m.types.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => m.setTypes([])}>
              Καθάρισε τους τύπους
            </Button>
          )}
        </>
      )}
    </div>
  );
}

/** Search, the segments, the other filters and the filter that is on. */
export function FindLine({ m }: { m: RegistryModel }) {
  const weapon = m.mode === 'weapon';
  const restOn = SEGMENTS.includes(m.filter) ? '' : m.chips.find(([k]) => k === m.filter)?.[1] || '';
  const parts = [
    restOn,
    weapon && m.cat ? 'Κατηγορία ' + (catOf(m.cfg, m.cat)?.name || '') : '',
    m.types.length ? 'Τύπος ' + m.types.join(', ') : '',
  ];
  return (
    <div className="wtools reg__line">
      <div className="wtools__find">
        <input
          type="search"
          className="ui-input wtools__search"
          aria-label={weapon ? 'Αναζήτηση στο μητρώο όπλων' : 'Αναζήτηση στο υλικό'}
          placeholder={weapon ? 'Αριθμός, θέση, όνομα' : 'Είδος, αριθμός, θέση, όνομα'}
          value={m.q}
          onChange={(e) => m.setQ(e.target.value)}
        />
      </div>
      <Segmented
        value={m.filter}
        onChange={(v: string) => m.setFilter(v as never)}
        items={[
          { value: 'all', label: 'Όλα ' + m.seg.all, tip: m.chips[0]?.[2] },
          { value: 'held', label: 'Χρεωμένα ' + m.seg.held, tip: m.chips[1]?.[2] },
          { value: 'free', label: 'Αχρέωτα ' + m.seg.free, tip: m.chips[2]?.[2] },
        ]}
      />
      <MenuBtn label={weapon ? 'Άλλα φίλτρα' : 'Κατάσταση'} pressed={parts.some(Boolean)}>
        <FilterPanel m={m} />
      </MenuBtn>
      <ActiveFilter
        parts={parts}
        onClear={() => {
          m.setFilter('all');
          m.setTypes([]);
          if (weapon) m.setCat('');
        }}
      />
    </div>
  );
}

/** The bar of the ticked rows; nothing when none is ticked. */
export function RegistryDock({ m }: { m: RegistryModel }) {
  const { chk, checked, setDlg, xl, exportXl } = m;
  if (!chk.size) return null;
  return (
    <div className="wdock wdock--ticked" role="toolbar" aria-label="Μαζικές ενέργειες">
      <b className="wdock__word">
        {chk.size} {chk.size === 1 ? 'επιλεγμένο' : 'επιλεγμένα'}
      </b>
      <span className="wdock__reasons">
        <button type="button" className="wdock__reason" onClick={() => setDlg({ t: 'assign', rows: checked })}>
          Χρέωσε σε…
        </button>
        <button type="button" className="wdock__reason" onClick={() => setDlg({ t: 'repair', rows: checked })}>
          Προς επισκευή…
        </button>
        <button type="button" className="wdock__reason" onClick={() => setDlg({ t: 'maint', rows: checked })}>
          Έγινε συντήρηση…
        </button>
        <button
          type="button"
          className="wdock__reason"
          disabled={xl}
          onClick={() =>
            exportXl(
              true,
              checked.map((r) => r.key),
            )
          }
        >
          Εκτύπωση επιλεγμένων
        </button>
      </span>
      <span className="wdock__end">
        <button type="button" className="wdock__link" onClick={m.clearChecks}>
          Καθάρισε
        </button>
      </span>
    </div>
  );
}
