// The cards of «Σήμερα» for a unit that shows the cadre only, and its welcome card.
//
// Purpose: `cadreCards` (away, prevented, returns, endings; one function for each card, also used by a stored layout)
//   and `CadreOnboarding` (no cadre yet: bring them).
// Does NOT: count (model/cadreToday.ts) or edit a member (his card does).
// Owner layer: renderer/pages/today. Covering test: test/closed-today.test.ts.
import { useState } from 'react';
import { CadreDialog } from '../../../features/cadre-edit';
import type { Nav } from '../../../shared/model';
import { Badge, Button, Card } from '../../../shared/ui';
import { awayOpen, endsOpen } from '../../../shared/lib/todayWidgets';
import { rankTxt } from '../../../../core/people/ranks';
import { appTitle } from '../../../../shared/brand';
import type { AppState } from '../../../../shared/domain';
import type { EndRow } from '../../../../core/ends/types';
import { cadreEndLines, type CadreLine, type CadreToday } from '../model/cadreToday';
import { BringData } from './BringData';

const nameOf = (l: CadreLine) =>
  [rankTxt(l.m.c), l.m.c.last, l.m.c.first && l.m.c.first[0] + '.'].filter(Boolean).join(' ');

function rows(list: CadreLine[], nav: Nav) {
  const ids = list.map((l) => l.m.c.id);
  return (
    <ul className="rows">
      {list.map((l) => (
        <li key={l.m.c.id}>
          <button type="button" className="linkish" onClick={() => nav.openCadre(l.m.c.id, ids)}>
            {nameOf(l)}
          </button>
          <Badge tone={l.tone} className="tag">
            {[l.reason, l.until].filter(Boolean).join(' ') || 'εκτός'}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

/** «Δύναμη» of the cadre, on one kind. */
export const cadreStrength = (today: string, nav: Nav, svCat: string) => () =>
  nav.go('strength', { strengthDate: today, svWho: 'cadre', svCat });

const strengthLink = (today: string, nav: Nav, svCat: string) => (
  <Button size="sm" variant="ghost" onClick={cadreStrength(today, nav, svCat)}>
    Δύναμη
  </Button>
);

/** «Απόντες σήμερα» of the cadre; it stays with nobody away, like for the soldiers. */
export function cadreAway(today: string, nav: Nav, t: CadreToday) {
  return (
    <Card flush={true} title={'Απόντες σήμερα · ' + t.away.length} actions={strengthLink(today, nav, 'away')}>
      {t.away.length ? rows(t.away, nav) : <div className="empty">Κανείς δεν λείπει σήμερα.</div>}
    </Card>
  );
}

/** «Κωλυόμενοι» of the cadre; nothing with none. */
export function cadreKol(today: string, nav: Nav, t: CadreToday) {
  return (
    t.kol.length > 0 && (
      <Card flush={true} title={'Κωλυόμενοι · ' + t.kol.length} actions={strengthLink(today, nav, 'kol')}>
        {rows(t.kol, nav)}
      </Card>
    )
  );
}

/** «Ποιοι γυρίζουν και πότε» of the cadre; nothing with none. */
export function cadreBacks(nav: Nav, t: CadreToday) {
  return (
    t.backs.length > 0 && (
      <Card flush={true} title="Ποιοι γυρίζουν και πότε">
        <div className="backs">
          {t.backs.map((b) => (
            <div key={b.day}>
              <div className="backs__day">{b.day}</div>
              <ul className="rows">
                {b.rows.map((l) => (
                  <li key={l.m.c.id}>
                    <button type="button" className="linkish" onClick={() => nav.openCadre(l.m.c.id)}>
                      {nameOf(l)}
                    </button>
                    <span className="muted">
                      <Badge tone={l.tone} className="tag">
                        {l.reason}
                      </Badge>{' '}
                      πρωί
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>
    )
  );
}

/** «Λήγουν» of the cadre; nothing with none. */
export function cadreEnds(nav: Nav, ends: readonly EndRow[]) {
  const lines = cadreEndLines(ends);
  return (
    lines.length > 0 && (
      <Card
        flush={true}
        title="Λήγουν"
        actions={
          <Button size="sm" variant="ghost" onClick={() => nav.go('ends')}>
            Όλες οι λήξεις ({ends.filter((r) => r.late || r.daysLeft <= 7).length}) ›
          </Button>
        }
      >
        <ul className="rows">
          {lines.map((l) => (
            <li key={l.key}>
              <button type="button" className="linkish" onClick={() => nav.openCadre(l.cid)}>
                {l.name}
              </button>
              <span className="muted">{l.text}</span>
            </li>
          ))}
        </ul>
      </Card>
    )
  );
}

/** The four cards; a card with nothing to show is left out, but «Απόντες» stays like for the soldiers. */
export function cadreCards(state: AppState, today: string, nav: Nav, t: CadreToday, ends: readonly EndRow[]) {
  const st = state.settings;
  return (
    <>
      {awayOpen(st) && cadreAway(today, nav, t)}
      {awayOpen(st) && cadreKol(today, nav, t)}
      {cadreBacks(nav, t)}
      {endsOpen(st) && cadreEnds(nav, ends)}
    </>
  );
}

/** The welcome card while there are no cadre members: the same two ways in as «Στελέχη». */
export function CadreOnboarding({ state, nav }: { state: AppState; nav: Nav }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="onboard">
      <Card title={'Καλώς ήρθες στο ' + appTitle(state.settings)}>
        <p style={{ marginTop: 0 }}>
          Για να ξεκινήσεις χρειάζονται τα στελέχη. Αν έχεις αντίγραφο από άλλον υπολογιστή, πάτα{' '}
          <b>Φέρε τα δεδομένα από αντίγραφο…</b>
        </p>
        <div className="toolbar">
          <Button onClick={() => nav.go('templates', { tab: 'files', srcGo: 'cadres' })}>
            Φέρε τα στελέχη από Excel…
          </Button>
          <Button variant="outline" onClick={() => setAdding(true)}>
            + Νέο στέλεχος
          </Button>
          <BringData />
        </div>
      </Card>
      {adding && <CadreDialog c={{ hk: 'Λοχίες' }} onClose={() => setAdding(false)} />}
    </div>
  );
}
