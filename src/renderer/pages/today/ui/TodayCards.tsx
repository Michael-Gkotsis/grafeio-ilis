// The cards of «Σήμερα»: onboarding, away, prevented (κωλυόμενοι), returns and endings (the jobs are TodayJobs.tsx).
// Purpose: plain functions that return the markup of one card each; `TodayScreen` and ui/widgets.tsx call them as `{card(x)}`.
// Does NOT: hold state (they read what `useToday()` returned), or become components (that would add renders).
// Owner layer: renderer/pages/today. Why: moved from screens/today.ts (Phase 6) to keep the screen under 150 lines.
// Covering test: test/screens-main.test.ts (HTML snapshot), test/notes.test.ts, test/today-page-view.test.ts.
import { RkName } from '../../../entities/person';
import { ReturnsList } from '../../../widgets/returns-list';
import type { Nav } from '../../../shared/model';
import { Badge, Button, Card } from '../../../shared/ui';
import { isShown } from '../../../shared/lib/shown';
import { fnShown } from '../../../shared/lib/functions';
import { statusShown } from '../../../shared/lib/openSide';
import { awayOpen, endsOpen } from '../../../shared/lib/todayWidgets';
import { TYPES, type AppState } from '../../../../shared/domain';
import { appTitle } from '../../../../shared/brand';
import { SVC_AWAY_LBL, strengthAt } from '../../../../shared/rules';
import { statusLbl } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import { BringData } from './BringData';
import type { useToday } from '../model/useToday';
import { endRows, kolBadge, kolBadgeTip, kolNote, recordWhat, untilText, type EndRow } from '../model/view';

/** What `useToday()` returns, passed to every card. */
type Today = ReturnType<typeof useToday>;

/** The welcome card shown while there are no soldiers yet. */
export function onboarding(state: AppState, nav: Nav, unitOf: string) {
  return (
    <div className="onboard">
      <Card title={'Καλώς ήρθες στο ' + appTitle(state.settings)}>
        <p style={{ marginTop: 0 }}>
          Για να ξεκινήσεις χρειάζεται το προσωπικό {unitOf}. Πάρ' το από το Δυναμολόγιο (το αρχείο .xlsm με το φύλλο
          «ΣΥΝΟΛΙΚΟ»). Αν έχεις αντίγραφο από άλλον υπολογιστή, πάτα <b>Φέρε τα δεδομένα από αντίγραφο…</b>
        </p>
        <ol>
          <li>
            Πάτα <b>Φέρε Δυναμολόγιο από Excel…</b> και διάλεξε το αρχείο.
          </li>
          <li>
            Δες τι βρέθηκε και πάτα <b>Εισαγωγή</b>.
          </li>
          {fnShown(state.settings, 'hkai', 'c') && isShown(state.settings, 'cadre') && (
            <li>
              Στις <b>Ρυθμίσεις</b> βάλε τα στελέχη ανά βαθμό για την {HK()}.
            </li>
          )}
        </ol>
        <div className="toolbar">
          <Button onClick={() => nav.go('templates', { tab: 'import' })}>Φέρε Δυναμολόγιο από Excel…</Button>
          <BringData />
        </div>
      </Card>
    </div>
  );
}

/** «Απόντες σήμερα»: the first 12 away, each with the reason and until when. */
export function awayCard({ state, today, nav, away, outUntil, c }: Today) {
  const st = state.settings;
  // and those on duty outside the camp (a post): away like in the ΗΚΑΙ, so the list agrees with the count above
  const nAway = away.length + c.awaySvc.length;
  return (
    <Card
      flush={true}
      title={'Απόντες σήμερα · ' + nAway}
      actions={
        isShown(st, 'strength') && (
          <Button size="sm" variant="ghost" onClick={() => nav.go('strength', { strengthDate: today, svCat: 'away' })}>
            Δύναμη
          </Button>
        )
      }
    >
      {nAway ? (
        <>
          <ul className="rows">
            {away.slice(0, 12).map(({ p, s }) => (
              <li key={s.id}>
                <button type="button" className="linkish" onClick={() => nav.openPerson(p.id)}>
                  <RkName p={p} />
                </button>
                <Badge
                  tone={TYPES[s.type].tone}
                  className="tag"
                  data-tip={statusShown(st, s) ? TYPES[s.type].long : undefined}
                  data-tip-side="left"
                >
                  {statusShown(st, s) && statusLbl(s, st.lists) + ' '}
                  {TYPES[s.type].cat === 'out' ? outUntil(s) : untilText(s)}
                </Badge>
              </li>
            ))}
            {c.awaySvc.slice(0, Math.max(0, 12 - away.length)).map((p) => (
              <li key={'svc' + p.id}>
                <button type="button" className="linkish" onClick={() => nav.openPerson(p.id)}>
                  <RkName p={p} />
                </button>
                <Badge
                  tone="outline"
                  className="tag"
                  data-tip={
                    fnShown(st, 'guard')
                      ? 'Υπηρεσία εκτός στρατοπέδου (π.χ. φυλάκιο): μετρά απών' +
                        (isShown(st, 'hkai') ? ', όπως στην ' + HK() : '')
                      : undefined
                  }
                  data-tip-side="left"
                >
                  {fnShown(st, 'guard') ? SVC_AWAY_LBL : 'εκτός'}
                </Badge>
              </li>
            ))}
          </ul>
          {nAway > 12 && <p className="note rows__more">Και άλλοι {nAway - 12} στη Δύναμη.</p>}
        </>
      ) : (
        <div className="empty">Κανείς δεν λείπει σήμερα.</div>
      )}
    </Card>
  );
}

/** «Κωλυόμενοι»: prevented people declared today, and how many leave the present count. */
export function kolCard({ state, today, nav, kol }: Today) {
  const settings = state.settings;
  const hk = isShown(settings, 'hkai');
  return (
    <Card
      flush={true}
      title={'Κωλυόμενοι · ' + kol.man.length}
      actions={
        isShown(state.settings, 'strength') && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => nav.go('strength', { strengthDate: today, svCat: kol.minus.length ? 'kol' : 'present' })}
            data-tip="Δύναμη, με τους κωλυόμενους και γιατί"
          >
            Δύναμη
          </Button>
        )
      }
    >
      <ul className="rows">
        {kol.man.map(({ p, st, col, minus }) => (
          <li key={st.id}>
            <span style={{ minWidth: 0 }}>
              <button type="button" className="linkish" onClick={() => nav.openPerson(p.id)}>
                <RkName p={p} />
              </button>
              <small className="muted" style={{ display: 'block' }}>
                {statusShown(settings, st) ? kolNote(st, settings.lists) : st.note || 'Κωλυόμενος'}
                {(st.noOut || st.type === 'LEAVE') && fnShown(settings, 'outs') ? ' · χωρίς έξοδο' : ''} ·{' '}
                {untilText(st)}
              </small>
            </span>
            <Badge
              tone={minus ? 'warn' : 'outline'}
              className="tag"
              data-tip={kolBadgeTip(minus, col, hk)}
              data-tip-side="left"
            >
              {kolBadge(minus, col, hk)}
            </Badge>
          </li>
        ))}
      </ul>
      <p className="note rows__more">
        {kol.minus.length} αφαιρούνται από τους παρόντες
        {kol.keep.length ? ', ' + kol.keep.length + ' μένουν παρόντες' : ''}.
      </p>
    </Card>
  );
}

/** «Ποιοι γυρίζουν και πότε»: the returns list of today. */
export function returnsCard({ state, today, nav, now }: Today) {
  return (
    <Card
      flush={true}
      title="Ποιοι γυρίζουν και πότε"
      actions={
        isShown(state.settings, 'outs') && (
          <Button size="sm" variant="ghost" onClick={() => nav.go('outs', { outDate: today })}>
            Εξοδούχοι
          </Button>
        )
      }
    >
      <ReturnsList
        date={today}
        limit={12}
        at={strengthAt(state.rules, today, today, now)}
        keep={(s) => statusShown(state.settings, s)}
      />
    </Card>
  );
}

/** «Λήγουν»: records that expired yesterday, end today or end tomorrow. */
export function endsCard({ state, nav, pm, scan }: Today, ends: EndRow[], allEnds = 0) {
  return (
    <Card
      flush={true}
      title="Λήγουν"
      actions={
        <>
          {allEnds > 0 && isShown(state.settings, 'ends') && (
            <Button size="sm" variant="ghost" onClick={() => nav.go('ends')}>
              Όλες οι λήξεις ({allEnds}) ›
            </Button>
          )}
          {fnShown(state.settings, 'records.med', 'p') && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => nav.go('records', { recTab: scan.expired.length ? 'expired' : 'med' })}
            >
              Ιατρικά
            </Button>
          )}
        </>
      }
    >
      <ul className="rows">
        {ends.map(({ s, when, tip }) => (
          <li key={s.id}>
            <button type="button" className="linkish" onClick={() => nav.openPerson(s.pid)}>
              <RkName p={pm.get(s.pid)!} />
            </button>
            <span className="muted" data-tip={tip || undefined} data-tip-side="left">
              {recordWhat(s, state.settings.lists)} · {when}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** «Απόντες», «Κωλυόμενοι», «Ποιοι γυρίζουν» of the soldiers, each while its function is open. */
export function soldierCards(t: Today) {
  return (
    <>
      {awayOpen(t.state.settings) && awayCard(t)}
      {awayOpen(t.state.settings) && kolPart(t)}
      {backsPart(t)}
    </>
  );
}

/** «Κωλυόμενοι», nothing with none. */
export const kolPart = (t: Today) => t.kol.man.length > 0 && kolCard(t);

/** «Ποιοι γυρίζουν και πότε», nothing when nobody is away. */
export const backsPart = (t: Today) => t.away.some(({ s }) => statusShown(t.state.settings, s)) && returnsCard(t);

/** How many endings of the next 7 days «Λήξεις» has: the number of the button «Όλες οι λήξεις». */
export const endsIn7 = (t: Today): number => t.endAll.filter((r) => r.late || r.daysLeft <= 7).length;

/** «Λήγουν» of the soldiers: after «Κινήσεις», as before. */
export function endsPart(t: Today) {
  const ends = endRows(t.scan, t.endTxt, t.today);
  const all = endsIn7(t);
  if (!endsOpen(t.state.settings) || (!ends.length && !all)) return null;
  return endsCard(t, ends, all);
}
