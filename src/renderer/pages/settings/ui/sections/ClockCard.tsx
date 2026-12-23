// «Ρυθμίσεις › Ώρα και ζώνη ώρας» cards: what the app and Windows show now, the zone and the correction.
// Purpose: `ClockCard`, two cards (the clock, and its settings) that apply at once and are saved in the settings.
// Does NOT: hold state (model/useClock.ts) or the rules (model/clockView.ts).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/settings.ts (Phase 6, S4); the markup, keys
//   and
//   text nodes are exactly what the htm version rendered. The cards and the buttons are plain functions.
// Covering test: test/screens-settings-guide.test.ts, test/settings-clock-view.test.ts.
import { DOW_FULL, FIX_MAX, dmy, durLabel, utcLabel, weekday } from '../../../../../shared/dates';
import { Alert, Button, Card, Segmented, Select, type ValueEvent } from '../../../../shared/ui';
import { DATE_FIX, fixAfter, fixText, fixTxt, hm, stepLabel, type FixStep } from '../../model/clockView';
import type { Settings } from '../../../../../core/model/settings';
import { fnShown } from '../../../../shared/lib/functions';
import { useStore } from '../../../../shared/model';
import { useClock } from '../../model/useClock';
import { prefRow } from './prefRow';

type ClockModel = ReturnType<typeof useClock>;

/** One text node: the clock's note, naming only what the open functions count with the clock. */
const clockNote = (st: Pick<Settings, 'hide'>): string =>
  'Με αυτήν μετρούν όλα: ' +
  [
    fnShown(st, 'hkai') && 'ΗΚΑΙ 08:00',
    fnShown(st, 'outs') && 'έξοδοι',
    (fnShown(st, 'outs') || fnShown(st, 'records.leave')) && 'επιστροφές',
    fnShown(st, 'records.leave') && 'ΚΑ ως 06:00',
    'ποιος είναι παρών τώρα',
    'αλλαγή μέρας στα μεσάνυχτα',
  ]
    .filter(Boolean)
    .join(', ') +
  '.';

/** The first card: the time in the app's zone, the Windows time and the warning when they differ. */
function clockCard(m: ClockModel, settings: Pick<Settings, 'hide'>) {
  const { fix, now, os, vs, iso, zname, winOff, off, dst } = m;
  return (
    <Card title="Η ώρα της εφαρμογής">
      <div className="clockbig">
        {DOW_FULL[weekday(iso)]} {dmy(iso)} · {hm(now)}
        <small>{clockNote(settings)}</small>
      </div>
      <dl className="clockcmp">
        <dt>Ώρα Windows</dt>
        <dd>
          {hm(os)} (ζώνη Windows: {utcLabel(winOff)})
        </dd>
        <dt>Ζώνη εφαρμογής</dt>
        <dd>
          {zname}, {utcLabel(off)}
          {dst}
          {fix ? ' · διόρθωση ' + fixTxt(fix) : ''}
        </dd>
      </dl>
      {Math.abs(vs) >= 1 && (
        <Alert tone="warn">
          <span>
            Η ώρα των Windows διαφέρει {durLabel(vs)} από την ώρα της εφαρμογής. Η εφαρμογή μετρά με {zname}
            {fix ? ' και διόρθωση ' + fixTxt(fix) : ''}. Αν η ώρα πάνω είναι λάθος, διάλεξε «Όπως τα Windows» ή βάλε
            διόρθωση. {DATE_FIX}
          </span>
        </Alert>
      )}
    </Card>
  );
}

/** One correction button: its label, the delta and whether the limit disables it. */
function fixButton(m: ClockModel, delta: FixStep) {
  const { fix, save } = m;
  const next = fixAfter(fix, delta);
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={delta < 0 ? fix <= -FIX_MAX : fix >= FIX_MAX}
      why="Όριο ±12 ώρες"
      onClick={() => save({ clockFix: next }, fixText(next), true)}
    >
      {stepLabel(delta)}
    </Button>
  );
}

/** The correction control: −6 ώρες … −1′, the value, +1′ … +6 ώρες and «Μηδένισε». */
function fixControl(m: ClockModel) {
  const { fix, save } = m;
  return (
    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
      {fixButton(m, -360)}
      {fixButton(m, -60)}
      {fixButton(m, -10)}
      {fixButton(m, -1)}
      <b className="mono-lg" style={{ minWidth: '70px', textAlign: 'center' }}>
        {fixTxt(fix)}
      </b>
      {fixButton(m, 1)}
      {fixButton(m, 10)}
      {fixButton(m, 60)}
      {fixButton(m, 360)}
      {fix !== 0 && (
        <Button size="sm" variant="ghost" onClick={() => save({ clockFix: 0 }, 'Διόρθωση ώρας: καμία', true)}>
          Μηδένισε
        </Button>
      )}
    </div>
  );
}

/** The second card: the zone (Athens, Windows', another) and the correction. */
function settingsCard(m: ClockModel) {
  const { tz, mode, zones, pickMode, pickZone } = m;
  return (
    <Card title="Ρύθμιση">
      {prefRow(
        'Ζώνη ώρας',
        'Προεπιλογή: Ελλάδα. Μετρά σωστά τη θερινή ώρα ακόμα κι αν τα Windows 7 έχουν λάθος ζώνη.',
        <Segmented
          small={true}
          value={mode}
          onChange={pickMode}
          items={[
            { value: 'athens', label: 'Ελλάδα (Αθήνα)' },
            { value: 'win', label: 'Όπως τα Windows' },
            { value: 'other', label: 'Άλλη…' },
          ]}
        />,
      )}
      {mode === 'other' &&
        prefRow(
          'Άλλη ζώνη',
          'Όλες οι ζώνες του κόσμου· γράψε για να ψάξεις.',
          <Select
            search={true}
            value={tz && tz !== 'system' ? tz : ''}
            // `Select` hands over `{ target: { value } }` like a native select element, not the value
            // (until 12/11 the event object was saved as the zone).
            onChange={(e: ValueEvent) => pickZone(e.target.value)}
          >
            <option value="">Διάλεξε ζώνη…</option>
            {zones.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </Select>,
        )}
      {prefRow(
        'Διόρθωση ώρας',
        'Αν το ρολόι του PC πάει μπροστά ή πίσω και δεν μπορείς να το αλλάξεις (χωρίς δικαιώματα διαχειριστή). ' +
          '0 = χωρίς διόρθωση. ' +
          DATE_FIX,
        fixControl(m),
      )}
    </Card>
  );
}

/** «Ώρα και ζώνη ώρας». */
export function ClockCard() {
  const m = useClock();
  const { state } = useStore();
  return (
    <div className="stack">
      {clockCard(m, state.settings)}
      {settingsCard(m)}
    </div>
  );
}
