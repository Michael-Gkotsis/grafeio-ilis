// The office switch of the top bar (Office levels PR 1.4): «Η Μονάδα μόνη της ▾» and the list of the offices below.
//
// Purpose: `ScopeSwitch` draws a `MoreMenu` with the own office («… (εδώ)») and each child office with how fresh its last
//   package is (✓ dd/mm on time, ⚠ dd/mm late); a pick calls `setScope`. Drawn only for an office that has offices below.
// Does NOT: load a copy or guard the api (ScopeProvider.tsx).
// Owner layer: renderer/app. Why: reuses `MoreMenu` (keyboard: arrows, Home, End, Esc; the focus ring is the shared one).
//   «Όλη η Μονάδα» is the first row (PR 1.5).
// Covering test: test/levels-scope.test.ts (rows), test/levels-scope-render.test.tsx.
import { useOrg, useScope, useStore } from '../shared/model';
import { MoreMenu, type MoreSection } from '../shared/ui';
import { allName } from '../features/org-send';
import { ALL, freshWord, hasChildren, ownRowLabel, switchLabel } from './scopeModel';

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
          label: allName(org.self.level),
          value: shownId === ALL ? 'Τώρα' : undefined,
          onClick: () => setScope(ALL),
        },
        { key: 'own', label: ownRowLabel(org), value: shownId ? undefined : 'Τώρα', onClick: () => setScope(null) },
        ...org.children.map((c) => ({
          key: c.id,
          label: c.name,
          value: freshWord(c, today, org.remindDays) + (shownId === c.id ? ' · Τώρα' : ''),
          onClick: () => setScope(c.id),
        })),
      ],
    },
  ];
}

export function ScopeSwitch() {
  const { org } = useOrg();
  const { office, all, setScope } = useScope();
  const shownId = all ? ALL : (office?.id ?? null);
  const { today } = useStore();
  if (!org || !hasChildren(org)) return null;
  return (
    <MoreMenu
      className="topbar__scope"
      label={
        <span className="topbar__scope-name" title={switchLabel(org, office, !!all)}>
          {switchLabel(org, office, !!all)}
        </span>
      }
      name={'Άλλαξε γραφείο: ' + switchLabel(org, office, !!all)}
      resetKey={shownId ?? 'own'}
      sections={scopeSections(org, shownId, today, setScope)}
    />
  );
}
