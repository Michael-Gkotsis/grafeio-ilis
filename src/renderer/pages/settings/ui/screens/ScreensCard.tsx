// «Ρυθμίσεις › Λειτουργίες»: the set-ups, a switch per function and a box per tab; a closed one leaves the app.
//
// Purpose: `ScreensCard`, the row «Η εφαρμογή είναι για» and two columns of functions in the groups of the side menu (the
//   always-shown ones locked); closing «Στρατιώτες» opens the question.
// Does NOT: decide what may close or read main's old list (shared/lib/shown.ts and functions.ts do), or change data.
// Owner layer: renderer/pages/settings. Why: @decision Michael 27/11 and 23/12; BEM block `scr-set` in screens.css,
//   tokens only; each press is one `setSettings` with undo.
// Covering test: test/closed-settings.test.ts, test/shown.test.ts.
import { useState } from 'react';
import { useStore } from '../../../../shared/model';
import { SETUPS, fnShown, setupOf, type CloseAsk, type Fn } from '../../../../shared/lib/functions';
import { SCREEN_TABLE, isShown } from '../../../../shared/lib/shown';
import { Badge, Button, Card } from '../../../../shared/ui';
import { FN_COLUMNS, askChange, fnName, setupChange, switchChange, type HideChange } from '../../model/functionsView';
import { CloseSoldiersDialog } from './CloseSoldiersDialog';

type Settings = ReturnType<typeof useStore>['state']['settings'];
type Press = (id: Fn, hidden: boolean, what: string) => void;

/** The boxes of the tabs of one screen; a locked tab or a tab of a closed screen cannot change. */
function tabBoxes(st: Settings, view: string, on: boolean, press: Press) {
  const tabs = SCREEN_TABLE.find((x) => x[0] === view)?.[3] ?? [];
  if (!tabs.length) return null;
  return (
    <div className="scr-set__tabs">
      {tabs.map(([t, l, locked]) => {
        const shown = on && isShown(st, view, t);
        return (
          <label key={t} className="ui-checkrow">
            <input
              type="checkbox"
              className="ui-check"
              checked={shown}
              disabled={!on || !!locked}
              onChange={(e) => press(view + '.' + t, !e.target.checked, 'καρτέλας «' + l + '»')}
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

/** One function: its switch, its name, «πάντα» or «κλειστή», and the tabs of a screen. */
function fnRow(st: Settings, fn: Fn, press: Press) {
  const locked = !!SCREEN_TABLE.find((x) => x[0] === fn)?.[2];
  const on = fnShown(st, fn);
  const name = fnName(fn);
  // «Ρυθμίσεις» never closes: a line with no switch
  if (locked)
    return (
      <div key={fn} className="scr-set__row">
        <div className="scr-set__head">
          <span className="scr-set__name">{name}</span>
          <Badge tone="outline">πάντα</Badge>
        </div>
      </div>
    );
  return (
    <div key={fn} className={'scr-set__row' + (on ? '' : ' scr-set__row--off')}>
      <label className="scr-set__head">
        <input
          type="checkbox"
          className="scr-set__switch"
          role="switch"
          checked={on}
          aria-checked={on}
          aria-label={'Η οθόνη ' + name}
          onChange={(e) => press(fn, !e.target.checked, 'οθόνης «' + name + '»')}
        />
        <span className="scr-set__name">{name}</span>
        {!on && <Badge>κλειστή</Badge>}
      </label>
      {!fn.includes('.') && tabBoxes(st, fn, on, press)}
    </div>
  );
}

/** «Η εφαρμογή είναι για»: the ready set-ups, the one in force pressed. */
function setupRow(st: Settings, save: (c: HideChange | null) => void) {
  const now = setupOf(st);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a row of buttons with its label in the line, not a form fieldset
    <div className="scr-set__setups" role="group" aria-label="Η εφαρμογή είναι για">
      <span className="scr-set__for">Η εφαρμογή είναι για</span>
      {SETUPS.map((s) => (
        <Button
          key={s.id}
          size="sm"
          variant={now === s.id ? 'default' : 'outline'}
          aria-pressed={now === s.id}
          onClick={() => save(setupChange(st, s))}
        >
          {s.label}
        </Button>
      ))}
    </div>
  );
}

/** «Λειτουργίες». */
export function ScreensCard() {
  const { state, run } = useStore();
  const st = state.settings;
  const [ask, setAsk] = useState<CloseAsk | null>(null);
  const save = (c: HideChange | null) => {
    if (c) run({ t: 'setSettings', settings: { hide: c.hide }, text: c.text }, c.text);
  };
  const press: Press = (id, hidden, what) => {
    const c = switchChange(st, id, hidden, what);
    if ('ask' in c) setAsk(c.ask);
    else save(c);
  };
  return (
    <Card title="Λειτουργίες">
      <p className="scr-set__note">
        Ό,τι κλείνεις δεν φαίνεται πουθενά στην εφαρμογή. <b>Τα στοιχεία μένουν</b> και τα χαρτιά βγαίνουν όπως πριν.
      </p>
      {setupRow(st, save)}
      <div className="scr-set">
        {FN_COLUMNS.map((column) => (
          <div key={column[0]!.head}>
            {column.map((g) => (
              <section key={g.head} aria-label={g.head}>
                <h3 className="scr-set__group">{g.head}</h3>
                {g.fns.map((fn) => fnRow(st, fn, press))}
              </section>
            ))}
          </div>
        ))}
      </div>
      {ask && (
        <CloseSoldiersDialog
          ask={ask}
          onClose={() => setAsk(null)}
          onYes={(ticked) => {
            setAsk(null);
            save(askChange(st, ticked));
          }}
        />
      )}
    </Card>
  );
}
