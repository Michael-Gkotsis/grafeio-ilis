// The row «Γενικό πρότυπο υπηρεσιών της μονάδας» of the card «Έντυπα» (PC.5a, mockup C10).
// Purpose: `GeneralRow` shows the general services Excel (file › sheet, the map state of each set), its buttons «Χάρτης…»,
//   «Άλλο αρχείο…» and «⋯», and the choice «Από πού βγαίνει» of each set.
// Does NOT: hold state (model/useGeneral.ts), open the map itself (the card does) or change the other form rows.
// Owner layer: renderer/pages/settings. Why: one row for every set of services; the rows of ΗΚΑΙ, Εξοδούχοι and Έλεγχος stay.
// Covering test: test/pc5-general-screen.test.ts.
import { Button, MoreMenu, Select, type MoreSection } from '../../../../shared/ui';
import { base } from '../../../../widgets/sources-alert';
import { fromChoices, shownFrom, GEN_WORDS, mapLineOf } from '../../model/generalView';
import { useGeneral } from '../../model/useGeneral';
import type { SvcFrom } from '../../../../../core/forms/svcSource';

/** Props: the map screen and the «Δικό του αρχείο…» picker belong to the card. */
export interface GeneralRowProps {
  openMap: (form: 'froura' | 'frouraSpen', file: string) => void;
  pickOwn: (form: 'froura' | 'frouraSpen') => void;
}

/** The name of a file without its extension (the name of its maps). */
const stem = (file: string): string => base(file).replace(/\.xls[xm]?$/i, '');

/** The general row, or nothing in a unit with no set (never the case: ΣΒΕΝ or ΣΠΕΝ is always there). */
export function GeneralRow({ openMap, pickOwn }: GeneralRowProps) {
  const g = useGeneral(openMap, pickOwn);
  const { general, sets, state } = g;
  const menu: MoreSection[] = general?.file
    ? [{ key: 'more', rows: [{ key: 'off', label: 'Αφαίρεση γενικού προτύπου', danger: true, onClick: g.remove }] }]
    : [];
  return (
    <div id="frm-general" className="srcrow general">
      <div className="srcrow__main">
        <b>{GEN_WORDS.title}</b> <small>{GEN_WORDS.sub}</small>
        {general?.file ? (
          <small className="general__file" title={general.file}>
            {base(general.file)}
            {general.sheet ? ' › ' + general.sheet : ''}
            {' · χάρτης: '}
            {sets.map((x) => mapLineOf(state.settings, x.name, x.id, stem(general.file!))).join(' · ')}
          </small>
        ) : (
          <small>{GEN_WORDS.none}</small>
        )}
      </div>
      <div className="srcrow__act">
        {general?.file && (
          <Button size="sm" variant="default" onClick={() => openMap(sets[0]?.form ?? 'froura', general.file!)}>
            Χάρτης…
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={g.pick}>
          {general?.file ? 'Άλλο αρχείο…' : 'Διάλεξε αρχείο…'}
        </Button>
        {menu.length > 0 && <MoreMenu small sections={menu} name="Περισσότερα: γενικό πρότυπο" />}
      </div>
      {general?.file && (
        <table className="general__sets">
          <thead>
            <tr>
              <th className="general__th">Έντυπο</th>
              <th className="general__th">{GEN_WORDS.from}</th>
            </tr>
          </thead>
          <tbody>
            {sets.map((x) => (
              <tr key={x.id} className="general__tr">
                <td className="general__td">{x.name}</td>
                <td className="general__td">
                  <Select
                    value={shownFrom(x)}
                    aria-label={GEN_WORDS.from + ': ' + x.name}
                    onChange={(e) => g.choose(x.id, e.target.value as SvcFrom)}
                  >
                    {fromChoices(!!general?.file, x.ownFile, base).map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
