// One person's line in the «Εξοδούχοι» list: name, room and unit, a note field and the Μένει / Έξοδος / ΔΝ choice.
// Purpose: `OutRow`, memoised so a click re-renders only the line that changed.
// Does NOT: hold the draft (the screen does; `onSet` and `onNote` are stable callbacks).
// Owner layer: renderer/pages/outs. Why: moved verbatim from screens/guard.ts (Phase 6); same props, markup and text
//   nodes.
// Covering test: test/screens-main.test.ts, test/outs-page-view.test.ts.
import { memo, useState, type CSSProperties } from 'react';
import { RkName, rkFull } from '../../../entities/person';
import { cx } from '../../../shared/lib/cx';
import { Badge, Button } from '../../../shared/ui';
import { TYPES, fullName, roomTxt, type Person, type Settings, type Status } from '../../../../shared/domain';
import { awayName } from '../../../../shared/outsStay';
import { buttonWarn, pressNotes } from '../model/outsPress';
import { OUT_OPTS, OUT_OPTS_SAT, type OutVal, type SunWhy } from '../model/view';

const dnskTip = (noGuard?: boolean, noLeave?: boolean) =>
  'ΔΝ το Σάββατο και ΔΝ την Κυριακή (μπαίνει μόνη της). Αν την Κυριακή ' +
  (noGuard ? '' : 'έχει υπηρεσία ή ') +
  'κάτι τον κρατά μέσα, μένει μόνο η ΔΝ του Σαββάτου και γυρίζει Κυριακή πρωί' +
  (noLeave ? '' : '· αν ξεκινά άδεια, φεύγει για άδεια') +
  '. Τη Δευτέρα γυρνά στην ώρα επιστροφής ΔΝ.';
/** Tip of the away label: a person on leave is neither out nor «Παραμένων». */
export const AWAY_TIP = 'Σε άδεια: δεν είναι ούτε εξοδούχος ούτε παραμένων. Για να μείνει μέσα, άλλαξε την άδεια.';
const awayTip = (noLeave?: boolean) => (noLeave ? AWAY_TIP.slice(0, AWAY_TIP.indexOf(' Για')) : AWAY_TIP);

/** Props of {@link OutRow}. */
export interface OutRowProps {
  p: Person;
  unit: string;
  /** The room settings, for the own room names (PR 2.29). */
  rooms?: Settings['rooms'];
  style: CSSProperties;
  /** Why the rules keep the person in (`null`: nothing). Such a person can still be picked, with a warning. */
  reason: string | null | undefined;
  /** PR 2.19 (Q9): «Μόνιμος Λ/Υ: έχει θέση αυτή τη μέρα», a warning only (`null`: nothing). */
  perm?: string | null;
  /** Leave or hospital at the time of going out, and its sentence. */
  away: Status | undefined;
  awayTxt: string | undefined;
  value: OutVal | undefined;
  changed: boolean;
  onSet: (pid: number, v: OutVal | null) => void;
  onOpen: (pid: number) => void;
  /** ΔΝ rights are set for somebody, and not for this person. */
  noDn: boolean;
  /** PR 2.21: the duty of the next day of a man with «Διανυκτέρευση» («Θ3α 14:00»). */
  nextDuty?: string | null;
  sat: boolean;
  /** «ΔΝ ΣΚ»: what keeps the person in on Sunday, or that a leave starts then. */
  sun: SunWhy | null;
  /** Sunday: came in by themselves from Saturday's «ΔΝ ΣΚ». */
  wkNote: boolean;
  /** An automatic exit holder (core/outs/autoOut.ts): his «Έξοδος» is calculated, not saved. */
  auto?: boolean;
  /** The day's note, written in brackets next to the status («ΔΝ (ΙΑΤΡΟΣ ΣΤΕΠ)», Michael 18/10). */
  note: string;
  onNote: (pid: number, v: string) => void;
  /** «Υπηρεσίες» / the leaves are closed: the tips do not name them. */
  noGuard?: boolean;
  noLeave?: boolean;
}

/** The line of one person. */
export const OutRow = memo(function OutRow(props: OutRowProps) {
  const { p, unit, rooms, style, reason, perm, auto, away, awayTxt, value, changed, onSet, onOpen, noDn, nextDuty, sat, sun, wkNote, note, onNote, noGuard, noLeave } =
    props;
  // «+ Παρατήρηση»: the field shows when the person has a note, or after the click (UX v2 step 3)
  const [noting, setNoting] = useState(false);
  return (
    <div className={cx('orow', changed && 'is-changed', reason && !away && 'is-blocked')} style={style}>
      <div>
        <button type="button" className="linkish" onClick={() => onOpen(p.id)}>
          <b>
            <RkName p={p} fn={fullName} />
          </b>
        </button>
        <small>
          {[roomTxt(p, { rooms }), unit].filter(Boolean).join(' · ')}
          {p.dn ? ' · δικαίωμα ΔΝ' : ''}
          {wkNote && ' · από ΔΝ ΣΚ'}
          {away ? (
            <>
              {' · '}
              <span className="orow__away" data-tip={awayTip(noLeave)}>
                {awayTxt}
              </span>
            </>
          ) : (
            reason && (
              <>
                {' · '}
                <span
                  className="orow__warn"
                  data-tip={
                    reason + '. Σύμφωνα με τους κανόνες δεν βγαίνει έξοδο· αν τον βγάλεις, θα ζητηθεί επιβεβαίωση'
                  }
                >
                  ⚠ {reason}
                </span>
              </>
            )
          )}
          {perm && !away && !reason && (
            <>
              {' · '}
              <span className="orow__warn" data-tip="Η μόνιμη θέση ισχύει και αυτή τη μέρα. Μπορεί να βγει έξοδο, αλλά η θέση του μένει.">
                ⚠ {perm}
              </span>
            </>
          )}
          {value === 'DNSK' && sun && (
            <>
              {' · '}
              <span
                className="orow__warn"
                data-tip={
                  'Κυριακή: ' +
                  sun.why +
                  '. ' +
                  (sun.leave
                    ? 'Την Κυριακή ξεκινά η άδειά του: μένει μόνο η ΔΝ του Σαββάτου'
                    : 'Την Κυριακή δεν μπαίνει ΔΝ: μένει μόνο η ΔΝ του Σαββάτου')
                }
              >
                Κυριακή: {sun.why}
                {sun.leave ? '' : ', γυρίζει Κυριακή πρωί'}
              </span>
            </>
          )}
          {pressNotes({ value, reason, noDn, nextDuty }).map((n) => (
            <span key={n.text}>
              {' · '}
              <span className="orow__warn" data-tip={n.tip}>
                ⚠ {n.text}
              </span>
            </span>
          ))}
        </small>
      </div>
      {noting || note ? (
        <input
          className="ui-input orow__note"
          aria-label={'Παρατήρηση ' + rkFull(p)}
          placeholder="Παρατήρηση"
          data-tip="Προαιρετική. Γράφεται σε παρένθεση δίπλα στην κατάσταση, π.χ. «ΔΝ (ΙΑΤΡΟΣ ΣΤΕΠ)», και στο Excel"
          // biome-ignore lint/a11y/noAutofocus: opened by the click on «+ Παρατήρηση»
          autoFocus={noting && !note}
          value={note}
          onChange={(e) => onNote(p.id, e.target.value)}
        />
      ) : (
        <Button
          variant="link"
          size="sm"
          className="orow__addnote"
          aria-label={'Παρατήρηση ' + rkFull(p)}
          onClick={() => setNoting(true)}
        >
          + Παρατήρηση
        </Button>
      )}
      {auto && value === 'OUT' && (
        <Badge
          tone="dn"
          className="orow__auto"
          data-tip={
            'Βγαίνει μόνος του: δεν έχει ' +
            (noGuard ? '' : 'υπηρεσία ούτε ') +
            'κατάσταση που τον κρατά μέσα. Πάτα «Μένει» ή «ΔΝ» για να το αλλάξεις'
          }
        >
          αυτόματα
        </Badge>
      )}
      {/* biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with role="group" as before */}
      <div className="ui-seg ui-seg--sm" role="group" aria-label={'Έξοδος ' + rkFull(p)}>
        {(sat ? OUT_OPTS_SAT : OUT_OPTS).map((o) => {
          const warn = buttonWarn(o.value, { reason, noDn, nextDuty });
          const aw: Status | null = o.value ? null : away || null;
          return (
            <button
              key={o.value}
              type="button"
              className={aw ? 'is-away is-away--' + TYPES[aw.type].tone : warn ? 'is-warn' : 'is-nowarn'}
              data-tip={aw ? awayTip(noLeave) : warn || (o.value === 'DNSK' ? dnskTip(noGuard, noLeave) : undefined)}
              aria-label={warn ? o.label + ': ' + warn : undefined}
              aria-pressed={(value || '') === o.value}
              onClick={() => onSet(p.id, o.value || null)}
            >
              {aw ? awayName(aw) : o.label}
              {warn ? ' ⚠' : ''}
            </button>
          );
        })}
      </div>
    </div>
  );
});
