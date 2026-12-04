// One section of the service form (main #531, Michael 3/12): a head with the title and, when closed, its values on one
// line; a press opens it.
//
// Purpose: `FormSec`, used five times by BlockForm.tsx (Βασικά, Ώρες, Όπλο, Πότε ισχύει, ΗΚΑΙ και κωδικοί).
// Does NOT: decide which section is open (BlockForm keeps that) or compute the line (model/glance.ts).
// Owner layer: renderer/features/duty-blocks. Why: port of main #531 `Sec` in the rewrite design (BEM `form-sec`).
//   The body of a closed section stays in the page, hidden, so the fields and their values are not lost.
// Covering test: test/screens-dialogs-shell.test.ts (dialog snapshots), test/block-form-glance.test.ts.
import type { ReactNode } from 'react';
import { cx } from '../../../shared/lib/cx';

/** Props of `FormSec`. */
export interface FormSecProps {
  /** Prefix of the ids of the head button and the body (`aria-controls`). */
  id: string;
  title: string;
  /** The values of the section on one line, shown only while it is closed. */
  sum: string;
  open: boolean;
  onOpen: () => void;
  /** A red dot on the head: the section has an error. */
  bad?: boolean;
  children: ReactNode;
}

/** A section of the form: one is open at a time; the closed ones show their values. */
export function FormSec({ id, title, sum, open, onOpen, bad, children }: FormSecProps) {
  return (
    <section className={cx('form-sec', open && 'is-open')}>
      <h3 className="form-sec__h">
        <button
          type="button"
          className="form-sec__btn"
          id={id + '-sh'}
          aria-expanded={open}
          aria-controls={id + '-sb'}
          onClick={onOpen}
        >
          <span className="form-sec__chev" aria-hidden="true">
            {open ? '▾' : '▸'}
          </span>
          <span className="form-sec__title">{title}</span>
          {bad && <span className="form-sec__dot" role="img" aria-label="Έχει λάθος" data-tip="Έχει λάθος" />}
          <span className="form-sec__sum">{open ? '' : sum}</span>
        </button>
      </h3>
      <div id={id + '-sb'} className="form-sec__body" hidden={!open}>
        {children}
      </div>
    </section>
  );
}
