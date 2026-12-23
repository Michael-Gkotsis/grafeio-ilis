// «Ρυθμίσεις › Υπηρεσίες › Καταστάσεις» card: which duties each medical and penalty goes into, out and ΗΚΑΙ column.
// Purpose: `StatCard` (Michael, 13/10 and 18/10): one column per duty, one for the out and one for the ΗΚΑΙ.
// Does NOT: hold state (model/useStat.ts) or the rules (model/statView.ts).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/stat.ts (Phase 6); the markup, keys and text
//   nodes are exactly what the htm version rendered. The row and the cells are plain functions, not components.
// Covering test: test/screens-settings-guide.test.ts, test/settings-stat-view.test.ts.
import { useState, type ChangeEvent, type MouseEvent } from 'react';
import { TYPES } from '../../../../../shared/domain';
import { statCellOf, statOutOf, statRowKey } from '../../../../../shared/stat';
import { HK } from '../../../../../shared/unit';
import { listsRoute } from '../../../../features/list-edit';
import { dutyShows } from '../../../../shared/lib/dutyShows';
import { joinWords } from '../../../../shared/lib/joinWords';
import { useStore } from '../../../../shared/model';
import { Badge, Button, Caps, Card, Select, Switch, type ValueEvent } from '../../../../shared/ui';
import { HK_EY, OPTS, baseName, medKey, rowName, type StatRow } from '../../model/setup/statView';
import { useStat } from '../../model/setup/useStat';
import { bulkTargets, statCells } from '../../model/setup/whoWords';
import { colHead } from './colHead';
import { WHO_CHOICES, WhoViewSwitch, WhoWords, type WhoActions, type WhoGroup, type WhoRowView } from './WhoWords';

type StatModel = ReturnType<typeof useStat>;

type Shows = ReturnType<typeof dutyShows>;

/** The note on top of the table. */
const noteText = ({ med, pun }: Shows) =>
  'Μία στήλη για κάθε υπηρεσία, και για όσες προσθέτεις. ' +
  (med
    ? 'Αρχικά όπως πριν: ΕΥ σε καμία υπηρεσία, ΕΑ και ΕΟ όχι σε ένοπλη, όχι μαγειρεία και σκοπιά μόνο αν δεν ' +
      'υπάρχει άλλος, ΕΑΡΒ παντού' +
      (pun ? ', οι ποινές παντού' : '') +
      '. Κάθε ιατρικό που προσθέτεις στις Λίστες μπαίνει εδώ χωρίς περιορισμούς, ώσπου να ορίσεις τι κάνει. '
    : '') +
  '«Αν δεν υπάρχει άλλος»: η αυτόματη συμπλήρωση τον βάζει τελευταίο, με προειδοποίηση. «Όχι»: μπαίνει με το χέρι ' +
  'μόνο με αιτία. Ισχύει μαζί με τη Σ.Ι. και τη «Δυνατότητα υπηρεσιών» του ατόμου: μετρά το αυστηρότερο.';

/** The note under the table. */
const footText = ({ med, pun, leave, outs }: Shows) => {
  const added = joinWords([med && 'ιατρικά', pun && 'είδη ποινής'], 'και');
  const away = joinWords(
    [leave && 'Άδειες', outs && (leave ? 'έξοδοι' : 'Έξοδοι'), leave || outs ? 'νοσοκομείο' : 'Νοσοκομείο'],
    'και',
  );
  return (
    'Νέα ' +
    added +
    ' προσθέτεις από τις Λίστες· το όνομα, ο κωδικός στο ημερολόγιο και το «μόνο προειδοποίηση» είναι εκεί. ' +
    away +
    ' είναι απόντες: καμία υπηρεσία. Το ΣΤΕΠ (εισαγωγή μέσα στο στρατόπεδο) μετρά παρών, αλλά σε καμία υπηρεσία' +
    (outs ? ' και χωρίς έξοδο' : '') +
    '.'
  );
};

/** The ΗΚΑΙ cell: fixed text for base rows and penalties, a list for an own medical. */
function hkCell(m: StatModel, r: StatRow) {
  if (r.type === 'PUN')
    return (
      <td className="muted" data-tip="Οι ποινές μετρούν στη στήλη «Τιμ.» (κωλυόμενοι)">
        Τιμ.
      </td>
    );
  if (!r.med)
    return (
      <td
        className="muted"
        data-tip={r.type === 'EY' ? 'Κωλυόμενοι: ελεύθεροι υπηρεσίας' : 'Παρών: δεν μετρά σε στήλη'}
      >
        {r.type === 'EY' ? 'ΕΥ' : '—'}
      </td>
    );
  return <td>{hkSelect(m, r)}</td>;
}

/** The ΗΚΑΙ choice of an own medical: under ΕΥ or present. Locked when somebody already has it. */
function hkSelect(m: StatModel, r: StatRow) {
  const used = m.usedMed.has(medKey(r.own));
  return (
    <Select
      className="ui-input statsel"
      aria-label={r.own + ': ' + HK()}
      value={r.type === 'EY' ? HK_EY : ''}
      disabled={used}
      data-tip={
        used
          ? 'Το έχουν ήδη κάποιοι, οπότε η ' +
            HK() +
            ' μένει όπως είναι. Για άλλη στήλη φτιάξε νέο ιατρικό στις Λίστες.'
          : 'Πού μετρά στην ' + HK()
      }
      onChange={(e: ValueEvent) => m.setHk(r, e.target.value)}
    >
      <option value={HK_EY}>ΕΥ</option>
      <option value="">— (παρών)</option>
    </Select>
  );
}

/** The first cell: the name with its tags. */
function nameCell(r: StatRow) {
  const { type, own } = r;
  const isPun = type === 'PUN';
  return (
    <td>
      {own ? (
        <>
          <b>{rowName(type, own)}</b>
          {r.med?.warn && (
            <>
              {' '}
              <Badge tone="warn" data-tip="Μόνο προειδοποίηση (Λίστες): προειδοποίηση σε κάθε υπηρεσία">
                ⚠
              </Badge>
            </>
          )}
          {r.med && r.type !== 'EARV' && (
            <>
              {' '}
              <span
                className="muted"
                style={{ fontSize: '12px' }}
                data-tip={'Ό,τι δεν άλλαξες ακολουθεί τη γραμμή ' + TYPES[type].label}
              >
                αρχικά όπως {TYPES[type].label}
              </span>
            </>
          )}
        </>
      ) : (
        <b data-tip={isPun ? 'Κάθε ποινή, εκτός αν ορίσεις κάτι άλλο για το είδος της' : TYPES[type].long}>
          {rowName(type, own)}
        </b>
      )}
    </td>
  );
}

/** One table row of a status. */
function statRow(m: StatModel, r: StatRow, shows: Shows) {
  const { lists, cells, out, cols } = m;
  const { type, own } = r;
  const k = statRowKey(type, own);
  const n = m.count.get(k) || 0;
  const custom = !!cells[k] || out[k] != null;
  const o = statOutOf(lists, type, own || undefined);
  const isPun = type === 'PUN';
  return (
    <tr key={k} className={own && isPun ? 'is-sub' : ''}>
      {nameCell(r)}
      <td className="num">{n || ''}</td>
      {cols.map((b) => {
        const c = statCellOf(lists, type, own || undefined, b);
        return (
          <td key={b.id} className={c.from === (own ? 'own' : 'row') ? 'is-set' : ''}>
            <Select
              className={'ui-input statsel is-' + c.v}
              aria-label={rowName(type, own) + ': ' + b.name}
              value={c.v}
              onChange={(e: ValueEvent) => m.setCell(type, own, b, e.target.value as (typeof OPTS)[number][0])}
            >
              {OPTS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </td>
        );
      })}
      {shows.outs && (
        <td className={o.from === (own ? 'own' : 'row') ? 'is-set' : ''}>
          {isPun ? (
            <input
              type="checkbox"
              className="ui-check"
              aria-label={rowName(type, own) + ': έξοδος'}
              checked={false}
              disabled
              data-tip="Η ποινή κόβει πάντα την έξοδο"
            />
          ) : (
            <input
              type="checkbox"
              className="ui-check"
              aria-label={rowName(type, own) + ': έξοδος'}
              checked={o.ok}
              onChange={(e: ChangeEvent<HTMLInputElement>) => m.setOut(type, own, e.target.checked)}
            />
          )}
        </td>
      )}
      {shows.hkai && hkCell(m, r)}
      <td style={{ textAlign: 'right' }}>
        {custom && (
          <Button
            size="sm"
            variant="ghost"
            data-tip={own ? 'Ό,τι και για ' + baseName(type) : 'Όπως στην αρχή'}
            onClick={() => m.resetRow(type, own)}
          >
            Επαναφορά
          </Button>
        )}
      </td>
    </tr>
  );
}

/** The sentences of the rows («Με λόγια»): the same rows and the same changes as the grid. */
function statWords(m: StatModel, sections: StatModel['sections'], shows: Shows) {
  const { lists, cells, out, cols } = m;
  const byKey = new Map<string, StatRow>();
  const toView = (r: StatRow): WhoRowView => {
    const k = statRowKey(r.type, r.own);
    byKey.set(k, r);
    const o = statOutOf(lists, r.type, r.own || undefined);
    return {
      key: k,
      title: rowName(r.type, r.own),
      people: m.count.get(k) || 0,
      cells: statCells(lists, r.type, r.own, cols),
      custom: !!cells[k] || out[k] != null,
      resetTip: r.own ? 'Ό,τι και για ' + baseName(r.type) : 'Όπως στην αρχή',
      note: !shows.outs
        ? undefined
        : r.type === 'PUN'
          ? 'Η ποινή κόβει πάντα την έξοδο.'
          : o.ok
            ? 'Βγαίνει έξοδο.'
            : 'Δεν βγαίνει έξοδο.',
      extra:
        r.type === 'PUN' || !(shows.outs || (shows.hkai && r.med)) ? undefined : (
          <>
            {shows.outs && (
              <Switch
                label={rowName(r.type, r.own) + ': έξοδος'}
                checked={o.ok}
                onChange={(ok: boolean) => m.setOut(r.type, r.own, ok)}
              >
                {o.ok ? 'Βγαίνει έξοδο' : 'Δεν βγαίνει έξοδο'}
              </Switch>
            )}
            {shows.hkai && r.med && (
              <span className="who-list__hk">
                {'Στην ' + HK() + ': '}
                {hkSelect(m, r)}
              </span>
            )}
          </>
        ),
    };
  };
  const groups: WhoGroup[] = sections.map((sec) => ({
    title: sec.title,
    rows: sec.rows.map(toView),
    empty: sec.empty
      ? 'Κανένα ακόμα. Πρόσθεσε από τις Λίστες › Ιατρικά· εμφανίζεται εδώ για να ορίσεις τι κάνει.'
      : undefined,
  }));
  const rowOf = (row: WhoRowView) => byKey.get(row.key) as StatRow;
  const actions: WhoActions = {
    choices: WHO_CHOICES,
    set: (row, id, v) => m.setMany(rowOf(row).type, rowOf(row).own, new Map([[id, v]])),
    bulk: (row, mode) => m.setMany(rowOf(row).type, rowOf(row).own, bulkTargets(row.cells, mode)),
    reset: (row) => m.resetRow(rowOf(row).type, rowOf(row).own),
  };
  return <WhoWords groups={groups} actions={actions} />;
}

/** The «Καταστάσεις: σε ποιες υπηρεσίες μπαίνουν» card. */
export function StatCard() {
  const m = useStat();
  const { state } = useStore();
  const shows = dutyShows(state.settings);
  const [view, setView] = useState<'words' | 'grid'>('words');
  // the rows of a closed function are not listed; with both closed the card has nothing to set
  const sections = m.sections.filter((sec) => (sec.title === 'Ποινές' ? shows.pun : shows.med));
  if (!sections.length) return null;
  const span = m.cols.length + 3 + (shows.outs ? 1 : 0) + (shows.hkai ? 1 : 0);
  return (
    <Card title="Καταστάσεις: σε ποιες υπηρεσίες μπαίνουν">
      <p className="note" style={{ marginTop: 0 }}>
        {noteText(shows)}
      </p>
      <WhoViewSwitch view={view} onChange={setView} />
      {view === 'words' ? (
        statWords(m, sections, shows)
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="sigrid">
            <thead>
              <tr>
                <th>Κατάσταση</th>
                <th>Σήμερα</th>
                {m.cols.map(colHead)}
                {shows.outs && <th>Έξοδος</th>}
                {shows.hkai && <th>{HK()}</th>}
                <th />
              </tr>
            </thead>
            {sections.map((sec) => (
              <tbody key={sec.title}>
                <tr className="sigrid__sec">
                  <th colSpan={span}>
                    <Caps text={sec.title} />
                  </th>
                </tr>
                {sec.empty && !sec.rows.length && (
                  <tr>
                    <td colSpan={span} className="muted" style={{ textAlign: 'left' }}>
                      {'Κανένα ακόμα. Πρόσθεσε από τις '}
                      {/* biome-ignore lint/a11y/useValidAnchor: frozen DOM, a link with href="#" as before */}
                      <a
                        href="#"
                        onClick={(e: MouseEvent) => {
                          e.preventDefault();
                          m.nav.go('records', listsRoute('med').params);
                        }}
                      >
                        Λίστες › Ιατρικά
                      </a>
                      · εμφανίζεται εδώ για να ορίσεις τι κάνει.
                    </td>
                  </tr>
                )}
                {sec.rows.map((r) => statRow(m, r, shows))}
              </tbody>
            ))}
          </table>
        </div>
      )}
      <p className="note">{footText(shows)}</p>
    </Card>
  );
}
