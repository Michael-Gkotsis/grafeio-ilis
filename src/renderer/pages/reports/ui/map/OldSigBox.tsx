// Έντυπα › «Υπογραφές» of a form on a file of the user: the old names under a signature, with «Άδειο κελί» / «Μένει».
// Purpose: `OldSigBox`.
// Does NOT: find the names (main sends them in `TplInspect.sigNames`) or clear a cell (main, when the form comes out).
// Owner layer: renderer/pages/reports. Why: P-187: the old commander stayed under the signature and nothing could take him out.
// Covering test: test/pr225-old-signers.test.ts.
import type { Report } from '../../../../../shared/reports';
import { Button, NextStep } from '../../../../shared/ui';
import { oldSigSay, setOldSig, type OldSigRow } from '../../model/oldSig';

/** Props of `OldSigBox`. */
export interface OldSigBoxProps {
  rows: OldSigRow[];
  r: Pick<Report, 'oldSig'>;
  upd: (x: Partial<Report>) => void;
}

/** The question and one row for each old name. Nothing shows when the file has none. */
export function OldSigBox({ rows, r, upd }: OldSigBoxProps) {
  if (!rows.length) return null;
  const answer = (key: string, a: 'empty' | 'keep') =>
    upd({ oldSig: setOldSig(r, key, r.oldSig?.[key] === a ? null : a) });
  const waiting = rows.filter((x) => !x.answer).length;
  return (
    <NextStep tone={waiting ? 'warn' : 'ok'} title="Παλιά ονόματα κάτω από υπογραφές">
      <p>{oldSigSay(rows)} Βγαίνουν δύο ονόματα στο χαρτί, αν δεν πεις τι να γίνει.</p>
      <ul className="stack">
        {rows.map((x) => (
          <li key={x.key} className="rep-opts">
            <b>{x.text}</b>
            <Button
              size="sm"
              variant={x.answer === 'empty' ? 'default' : 'outline'}
              onClick={() => answer(x.key, 'empty')}
            >
              Άδειο κελί
            </Button>
            <Button
              size="sm"
              variant={x.answer === 'keep' ? 'default' : 'outline'}
              onClick={() => answer(x.key, 'keep')}
            >
              Μένει όπως είναι
            </Button>
          </li>
        ))}
      </ul>
    </NextStep>
  );
}
