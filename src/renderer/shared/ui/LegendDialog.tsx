// The code legend (Shift+F1).
// Purpose: `LegendDialog` explains every status code and what it does in the app, and lists the keyboard shortcuts.
//   It is built from the same table the rules use (`TYPES`), so it cannot drift from them.
// Does NOT: change anything; «Οδηγός χρήσης» opens the guide.
// Owner layer: renderer/shared/ui (navigates through shared/model).
// Covering test: test/screens-dialogs-shell.test.ts (the legend dialog snapshot), test/closed-inside.test.ts.
// @decision research 10: the legend comes from the rules' own table.
import { TYPES, TYPE_KEYS, effects, type TypeDef } from '../../../shared/domain';
import { HK } from '../../../shared/unit';
import { dutyShows, type DutyShows } from '../lib/dutyShows';
import { fnShown, statusFn } from '../lib/functions';
import { joinWords } from '../lib/joinWords';
import { shortcuts } from '../lib/legendKeys';
import { useNav } from '../model/nav';
import { useStore } from '../model/store';
import { Badge, Kbd } from './Badge';
import { Button } from './Button';
import { Dialog } from './Dialog';

const CAT: Record<string, string> = {
  med: 'Ιατρικό',
  other: 'Άλλο',
  pun: 'Ποινή',
  abs: 'Απουσία',
  out: 'Έξοδος',
  kol: 'Κωλυόμενος',
};

/** What a code does, without the parts of a closed function. */
function effectsSaid(t: TypeDef, shows: DutyShows): string {
  const own: TypeDef = {
    ...t,
    ...(shows.guard ? {} : { noDuty: false, noArmed: false, light: false }),
    ...(shows.outs ? {} : { noOut: false }),
  };
  const parts = effects(own)
    .split(' · ')
    .flatMap((x) => {
      if (shows.hkai) return [x];
      if (x.startsWith('Έξοδος και ')) return [];
      return [x.replace(/ \(.*(ΗΚΑΙ|ΗΚΑΛ|ΗΚΑΠ)\)$/, '')];
    })
    .filter(Boolean);
  const free = joinWords([shows.guard && 'υπηρεσίες', shows.outs && 'έξοδο'], 'και');
  return parts.join(' · ') || (free ? 'Μπαίνει κανονικά σε ' + free : '');
}

/** Props of `LegendDialog`. */
export interface LegendDialogProps {
  onClose: () => void;
}

/** The legend dialog. */
export function LegendDialog({ onClose }: LegendDialogProps) {
  const nav = useNav();
  const { state } = useStore();
  const st = state.settings;
  const shows = dutyShows(st);
  const changed = joinWords(
    [shows.guard && 'στις υπηρεσίες', shows.outs && 'στις εξόδους', shows.hkai && 'στην ' + HK()],
    'και',
  );
  return (
    <Dialog
      size="lg"
      title="Υπόμνημα κωδικών"
      description={'Τι σημαίνει κάθε κωδικός' + (changed ? ' και τι αλλάζει ' + changed : '') + '.'}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={() => nav.go('guide')}>
            Οδηγός χρήσης
          </Button>
          <Button onClick={onClose}>Κλείσιμο</Button>
        </>
      }
    >
      <table className="legend">
        <thead>
          <tr>
            <th className="legend__c">Κωδικός</th>
            <th>Σημαίνει</th>
            <th>Τι κάνει</th>
          </tr>
        </thead>
        <tbody>
          {TYPE_KEYS.filter((k) => fnShown(st, statusFn({ type: k }))).map((k) => {
            const t = TYPES[k];
            return (
              <tr key={k}>
                <td className="legend__c">
                  <Badge tone={t.tone}>{t.label}</Badge>
                </td>
                <td>
                  {t.long}
                  <small className="muted">
                    {' · '}
                    {CAT[t.cat] || t.cat}
                    {t.code ? ' · στο ημερολόγιο: ' + t.code : ''}
                  </small>
                </td>
                <td>
                  {effectsSaid(t, shows)}
                  {k === 'PUN' && shows.hkai ? '. Γράφεται στην ' + HK() + ' και ισχύει αμέσως.' : ''}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {shows.guard && (
        <p className="note" style={{ margin: '10px 0 0' }}>
          Στις υπηρεσίες: <b>Ένοπλη</b> θέση = δεν μπαίνουν ΕΑ, ΕΥ, ΕΟ, ΝΟΣ, ΣΤΕΠ. <b>★</b> = υπηρεσία σε ΣΚ ή αργία.{' '}
          <b>⚠</b> = πέρασε παρά τον κανόνα. Στον έλεγχο υπηρεσιών: Θ θαλαμοφύλακας · Μ μαγειρεία · ΛΥ Λ/Υ-Δ/Υ.
        </p>
      )}
      <h3 style={{ fontSize: '15px', margin: '14px 0 6px' }}>Συντομεύσεις</h3>
      <table className="legend">
        <tbody>
          {shortcuts(st).map(([k, t]) => (
            <tr key={k}>
              <td className="nw">
                <Kbd>{k}</Kbd>
              </td>
              <td>{t}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Dialog>
  );
}
