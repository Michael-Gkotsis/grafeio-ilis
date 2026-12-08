// A row of a setup page: the name, one sentence, «Τώρα: …» and the one button that opens or changes it.
// Purpose: `SettingRow` and `SettingList` (UX v2 plan section 9 and rule R12: each setting shows its value, so the
//   person reads the setup with no click). `BackLine` is the line «‹ Ρυθμίσεις › Υπηρεσίες › Αργίες» over a page that
//   is opened from a row (rule R11).
// Does NOT: read or write a setting (the page passes the texts and `onClick`) or save anything.
// Owner layer: renderer/shared/ui. Why: the setup pages of steps 4 and 7 share one look of a row.
// Covering test: test/ux-setting-row.test.ts.
import type { ReactNode } from 'react';
import { cx } from '../lib/cx';
import { Button } from './Button';

/** Props of `SettingRow`. */
export interface SettingRowProps {
  title: string;
  /** One sentence: what the setting does. */
  text?: ReactNode;
  /** The value now, without the «Τώρα:» (the row adds it). */
  now?: ReactNode;
  /** The word on the button: «Άνοιξε ›» (a page) or «Άλλαξε» (a small change). */
  action?: string;
  onClick?: () => void;
  /** Other controls of the row (a switch), at the right of the button. */
  children?: ReactNode;
}

/** `<li class="set-row">`: the text at the left, the button at the right; the whole row has the name on the button. */
export function SettingRow({ title, text, now, action = 'Άνοιξε ›', onClick, children }: SettingRowProps) {
  return (
    <li className="set-row">
      <div className="set-row__txt">
        <b className="set-row__title">{title}</b>
        {text ? <span className="set-row__text">{text}</span> : null}
        {now ? <span className="set-row__now">Τώρα: {now}</span> : null}
      </div>
      <div className="set-row__acts">
        {children}
        {onClick ? (
          <Button size="sm" variant="outline" aria-label={action + ': ' + title} onClick={onClick}>
            {action}
          </Button>
        ) : null}
      </div>
    </li>
  );
}

/** The list that holds the rows. */
export function SettingList({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cx('set-list', className)}>{children}</ul>;
}

/** One step of the line over a page: a button that goes back, or the name of this page. */
export interface BackStep {
  label: string;
  onClick?: () => void;
}

/** `<nav class="back-line">`: «‹ Ρυθμίσεις › Υπηρεσίες › Αργίες»; the last step is the page and is not a button. */
export function BackLine({ steps }: { steps: BackStep[] }) {
  return (
    <nav className="back-line" aria-label="Πού είσαι">
      {steps.map((s, i) => (
        <span key={s.label} className="back-line__step">
          {i > 0 && <span aria-hidden="true"> › </span>}
          {s.onClick ? (
            <button type="button" className="back-line__btn" onClick={s.onClick}>
              {i === 0 ? '‹ ' : ''}
              {s.label}
            </button>
          ) : (
            <b aria-current="page">{s.label}</b>
          )}
        </span>
      ))}
    </nav>
  );
}
