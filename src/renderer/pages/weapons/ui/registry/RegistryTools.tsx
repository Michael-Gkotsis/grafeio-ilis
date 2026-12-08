// The tool row of the registry tabs: search, filter chips, the menus «Κατηγορία», «Τύπος», «Άλλα φίλτρα», the count, and the bar
// of the bulk actions.
// Purpose: `RegistryTools` draws the row under the tabs and, when rows are ticked, the bar «N επιλεγμένα».
// Does NOT: hold state (model/useRegistry.tsx) or run a command (the dialogs do).
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts RegistryView, #382, Michael 24/11).
// Covering test: test/oplismos-redesign.test.ts.
import { catOf } from '../../../../../core/assets/assets';
import { normGreek } from '../../../../../core/lib/text';
import { Button, Icon } from '../../../../shared/ui';
import type { RegistryModel } from '../../model/useRegistry';
import { MenuBtn, type MenuItem } from '../../../../widgets/registry-kit';

/** «Τύπος»: the types of the rows shown, ticked in a window. */
function TypeMenu({ m }: { m: RegistryModel }) {
  const { types, setTypes, typeList, tset } = m;
  return (
    <MenuBtn
      variant="outline"
      size="sm"
      pressed={types.length > 0}
      label={'Τύπος: ' + (types.length ? types.join(', ') : 'Όλοι')}
    >
      <div className="stack op__types">
        <b>Τύποι όπλων</b>
        {typeList.length ? (
          typeList.map((t) => (
            <label key={t.n} className="check">
              <input
                type="checkbox"
                checked={tset.has(normGreek(t.n))}
                onChange={(e) =>
                  setTypes((l) => (e.target.checked ? [...l, t.n] : l.filter((x) => normGreek(x) !== normGreek(t.n))))
                }
              />
              <span>
                {t.n} <small className="muted">{t.c}</small>
              </span>
            </label>
          ))
        ) : (
          <span className="muted">Κανένας τύπος.</span>
        )}
        {types.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setTypes([])}>
            Καθάρισε τους τύπους
          </Button>
        )}
      </div>
    </MenuBtn>
  );
}

/** The chips and the menus. */
function Filters({ m }: { m: RegistryModel }) {
  const weapon = m.mode === 'weapon';
  const { chips, filter, setFilter, fcounts, cat, setCat, kinds, ccounts, cfg } = m;
  const head3 = chips.slice(0, 3);
  const rest = chips.slice(3);
  const restOn = rest.find(([k]) => k === filter);
  const catItems: MenuItem[] = [
    { label: 'Όλες', on: !cat, fn: () => setCat('') },
    ...kinds.map((c) => ({
      label: c.name + ' (' + (ccounts.get(c.id) || 0) + ')',
      on: cat === c.id,
      fn: () => setCat(c.id),
    })),
  ];
  const stateItems: MenuItem[] = (weapon ? rest : chips).map(([k, l, tip]) => ({
    label: (
      <>
        <span>{l}</span>
        <span className="muted">{fcounts[k] || 0}</span>
      </>
    ),
    on: filter === k,
    tip,
    fn: () => setFilter(filter === k && k !== 'all' ? 'all' : k),
  }));
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other filter rows
    <div className="op__chips" role="group" aria-label="Φίλτρα">
      {weapon ? (
        head3.map(([k, l, tip]) => (
          <button
            key={k}
            type="button"
            className="ui-chip ui-chip--sm"
            aria-pressed={filter === k}
            data-tip={tip}
            onClick={() => setFilter(k)}
          >
            {l}
            <span className="cnt">{fcounts[k] || 0}</span>
          </button>
        ))
      ) : (
        <>
          <button type="button" className="ui-chip ui-chip--sm" aria-pressed={!cat} onClick={() => setCat('')}>
            Όλα<span className="cnt">{[...ccounts.values()].reduce((x, y) => x + y, 0)}</span>
          </button>
          {kinds.map((c) => (
            <button
              key={c.id}
              type="button"
              className="ui-chip ui-chip--sm"
              aria-pressed={cat === c.id}
              onClick={() => setCat(cat === c.id ? '' : c.id)}
            >
              {c.name}
              <span className="cnt">{ccounts.get(c.id) || 0}</span>
            </button>
          ))}
        </>
      )}
      {weapon && (
        <MenuBtn
          variant="outline"
          size="sm"
          label={'Κατηγορία: ' + (cat ? catOf(cfg, cat)?.name || '' : 'Όλες')}
          items={catItems}
        />
      )}
      {weapon && <TypeMenu m={m} />}
      <MenuBtn
        variant="outline"
        size="sm"
        pressed={!!restOn || (!weapon && filter !== 'all')}
        label={
          weapon
            ? restOn
              ? 'Άλλα φίλτρα: ' + restOn[1]
              : 'Άλλα φίλτρα'
            : 'Κατάσταση' + (filter !== 'all' ? ': ' + (chips.find(([k]) => k === filter)?.[1] || '') : '')
        }
        items={stateItems}
      />
    </div>
  );
}

/** The bar of the ticked rows. */
function BulkBar({ m }: { m: RegistryModel }) {
  const { chk, checked, setDlg, xl, exportXl } = m;
  if (!chk.size) return null;
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other bars
    <div className="op__bulk" role="region" aria-label="Μαζικές ενέργειες">
      <b>
        {chk.size} {chk.size === 1 ? 'επιλεγμένο' : 'επιλεγμένα'}
      </b>
      <Button size="sm" variant="outline" onClick={() => setDlg({ t: 'maint', rows: checked })}>
        Έγινε συντήρηση…
      </Button>
      <Button size="sm" variant="outline" onClick={() => setDlg({ t: 'assign', rows: checked })}>
        Χρέωσε σε…
      </Button>
      <Button size="sm" variant="outline" onClick={() => setDlg({ t: 'repair', rows: checked })}>
        Προς επισκευή…
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={xl}
        onClick={() =>
          exportXl(
            true,
            checked.map((r) => r.key),
          )
        }
      >
        {Icon.print}Εκτύπωση επιλεγμένων
      </Button>
      <button
        type="button"
        className="op__bulk-x"
        aria-label="Ξεκαθάρισε την επιλογή"
        data-tip="Ξεκαθάρισε την επιλογή"
        onClick={m.clearChecks}
      >
        {Icon.x}
      </button>
    </div>
  );
}

/** The count at the right of the tool row. */
function Count({ m }: { m: RegistryModel }) {
  const weapon = m.mode === 'weapon';
  const n = m.rows.length;
  const all = n === m.base.length && !m.tset.size;
  const word = weapon ? (n === 1 ? ' όπλο' : ' όπλα') : n === 1 ? ' είδος' : ' είδη';
  return <span className="op__count">{all ? n + word : n + ' από ' + m.mine.length}</span>;
}

/** The row under the tabs, and the bar of the bulk actions. */
export function RegistryTools({ m }: { m: RegistryModel }) {
  const weapon = m.mode === 'weapon';
  return (
    <>
      <div className="op__tools">
        <input
          type="search"
          className="ui-input op__search"
          aria-label={weapon ? 'Αναζήτηση στο μητρώο όπλων' : 'Αναζήτηση στο υλικό'}
          placeholder={weapon ? 'Αριθμός, τύπος, κάτοχος ή θέση…' : 'Είδος, σειριακός, κάτοχος…'}
          value={m.q}
          onChange={(e) => m.setQ(e.target.value)}
        />
        <Filters m={m} />
        <Count m={m} />
      </div>
      <BulkBar m={m} />
    </>
  );
}
