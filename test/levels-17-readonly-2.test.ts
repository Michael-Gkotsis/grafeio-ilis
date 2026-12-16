// Office levels PR 1.7 (review fixes): a read-only office acts on no press, key or drag that writes.
// Purpose: the gestures behind the hidden buttons: a drag on «Ημερολόγιο μήνα», Ctrl+N and Ctrl+Shift+N, the fields
//   and the close of «Στοιχεία υπηρεσιών», the day cells of «Ημερολόγιο κωλυομένων», and the note, lost-seat and
//   delete buttons. Each case runs in the own office too, where the gesture still works.
// Does NOT: list the hidden buttons of the screens (test/levels-17-readonly.test.ts) or test the guard of the preload.
// Owner layer: test. Covering: app/Overlays, shared/ui/MonthGrid, pages/people/ui/{MonthCalView,ImerTab},
//   features/{cadre-edit,note-compose}, widgets/{requests,cadre-sheet}.
import { createElement, type ReactElement, type ReactNode } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ChildOffice } from '../src/core/org';
import { DutyPersonDialog } from '../src/renderer/features/cadre-edit';
import { NoteCard } from '../src/renderer/features/note-compose';
import { PeopleScreen } from '../src/renderer/pages/people';
import { ScopeCtx, type ScopeValue } from '../src/renderer/shared/model';
import { infoTab } from '../src/renderer/widgets/cadre-sheet/ui/InfoTab';
import { RequestsCard } from '../src/renderer/widgets/requests';
import type { Note } from '../src/shared/domain';
import { appRenderer, loadWorld, type BehaviourWorld } from './support/behaviour';
import { textsIn } from './support/html';
import { captureDocumentListeners, startSession, type Session } from './support/probe';
import * as H from './support/screens-harness';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
// the whole app in a chosen scope: the real provider loads a copy over IPC, this one only gives the scope
const appScope = vi.hoisted(() => ({ value: null as unknown }));
vi.mock('../src/renderer/app/ScopeProvider', async () => {
  const react = await import('react');
  const { ScopeCtx: Ctx } = await import('../src/renderer/shared/model');
  return {
    ScopeProvider: ({ children }: { children: ReactNode }) =>
      react.createElement(Ctx.Provider, { value: appScope.value as ScopeValue }, children),
  };
});

const child: ChildOffice = { id: 'c1', level: 'company', name: '1ος Λόχος' };
const scopeOf = (office: ScopeValue['office'], all: ScopeValue['all']): ScopeValue => ({
  office,
  all,
  loading: false,
  setScope() {},
  notice: null,
  closeNotice() {},
});
const SCOPES = { child: scopeOf(child, null), all: scopeOf(null, [child]), own: scopeOf(null, null) };
type ScopeName = keyof typeof SCOPES;
const EVERY: ScopeName[] = ['child', 'all', 'own'];

let bw: BehaviourWorld;
beforeAll(async () => {
  bw = await loadWorld();
});
const render = (scope: ScopeName, view: string, params: Record<string, unknown>, el: ReactElement) =>
  H.renderIn(bw.world, view, params, createElement(ScopeCtx.Provider, { value: SCOPES[scope] }, el));
const flat = (html: string) => html.replace(/\s*\n\s*/g, '');

/** Runs `use` on a probe session of `draw`, then stops it. */
function using<T>(draw: () => string, use: (session: Session) => T): T {
  const session = startSession(draw);
  try {
    session.render();
    return use(session);
  } finally {
    session.stop();
  }
}

describe('a read-only office: no gesture writes', () => {
  it('a drag on «Ημερολόγιο μήνα» opens no day menu; the own office opens it', () => {
    const opens = (s: ScopeName) => {
      const keys = captureDocumentListeners();
      try {
        return using(
          () => render(s, 'people', { ptab: 'cal' }, createElement(PeopleScreen)),
          (session) => {
            session.flushEffects();
            const row = session.elements().find((r) => r.type === 'tr' && r.props['data-row'] !== undefined);
            const td = {
              dataset: { i: '2' },
              parentElement: { dataset: { row: row!.props['data-row'] } },
              getBoundingClientRect: () => ({ top: 100, bottom: 120, left: 50 }),
            };
            const target = { closest: () => td };
            const body = session.elements().find((r) => r.type === 'tbody' && r.props.onMouseOver);
            const down = body!.props.onMouseDown as ((e: object) => void) | undefined;
            down?.({ button: 0, shiftKey: false, target, preventDefault() {} });
            session.render();
            session.flushEffects();
            keys.dispatch('mouseup', { target });
            return flat(session.render()).includes('aria-label="Τι κάνεις με αυτές τις μέρες"');
          },
        );
      } finally {
        keys.restore();
      }
    };
    expect(EVERY.map(opens)).toEqual([false, false, true]);
  });

  it('Ctrl+N and Ctrl+Shift+N open no dialog; the own office opens the declaration and the note', () => {
    const titles = (s: ScopeName, shiftKey: boolean) => {
      appScope.value = SCOPES[s];
      const draw = appRenderer(bw.world);
      const keys = captureDocumentListeners();
      try {
        return using(draw, (session) => {
          session.flushEffects();
          keys.dispatch('keydown', { key: 'N', ctrlKey: true, shiftKey });
          session.render();
          session.flushEffects();
          return textsIn(session.render(), 'h2').join('|');
        });
      } finally {
        keys.restore();
      }
    };
    for (const s of ['child', 'all'] as ScopeName[]) expect(titles(s, true), s).not.toContain('Νέα σημείωση');
    expect(titles('all', false)).not.toContain('Δήλωση κατάστασης');
    // L3.5c: in the view of ONE office the declaration opens (its command becomes an order)
    expect(titles('child', false)).toContain('Δήλωση κατάστασης');
    expect(titles('own', false)).toContain('Δήλωση κατάστασης');
    expect(titles('own', true)).toContain('Νέα σημείωση');
  });

  it('«Στοιχεία υπηρεσιών»: every field disabled, no «Αποθήκευση», a change asks nothing on close', () => {
    const c = bw.world.state.cadreList[0];
    const draw = (s: ScopeName) => () => render(s, 'cadre', {}, createElement(DutyPersonDialog, { c, onClose() {} }));
    const fields = /<input(?![^>]*aria-hidden)[^>]*>|<button[^>]*(aria-pressed|aria-haspopup)[^>]*>/g;
    const close = (s: ScopeName) =>
      using(draw(s), (session) => {
        const out = flat(session.render());
        const all = out.match(fields) ?? [];
        const off = all.filter((f) => f.includes('disabled=""'));
        const box = session.elements().find((r) => r.type === 'input' && r.props.type === 'checkbox');
        (box!.props.onChange as (e: object) => void)({ target: { checked: !box!.props.checked } });
        session.render();
        session.press('Κλείσιμο');
        const asks = flat(session.render()).includes('Δεν αποθηκεύτηκαν οι αλλαγές');
        return { fields: all.length, off: off.length, save: out.includes('>Αποθήκευση<'), asks };
      });
    const own = close('own');
    expect(own).toMatchObject({ save: true, asks: true });
    expect(own.off).toBeLessThan(own.fields);
    for (const s of ['child', 'all'] as ScopeName[]) {
      expect(close(s), s).toEqual({ fields: own.fields, off: own.fields, save: false, asks: false });
    }
  });

  it('«Ημερολόγιο κωλυομένων»: the day cells are no buttons and take no focus', () => {
    const cells = (s: ScopeName) => {
      const out = flat(render(s, 'people', { ptab: 'imer' }, createElement(PeopleScreen)));
      const tds = out.match(/<td class="imer__c[^>]*>/g) ?? [];
      return { all: tds.length > 0, press: tds.filter((t) => /role="button"|tabindex/.test(t)).length };
    };
    expect(cells('own').all).toBe(true);
    expect(cells('own').press).toBeGreaterThan(0);
    expect(cells('child')).toEqual({ all: true, press: 0 });
    expect(cells('all')).toEqual({ all: true, press: 0 });
  });

  it('a note has no done, star, change or delete; the lost seats and «Διαγραφή στελέχους…» are gone', () => {
    const note: Note = { id: 'ro-n', text: 'Έλεγχος κλειδιών', at: H.TODAY };
    const card = (s: ScopeName) =>
      flat(render(s, 'notes', {}, createElement(NoteCard, { n: note, onEdit() {}, onOpen() {} })));
    const cadre = bw.world.state.cadreList[0];
    const noop = () => {};
    const Info = () => infoTab(cadre, '', noop, '', noop, null);
    const info = (s: ScopeName) => flat(render(s, 'cadre', {}, createElement(Info)));
    const p = bw.world.state.people[0];
    const lost = [{ pid: p.id, date: H.TODAY, k: 'ro-seat', label: 'Θ9' }];
    const requests = (s: ScopeName) =>
      using(
        () => render(s, 'records', { stTab: 'req' }, createElement(RequestsCard, { date: H.TODAY })),
        (session) => {
          // the second empty list of the card is `lost` of useManyApprove (the own office below proves the pick)
          session.seedState((v) => Array.isArray(v) && v.length === 0, lost, 1);
          return flat(session.render());
        },
      );
    const NOTE = ['aria-label="Ολοκληρώθηκε"', 'aria-label="Σημαντική"', 'aria-label="Άλλαξε"', 'aria-label="Σβήσε"'];
    for (const s of EVERY) {
      const own = s === 'own';
      const [cardHtml, infoHtml, reqHtml] = [card(s), info(s), requests(s)];
      expect(cardHtml, s).toContain('Έλεγχος κλειδιών');
      for (const label of NOTE) expect(cardHtml.includes(label), s + ' ' + label).toBe(own);
      expect(infoHtml, s).toContain('Στοιχεία υπηρεσιών…');
      expect(infoHtml.includes('Διαγραφή στελέχους…'), s).toBe(own);
      expect(reqHtml, s).toContain('5. Αιτήσεις');
      expect(reqHtml.includes('Βρες αντικαταστάτη'), s).toBe(own);
    }
  });
});
