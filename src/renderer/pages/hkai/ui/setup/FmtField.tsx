// The field «Η γραμμή γράφει»: the format of a person on a line, with ready forms, buttons for the parts and a sample.
// Purpose: `FmtField` edits a format of `HK_PERSON_PARTS` ({1} βαθμός … {5} τηλέφωνο): a text box, a list of ready forms, one button
//   for each part (adds `{n}` at the end) and the line it writes for an example person (no real data).
// Does NOT: save (the panel does) or know where the people come from.
// Owner layer: renderer/pages/hkai. Why: PC.6c: the officers line and every own part with people use the same format, like a cell with parts in «Χάρτης…».
// Covering test: test/pc6c-parts-screen.test.ts.
import { HK_FMT_MAX, HK_PERSON_FMT } from '../../../../../core/model/hkaiSettings';
import { Button } from '../../../../shared/ui';
import { FMT_PART_WORDS, PERSON_FMTS, sampleFmt } from '../../model/partsEdit';

/** Props of {@link FmtField}. */
export interface FmtFieldProps {
  /** The format being typed; '' = the default form. */
  value: string;
  onChange: (fmt: string) => void;
  /** Text of the label above the box. */
  label: string;
}

/** The field. */
export function FmtField({ value, onChange, label }: FmtFieldProps) {
  const fmt = value || HK_PERSON_FMT;
  return (
    <div className="hkback__fmt">
      <label className="field">
        <span className="field__label">{label}</span>
        <input
          className="ui-input"
          maxLength={HK_FMT_MAX}
          value={value}
          placeholder={HK_PERSON_FMT}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      <div className="hkback__chips" role="toolbar" aria-label="Κομμάτια του ατόμου">
        {FMT_PART_WORDS.map((word, i) => (
          <Button
            key={word}
            size="sm"
            variant="outline"
            onClick={() => onChange((value || '') + (value ? ' ' : '') + '{' + (i + 1) + '}')}
          >
            + {word}
          </Button>
        ))}
      </div>
      <div className="hkback__chips" role="toolbar" aria-label="Έτοιμες μορφές">
        {PERSON_FMTS.map((f) => (
          <Button
            key={f}
            size="sm"
            variant={fmt === f ? 'default' : 'ghost'}
            onClick={() => onChange(f === HK_PERSON_FMT ? '' : f)}
          >
            {sampleFmt(f)}
          </Button>
        ))}
      </div>
      <p className="note hkback__sample">Παράδειγμα: {sampleFmt(fmt)}</p>
    </div>
  );
}
