// The place of the setup of the duties in Ρυθμίσεις (PA.6b): one line that opens the new places.
// Purpose: `DutyMoved` tells where the services, the rules, the hours, the holidays and «Ποιος μπαίνει πού» are now
//   (Υπηρεσίες › Ρύθμιση and Υπηρεσίες › Σ.Ι. και καταστάσεις) and links there.
// Does NOT: hold any setting (the cards live in pages/guard, inside the tabs of the screen Υπηρεσίες).
// Owner layer: renderer/pages/settings. Why: Michael 15/12 (mockups B16 B17 B18): the setup sits next to the seats; the old
//   section, its side-list entry and its search entries stay, so nobody gets lost (like `CadreDutyMoved`).
// Covering test: test/pa6b-guard-setup.test.ts.
import { GoLink } from '../../../../shared/ui';

/** The one line. */
export function DutyMoved() {
  return (
    <div className="stack" data-duty-moved="">
      <p className="note">
        Οι υπηρεσίες, οι κανόνες, οι ώρες, οι αργίες και ποιος μπαίνει πού είναι τώρα στη σελίδα Υπηρεσίες › Ρύθμιση και
        Υπηρεσίες › Σ.Ι. και καταστάσεις.{' '}
        <GoLink view="guard" params={{ gopen: 'setup' }}>
          Ρύθμιση ›
        </GoLink>{' '}
        <GoLink view="guard" params={{ gopen: 'sistat' }}>
          Σ.Ι. και καταστάσεις ›
        </GoLink>
      </p>
    </div>
  );
}
