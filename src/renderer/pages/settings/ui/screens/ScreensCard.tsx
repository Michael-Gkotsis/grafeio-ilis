// «Ρυθμίσεις › Οθόνες και καρτέλες»: a switch per screen and a box per tab; hidden ones leave the menu, the tabs,
// «Σήμερα» and Ctrl+K.
//
// Purpose: `ScreensCard`, two columns of screens (the always-shown ones locked), «Άνοιξε όλες» and the line
//   «Κρυφά τώρα».
// Does NOT: decide what may hide or read main's old list (shared/lib/shown.ts does), or change data: only the view hides.
// Owner layer: renderer/pages/settings. Why: ported from main #421 (@decision Michael 27/11) in the rewrite look: BEM
//   block `scr-set` in screens.css, tokens only; each change is one `setSettings` with undo.
// Covering test: test/shown.test.ts.
import { HK } from '../../../../../shared/unit';
import { SCREEN_TABLE, hiddenNow, hideNext, isShown, settingShown, type ScreenRow } from '../../../../shared/lib/shown';
import { useStore } from '../../../../shared/model';
import { Alert, Badge, Button, Card } from '../../../../shared/ui';

type Save = (id: string, hidden: boolean, what: string) => void;
type Settings = ReturnType<typeof useStore>['state']['settings'];

// the only always-shown screen is one line at the end
const ALWAYS = ['templates'];
const nameOf = (v: string) => (v === 'hkai' ? HK() : (SCREEN_TABLE.find((x) => x[0] === v)?.[1] ?? v));

/** The boxes of the tabs of one screen; a locked or the last shown tab cannot change. */
function tabBoxes(st: Settings, [v, , , tabs]: ScreenRow, on: boolean, save: Save) {
  return (
    <div className="scr-set__tabs">
      {tabs.map(([t, l, locked]) => {
        const shown = on && isShown(st, v, t);
        return (
          <label key={t} className="ui-checkrow">
            <input
              type="checkbox"
              className="ui-check"
              checked={shown}
              disabled={!on || !!locked}
              onChange={(e) => save(v + '.' + t, !e.target.checked, 'καρτέλας «' + l + '»')}
            />
            <span className={shown ? undefined : 'scr-set__off'}>
              {l}
              {locked ? ' (πάντα)' : ''}
            </span>
          </label>
        );
      })}
    </div>
  );
}

/** One screen: its switch, its name, «πάντα» or «κρυφή», and its tabs. */
function screenRow(st: Settings, row: ScreenRow, save: Save) {
  const [v, , locked, tabs] = row;
  const on = isShown(st, v);
  return (
    <div key={v} className={'scr-set__row' + (on ? '' : ' scr-set__row--off')}>
      <label className="scr-set__head">
        <input
          type="checkbox"
          className="scr-set__switch"
          role="switch"
          checked={on}
          aria-checked={on}
          disabled={locked}
          aria-label={'Η οθόνη ' + nameOf(v)}
          onChange={(e) => save(v, !e.target.checked, 'οθόνης «' + nameOf(v) + '»')}
        />
        <span className="scr-set__name">{nameOf(v)}</span>
        {locked && <Badge tone="outline">πάντα</Badge>}
        {!on && <Badge>κρυφή</Badge>}
      </label>
      {tabs.length > 0 && tabBoxes(st, row, on, save)}
    </div>
  );
}

/** «Οθόνες και καρτέλες». */
export function ScreensCard() {
  const { state, run } = useStore();
  const st = state.settings;
  const save: Save = (id, hidden, what) => {
    const t = (hidden ? 'απόκρυψη ' : 'εμφάνιση ') + what;
    run({ t: 'setSettings', settings: { hide: hideNext(st, id, hidden) }, text: t }, t);
  };
  const openAll = () => {
    const t = 'εμφάνιση όλων των οθονών και καρτελών';
    run({ t: 'setSettings', settings: { hide: [] }, text: t }, t);
  };
  const main = SCREEN_TABLE.filter((x) => !ALWAYS.includes(x[0]));
  const half = Math.ceil(main.length / 2);
  const hid = hiddenNow(st, nameOf);
  const side = [
    ...(settingShown(st, 'assets') ? [] : ['Μητρώο οπλισμού']),
    ...(settingShown(st, 'cadreDuty') ? [] : ['Υπηρεσίες στελεχών']),
  ];
  return (
    <Card
      title="Οθόνες και καρτέλες"
      actions={
        <Button
          variant="outline"
          disabled={!hid.length}
          why="Όλες οι οθόνες και οι καρτέλες φαίνονται ήδη"
          data-tip="Δείξε ξανά όλες τις οθόνες και τις καρτέλες"
          onClick={openAll}
        >
          Άνοιξε όλες
        </Button>
      }
    >
      <p className="scr-set__note">
        Κλείσε ό,τι δεν χρησιμοποιείς. Φεύγει από το μενού, τις καρτέλες, το «Σήμερα» και την αναζήτηση.{' '}
        <b>Τα στοιχεία μένουν αποθηκευμένα</b> και τα αρχεία Excel/Word βγαίνουν όπως πριν. Άνοιξέ τη ξανά και τα
        βρίσκεις όλα. Η οθόνη μένει πάντα με μία καρτέλα: αν κλείσεις και την τελευταία, κλείνει όλη η οθόνη. Οι
        Ρυθμίσεις δεν κλείνουν, για να ανοίγεις πάντα αυτούς τους διακόπτες. Ισχύει αμέσως, με Αναίρεση (Ctrl+Z), και
        είναι ίδιο σε κάθε PC που ανοίγει αυτά τα δεδομένα.
      </p>
      <div className="scr-set">
        <div>{main.slice(0, half).map((r) => screenRow(st, r, save))}</div>
        <div>
          {main.slice(half).map((r) => screenRow(st, r, save))}
          <div className="scr-set__row">
            <div className="scr-set__head">
              <span className="scr-set__name">Ρυθμίσεις</span>
              <Badge tone="outline">πάντα</Badge>
            </div>
          </div>
        </div>
      </div>
      {hid.length > 0 && (
        <div className="scr-set__hidden">
          <Alert tone="info">
            <span>
              Κρυφά τώρα: <b>{hid.join(', ')}</b>.
              {side.length ? ' Μαζί κρύβονται και οι Ρυθμίσεις «' + side.join('» και «') + '».' : ''}
            </span>
          </Alert>
        </div>
      )}
    </Card>
  );
}
