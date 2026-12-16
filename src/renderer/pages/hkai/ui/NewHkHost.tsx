// Opens the wizard «Νέα ΗΚΑΙ» from the route param `hknew` of the ΗΚΑΙ screen, loading the window on demand.
//
// Purpose: `NewHkHost` shows `NewHkDialog` while `params.hknew` is set and clears the param when the window closes, so the
//   menu opens it by plain navigation. `hknew` = '1' starts a new paper; `hknew` = the id of a form with a ΗΚΑΙ table opens the
//   same window in edit mode; an unknown id clears the param. A read-only office never shows it.
// Does NOT: draw the wizard (ui/newhk/) or hold its state.
// Owner layer: renderer/pages/hkai. Why: PC.6d2; the window is rare, so it loads on demand and the ΗΚΑΙ chunk barely grows.
// Covering test: test/pc6d2-new-hk-ui.test.ts.
import { lazy, Suspense } from 'react';
import { useEffect } from 'react';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { editTarget } from '../model/newHk';

const NewHkDialog = lazy(async () => ({ default: (await import('./newhk/NewHkDialog')).NewHkDialog }));

/** Mount once in the ΗΚΑΙ screen. */
export function NewHkHost() {
  const nav = useNav();
  const ro = useReadOnly();
  const { state } = useStore();
  const id = String(nav.params.hknew || '');
  const edit = id && id !== '1' ? id : '';
  const missing = !!edit && !editTarget(state, edit);
  // an unknown form, or one with no ΗΚΑΙ table, opens nothing: the param goes away
  useEffect(() => {
    if (missing) nav.set({ hknew: undefined });
  }, [missing]);
  if (!id || ro || missing) return null;
  return (
    <Suspense fallback={null}>
      <NewHkDialog key={edit} edit={edit || undefined} onClose={() => nav.set({ hknew: undefined })} />
    </Suspense>
  );
}
