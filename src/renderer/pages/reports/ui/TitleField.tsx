// A title or a line of text of an own Έντυπο, with the list of values after «{{» (PC.1b, Michael 15/12, mockup C3).
// Purpose: `TitleField` gives the field «text with values» the value of each word for today.
// Does NOT: save (the caller's `onChange` does) or fill the paper (the writers call `fillWords`).
// Owner layer: renderer/pages/reports. Why: the title of the page and the title of a table 2, 3… are the same field, and a
//   hook cannot be called in the plain functions that build the open rows.
// Covering test: test/pc1b-value-text.test.ts, test/reports-page-step.test.ts.
import { useWordSample } from '../../../shared/model';
import { ValueText } from '../../../shared/ui';

/** Props of `TitleField`. */
export interface TitleFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
}

/** The field. */
export function TitleField({ id, label, value, onChange, placeholder }: TitleFieldProps) {
  return (
    <ValueText
      id={id}
      label={label}
      value={value}
      onChange={onChange}
      sample={useWordSample()}
      placeholder={placeholder}
    />
  );
}
