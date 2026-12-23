// «+ Νέος στρατιώτης» and «Δήλωσε κατάσταση» of the page header of Στρατιώτες (L3.5c).
// Purpose: the two buttons that only run a command; `<Writable order>` keeps them in the view of one office below, where the
//   command becomes an order (app/scopeStore.ts).
// Does NOT: open the dialogs (the page does, through `setAdding` and `nav.declare`).
// Owner layer: renderer/pages/people. Covering test: test/levels-scope-orders-screens.test.ts.
import { dutyShows } from '../../../shared/lib/dutyShows';
import { Writable, useNav, useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { declareTip } from '../model/peopleShown';

export function OrderButtons({ narrow, setAdding }: { narrow: boolean; setAdding: (a: 'one' | 'many') => void }) {
  const nav = useNav();
  const D = dutyShows(useStore().state.settings);
  return (
    <Writable order>
      <Button
        onClick={() => setAdding('one')}
        data-tip="Γράφεται και στο Δυναμολόγιο, αν έχει οριστεί στα Αρχεία Excel"
      >
        {narrow ? '+ Στρατιώτης' : '+ Νέος στρατιώτης'}
      </Button>
      <Button variant="outline" onClick={() => nav.declare({})} data-tip={declareTip(D)} data-tip-side="left">
        Δήλωσε κατάσταση
      </Button>
    </Writable>
  );
}
