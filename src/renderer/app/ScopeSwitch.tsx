// The office switch of the top bar (Office levels PR 1.4): «Η Μονάδα μόνη της ▾» and the list of the offices below.
//
// Purpose: `ScopeSwitch` draws a `MoreMenu` with the own office («… (εδώ)») and each child office with how fresh its last
//   package is (✓ dd/mm on time, ⚠ dd/mm late); a pick calls `setScope`. Drawn only for an office that has offices below.
// Does NOT: load a copy or guard the api (ScopeProvider.tsx).
// Owner layer: renderer/app. Why: reuses `MoreMenu` (keyboard: arrows, Home, End, Esc; the focus ring is the shared one).
//   «Όλη η Μονάδα» is the first row (PR 1.5).
// Covering test: test/levels-scope.test.ts (rows), test/levels-scope-render.test.tsx.
import { keptRoute, useNav, useOrg, useScope, useStore } from '../shared/model';
import { MoreMenu, type MoreSection } from '../shared/ui';
import { allName } from '../features/org-send';
import { subOf, subtreeRows, type ChildOffice } from '../../core/org';
import { ALL, freshWord, hasChildren, ownRowLabel, shownScope, subLabel, switchLabel } from './scopeModel';
import { unitKindOf } from '../../core/model/unit';

const now = (shownId: string | null, id: string) => (shownId === id ? ' · Τώρα' : '');

/**
 * The rows of one child: the child; then, only when offices are under it, «<child> · όλο» (the child and every office
 * under it) and those offices in tree order, each name led by «└ » once for each step under the child (L5.5).
 */
function childRows(
  org: NonNullable<ReturnType<typeof useOrg>['org']>,
  c: ChildOffice,
  shownId: string | null,
  today: string,
  setScope: (id: string | null) => void,
): MoreSection['rows'] {
  const own = {
    key: c.id,
    label: c.name,
    value: freshWord(c, today, org.remindDays) + now(shownId, c.id),
    onClick: () => setScope(c.id),
  };
  const under = subtreeRows(org, c.id).filter((r) => !r.office.noApp); // L6.4: numbers only, no copy to open
  if (!under.length) return [own];
  const sub = subOf(c.id);
  return [
    own,
    {
      key: sub,
      label: subLabel(org, c.id),
      value: under.length + (under.length === 1 ? ' γραφείο' : ' γραφεία') + now(shownId, sub),
      onClick: () => setScope(sub),
    },
    ...under.map(({ office, depth }) => ({
      key: office.id,
      label: '└ '.repeat(depth) + office.name,
      value: freshWord(office, today, org.remindDays) + now(shownId, office.id),
      onClick: () => setScope(office.id),
    })),
  ];
}

/** The rows of the list: the own office first, then one per child office. */
export function scopeSections(
  org: NonNullable<ReturnType<typeof useOrg>['org']>,
  shownId: string | null,
  today: string,
  setScope: (id: string | null) => void,
): MoreSection[] {
  return [
    {
      key: 'offices',
      rows: [
        {
          key: ALL,
          label: allName(org.self),
          value: shownId === ALL ? 'Τώρα' : undefined,
          onClick: () => setScope(ALL),
        },
        { key: 'own', label: ownRowLabel(org), value: shownId ? undefined : 'Τώρα', onClick: () => setScope(null) },
        // L6.3: an office with no app has no copy to show: it has no row (its numbers are in «Όλη η Μονάδα»)
        ...org.children.filter((c) => !c.noApp).flatMap((c) => childRows(org, c, shownId, today, setScope)),
      ],
    },
  ];
}

export function ScopeSwitch() {
  const { org } = useOrg();
  const { office, all, root, setScope, own } = useScope();
  const shownId = shownScope(office, !!all, root);
  const { today, state } = useStore();
  const nav = useNav();
  // the same screen stays, when the new scope has it
  const pick = (id: string | null) => setScope(id, keptRoute(id, nav.view, nav.params));
  if (!org || !hasChildren(org)) return null;
  const label = switchLabel(org, office, !!all, root, unitKindOf((own?.state ?? state)?.settings));
  return (
    <MoreMenu
      className="topbar__scope"
      label={
        <span className="topbar__scope-name" title={label}>
          {label}
        </span>
      }
      name={'Άλλαξε γραφείο: ' + label}
      resetKey={shownId ?? 'own'}
      sections={scopeSections(org, shownId, today, pick)}
    />
  );
}
