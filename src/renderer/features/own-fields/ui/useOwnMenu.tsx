// The own fields of one list page: the menu section and the windows its rows open.
//
// Purpose: `useOwnMenu(who, params, set)`: the route params `ownf` (the fields) and `ownt` (the table).
// Does NOT: draw the menu (shared/ui `MoreMenu`).
// Owner layer: renderer/features/own-fields. Why: both screens do the same, and the table loads only when opened.
// Covering test: test/levels-own-fields-ui.test.ts, test/own-fields-many.test.ts.
import { lazy, Suspense } from 'react';
import { canEdit, fieldsFor } from '../../../../core/people/ownFields';
import { useDeskNames } from '../../../entities/own-field';
import { useStore } from '../../../shared/model';
import { ownSection } from '../model/menu';
import { OwnFieldsDialog } from './OwnFieldsDialog';

const OwnTableDialog = lazy(async () => ({ default: (await import('./OwnTableDialog')).OwnTableDialog }));

type Params = Readonly<{ ownf?: string; ownt?: string }>;

/** `section` for the menu of the page, `windows` to draw inside the same `<Writable>`. */
export function useOwnMenu(who: 'p' | 'c', params: Params, set: (p: Record<string, string | undefined>) => void) {
  const { state } = useStore();
  const { desk } = useDeskNames();
  const fill = fieldsFor(state, who).some((f) => canEdit(f, desk));
  return {
    section: ownSection(who, () => set({ ownf: '1' }), fill ? () => set({ ownt: '1' }) : undefined),
    windows: (
      <>
        {params.ownf === '1' && <OwnFieldsDialog onClose={() => set({ ownf: undefined })} />}
        {params.ownt === '1' && (
          <Suspense fallback={null}>
            <OwnTableDialog who={who} onClose={() => set({ ownt: undefined })} />
          </Suspense>
        )}
      </>
    ),
  };
}
