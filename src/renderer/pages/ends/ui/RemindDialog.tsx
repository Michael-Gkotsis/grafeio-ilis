// «Θύμισέ μου» (B20): a normal note with a reminder, made from a row of «Λήξεις».
// Purpose: `RemindDialog` shows the ready text, the reminder picker of «Σημειώσεις» with two more quick choices («Τη μέρα της
//   λήξης», «Μια μέρα πριν») and who the note is for; «Φτιάξε υπενθύμιση» runs `addNote` with `rem` and `remAt` (one undo).
// Does NOT: invent a new kind of note or reminder; the note lives in «Σημειώσεις» and on the card of the person.
// Owner layer: renderer/pages/ends. Covering test: test/pe1-ends-screen.test.ts.
import { useState } from 'react';
import { dm } from '../../../../core/lib/dates';
import type { EndRow } from '../../../../core/ends/types';
import { RemPick } from '../../../features/note-compose';
import { useNav, useStore } from '../../../shared/model';
import { Button, Dialog, Why, useToast } from '../../../shared/ui';
import { REMIND_AT, endQuicks, remindStart, remindText } from '../model/view';

/** Asks for the reminder of one row. */
export function RemindDialog({ row, onClose }: { row: EndRow; onClose: () => void }) {
  const { today, run, undoMark } = useStore();
  const nav = useNav();
  const toast = useToast();
  const [text, setText] = useState(() => remindText(row));
  const [rem, setRem] = useState(() => remindStart(row, today));
  const [at, setAt] = useState(REMIND_AT);
  const why = text.trim() ? '' : 'Λείπει: Κείμενο σημείωσης';
  const save = async () => {
    if (why) return;
    const pids = row.who.filter((w) => !w.cadre).map((w) => Number(w.id));
    const cids = row.who.filter((w) => w.cadre).map((w) => String(w.id));
    const note = {
      text: text.trim(),
      ...(pids.length ? { pids } : {}),
      ...(cids.length ? { cids } : {}),
      ...(rem ? { rem, ...(at ? { remAt: at } : {}) } : {}),
    };
    if (!(await run({ t: 'addNote', note }, false))) return;
    onClose();
    toast({
      text: 'Η υπενθύμιση μπήκε στις Σημειώσεις' + (rem ? ' · ' + dm(rem) + (at ? ' ' + at : '') : ''),
      actions: [{ label: 'Άνοιξε', fn: () => nav.go('notes') }, undoMark()],
    });
  };
  return (
    <Dialog
      title="Υπενθύμιση στις Σημειώσεις"
      onClose={onClose}
      footer={
        <>
          <Why text={why} />
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!!why} why={why || undefined} onClick={save}>
            Φτιάξε υπενθύμιση
          </Button>
        </>
      }
    >
      <div className="ends__remind">
        <label className="note-lbl" htmlFor="end-rem-text">
          Κείμενο
        </label>
        <textarea
          id="end-rem-text"
          className="ui-input"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <RemPick id="end-rem" value={rem} onChange={setRem} at={at} onAt={setAt} extra={endQuicks(row, today)} />
        <p className="note">
          Για: {row.whoText ?? row.who.map((w) => w.name).join(', ')}. Φαίνεται στις Σημειώσεις, στο Σήμερα και στην
          καρτέλα του.
        </p>
      </div>
    </Dialog>
  );
}
