// Card «Επίπεδο γραφείου»: the level of this office, the office above, the offices below and the reminder days.
// Purpose: `OfficeLevelCard` (Ρυθμίσεις › Μονάδα και έντυπα). Every change goes through `orgSet`, `orgInvite` or
//   `orgOpenInvite` and is saved at once in `data/org.json`.
// Does NOT: change the «Λειτουργία» (Μονάδα / Κέντρο εκπαίδευσης), which is another setting, or exchange packages
//   (the screen «Ανταλλαγή» does). It draws nothing until the org file is read, so a screen with no provider is as before.
// Owner layer: renderer/pages/settings. Why: Office levels, PR 1.3.
// Covering test: test/levels-screens.test.ts.
import { useState } from 'react';
import type { OrgLevel } from '../../../../../core/org';
import { useOrg } from '../../../../shared/model';
import { Button, Card, Dialog, useToast } from '../../../../shared/ui';
import {
  LEVEL_CHOICES,
  aboveText,
  belowLevel,
  belowTitle,
  inviteHelp,
  levelRefusal,
  remindOf,
} from '../../model/levelView';

/** The small dialog that asks the name of the new office below. */
function InviteDialog({
  level,
  onGo,
  onClose,
}: {
  level: OrgLevel;
  onGo: (name: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  return (
    <Dialog
      title="Φτιάξε πρόσκληση"
      description="Η πρόσκληση είναι ένα αρχείο. Το δίνεις στο γραφείο που είναι κάτω από εσένα και το ανοίγει εκείνο."
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={() => onGo(name.trim())}>Φτιάξε πρόσκληση</Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="ol-name">
          Όνομα του γραφείου
        </label>
        <input
          id="ol-name"
          className="ui-input"
          data-autofocus=""
          maxLength={80}
          placeholder="π.χ. 2ος Λόχος"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onGo(name.trim());
          }}
        />
        <span className="field__help">{inviteHelp(level)}</span>
      </div>
    </Dialog>
  );
}

/** The card, or nothing until the org file is read. */
export function OfficeLevelCard() {
  const { org, setOrg } = useOrg();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [days, setDays] = useState<string | null>(null);
  if (!org) return null;
  const level = org.self.level;
  const below = belowLevel(level);
  const failed = (error: string) => toast({ tone: 'bad', text: error });
  const setLevel = async (to: OrgLevel) => {
    if (to === level) return;
    const why = levelRefusal(org, to);
    if (why) return failed(why);
    const r = await window.api.orgSet({ level: to });
    if (r.ok) {
      setOrg(r.org);
      toast({
        tone: 'ok',
        text: 'Το επίπεδο του γραφείου είναι τώρα: ' + (LEVEL_CHOICES.find((c) => c.level === to)?.title ?? to),
      });
    } else failed(r.error);
  };
  const setRemind = async (text: string) => {
    const n = remindOf(text);
    setDays(null);
    if (n === null) return failed('Οι μέρες υπενθύμισης είναι από 1 ως 30.');
    if (n === org.remindDays) return;
    const r = await window.api.orgSet({ remindDays: n });
    if (r.ok) setOrg(r.org);
    else failed(r.error);
  };
  const openInvite = async () => {
    const r = await window.api.orgOpenInvite();
    if (!r) return;
    if (!r.ok) return failed(r.error);
    setOrg(r.org);
    toast({ tone: 'ok', text: 'Η πρόσκληση άνοιξε. Πάνω από εσένα είναι: ' + aboveText(r.org) });
  };
  const makeInvite = async (name: string) => {
    if (!below) return;
    setAsking(false);
    const r = await window.api.orgInvite(name, below);
    if (!r) return;
    if (!r.ok) return failed(r.error);
    setOrg(r.org);
    toast({ tone: 'ok', text: 'Η πρόσκληση για «' + name + '» γράφτηκε. Δώσ’ την στο γραφείο να την ανοίξει.' });
  };
  return (
    <Card title="Επίπεδο γραφείου">
      <div className="ol" id="st-level">
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would bring a border and legend styling */}
        <div className="ol__tiles" role="group" aria-label="Επίπεδο γραφείου">
          {LEVEL_CHOICES.map((c) => (
            <button
              key={c.level}
              type="button"
              className="ol__tile"
              aria-pressed={level === c.level}
              onClick={() => setLevel(c.level)}
            >
              <b>{c.title}</b>
              <small>{c.help}</small>
            </button>
          ))}
        </div>
        <p className="field__help">
          Η «Λειτουργία» (Μονάδα / Κέντρο εκπαίδευσης) είναι άλλη ρύθμιση και μένει όπως είναι.
        </p>
        <div className="ol__box">
          <div>
            <b>Πάνω από εσένα</b>
            <span className="ol__val">{aboveText(org)}</span>
          </div>
          <Button size="sm" variant="outline" onClick={openInvite}>
            Άνοιξε πρόσκληση…
          </Button>
        </div>
        <div className="ol__box">
          <div>
            <b>{belowTitle(org)}</b>
            <span className="ol__val">
              {org.children.length
                ? org.children.map((c) => c.name || 'Γραφείο χωρίς όνομα').join(', ')
                : below
                  ? 'Κανένα ακόμα'
                  : 'Για γραφεία από κάτω διάλεξε Μονάδα ή Ταξιαρχία.'}
            </span>
          </div>
          {below && (
            <Button size="sm" variant="outline" onClick={() => setAsking(true)}>
              Φτιάξε πρόσκληση…
            </Button>
          )}
        </div>
        <div className="field-row ol__remind">
          <label htmlFor="ol-days">Υπενθύμιση ανταλλαγής μετά από</label>
          <input
            id="ol-days"
            className="ui-input ol__days"
            type="number"
            min={1}
            max={30}
            value={days ?? String(org.remindDays)}
            onChange={(e) => setDays(e.target.value)}
            onBlur={(e) => setRemind(e.target.value)}
          />
          <span>μέρες</span>
        </div>
      </div>
      {asking && below && <InviteDialog level={level} onGo={makeInvite} onClose={() => setAsking(false)} />}
    </Card>
  );
}
