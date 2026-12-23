// The editor of an own medical in its row: calendar code, the two «Μόνο …» ticks, «Τι κάνει» and the note options.
// Purpose: `medicalEditor`: a plain function (not a component) the list row calls.
// Does NOT: save anything itself (model/useLists.ts does) or ask about a closed function.
// Owner layer: renderer/features/list-edit. Why: moved out of ListRow.tsx for its size.
// Covering test: test/screens-settings-guide.test.ts, test/closed-inside.test.ts.
import type { ChangeEvent, FocusEvent, KeyboardEvent } from 'react';
import { TYPES } from '../../../../shared/domain';
import type { ListRow } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import { joinWords } from '../../../shared/lib/joinWords';
import { Button } from '../../../shared/ui';
import type { useLists } from '../model/useLists';

type ListsModel = ReturnType<typeof useLists>;

const blurOnEnter = (e: KeyboardEvent<HTMLInputElement>) => {
  if (e.key === 'Enter') e.currentTarget.blur();
};

// Where a «Μόνο σημείωση» medical also shows.
function noteFlags(m: ListsModel, r: ListRow, screens: string) {
  return (
    <div
      style={{
        flexBasis: '100%',
        display: 'flex',
        flexWrap: 'wrap',
        gap: '6px 16px',
        paddingLeft: '6px',
        fontSize: '13px',
      }}
      className="muted"
    >
      Φαίνεται και:
      <label className="ui-checkrow">
        <input
          type="checkbox"
          className="ui-check"
          checked={!!r.noteBadge}
          onChange={(e: ChangeEvent<HTMLInputElement>) => m.setNoteFlag(r, 'noteBadge', e.target.checked)}
        />
        {' σαν σήμα στις οθόνες (' + screens + ')'}
      </label>
      <label className="ui-checkrow">
        <input
          type="checkbox"
          className="ui-check"
          checked={!!r.noteXl}
          onChange={(e: ChangeEvent<HTMLInputElement>) => m.setNoteFlag(r, 'noteXl', e.target.checked)}
        />
        {' στο Excel ΕΑ-ΕΥ'}
      </label>
    </div>
  );
}

// The editor of an own medical: code, the two «Μόνο …» ticks, «Τι κάνει», and the note options.
export function medicalEditor(m: ListsModel, r: ListRow) {
  const { shows } = m;
  const screens = joinWords(['Σήμερα', shows.guard && 'Υπηρεσίες', 'Προσωπικό'], 'και').replace(' και ', ', ');
  const does = joinWords(
    [shows.guard && 'σε ποιες υπηρεσίες μπαίνει', shows.outs && 'έξοδος', shows.hkai && HK()],
    'και',
  );
  return (
    <>
      <input
        key={r.name + '|' + (r.code || '')}
        className="ui-input"
        style={{ width: '90px' }}
        aria-label={'Κωδικός ημερολογίου: ' + r.name}
        data-tip={
          shows.guard
            ? 'Κωδικός στις μέρες του Excel «Έλεγχος υπηρεσιών»'
            : 'Κωδικός στις μέρες του Ημερολογίου κωλυομένων'
        }
        placeholder={(r.like && TYPES[r.like]?.code) || 'κωδικός'}
        defaultValue={r.code || ''}
        onBlur={(e: FocusEvent<HTMLInputElement>) => m.setCodeOf(r, e.target.value)}
        onKeyDown={blurOnEnter}
      />
      {shows.guard && (
        <label className="ui-checkrow">
          <input
            type="checkbox"
            className="ui-check"
            checked={!!r.warn && !r.note}
            disabled={!!r.note}
            onChange={(e: ChangeEvent<HTMLInputElement>) => m.setWarnOf(r, e.target.checked)}
          />
          {' Μόνο προειδοποίηση'}
        </label>
      )}
      <label className="ui-checkrow">
        <input
          type="checkbox"
          className="ui-check"
          checked={!!r.note}
          onChange={(e: ChangeEvent<HTMLInputElement>) => m.setNoteOf(r, e.target.checked)}
        />
        {' Μόνο σημείωση'}
      </label>
      {!r.note && shows.guard && (
        <Button size="sm" variant="outline" data-tip={does.charAt(0).toUpperCase() + does.slice(1)} onClick={m.toDuty}>
          Τι κάνει
        </Button>
      )}
      {r.note && noteFlags(m, r, screens)}
    </>
  );
}
