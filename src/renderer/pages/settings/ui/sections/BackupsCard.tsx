// «Ρυθμίσεις › Αντίγραφα ασφαλείας» card: the USB copy, the list of backups and the restore question (features/restore-backup).
// Purpose: `BackupsCard` (research §4.2): before a restore the current database is kept as a backup.
// Does NOT: hold state (model/useBackups.ts) or the texts (model/backupsView.ts).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/settings.ts (Phase 6, S4); the markup, keys
//   and
//   text nodes are exactly what the htm version rendered. The list and the dialog are plain functions.
// Covering test: test/screens-settings-guide.test.ts, test/settings-backups-view.test.ts.
import { USB_DAYS } from '../../../../../shared/reminders';
import { RestoreDialog, backupWhen, plainLabel } from '../../../../features/restore-backup';
import { Button, Card } from '../../../../shared/ui';
import {
  AUTO_NOTE,
  USB_LEAD,
  lastUsbClass,
  lastUsbText,
  shownBackups,
  sizeKb,
} from '../../model/backupsView';
import { useBackups } from '../../model/useBackups';

type BackupsModel = ReturnType<typeof useBackups>;

/** The backups, newest first, or the loading and empty texts. */
function backupList(m: BackupsModel) {
  const { list, restore } = m;
  if (!list) return 'Φόρτωση…';
  if (!list.length) return <p className="note">Δεν υπάρχει ακόμα αντίγραφο. Το πρώτο κρατιέται αυτόματα σήμερα.</p>;
  return (
    <ul className="hist">
      {shownBackups(list).map((b) => (
        <li key={b.name}>
          <span className="nw">{backupWhen(b)}</span> {plainLabel(b.label)}{' '}
          <span className="muted">{sizeKb(b)} KB</span>{' '}
          <Button size="sm" variant="outline" onClick={() => restore.ask(b)}>
            Επαναφορά
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** «Αντίγραφα ασφαλείας». */
export function BackupsCard() {
  const m = useBackups();
  const { boot, today, copyToUsb, restore } = m;
  return (
    <Card title="Αντίγραφα ασφαλείας">
      <p style={{ marginTop: 0 }}>
        {AUTO_NOTE}
        <b>αντίγραφο σε USB</b>
        {' κάθε '}
        {USB_DAYS}
        {USB_LEAD}
        <b className={lastUsbClass(boot.lastUsb, today)}>{lastUsbText(boot.lastUsb)}</b>.
      </p>
      <div className="toolbar">
        <Button onClick={copyToUsb}>Αντίγραφο σε USB…</Button>
        <Button
          variant="outline"
          onClick={restore.bring}
          data-tip="Για καινούργιο PC ή αν χάλασε η βάση: διάλεξε ένα ilh_….db από το USB και μετά «Επαναφορά»"
        >
          Φέρε αντίγραφο από USB…
        </Button>
        <Button variant="ghost" onClick={() => window.api.openFolder('backups')}>
          Άνοιξε τον φάκελο
        </Button>
      </div>
      {backupList(m)}
      <RestoreDialog m={restore} />
    </Card>
  );
}
