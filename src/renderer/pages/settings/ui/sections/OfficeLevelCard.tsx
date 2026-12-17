// Card «Επίπεδο γραφείου»: the level of this office, the office above, the offices below and the reminder days.
// Purpose: `OfficeLevelCard` (Ρυθμίσεις › Μονάδα και έντυπα). Every change goes through `orgSet`, `orgInvite` or
//   `orgOpenInvite` and is saved at once in `data/org.json`. The own office name has a field only for a unit, a brigade
//   or a company with an office above (`needsName`); «Φτιάξε πρόσκληση…» asks it first when it is empty.
// Does NOT: change the «Λειτουργία» (Μονάδα / Κέντρο εκπαίδευσης), which is another setting, or exchange packages
//   (the screen «Ανταλλαγή» does). It draws nothing until the org file is read, so a screen with no provider is as before.
// Owner layer: renderer/pages/settings. Why: Office levels, PR 1.3.
// Covering test: test/levels-screens.test.ts.
import { useState } from 'react';
import { MAX_NAME, hasDesks, hasTree, isMainDesk, levelOfTier, tierOf, tierRow, type OrgFile, type Tier } from '../../../../../core/org';
import { useDeskOpen, useOrg } from '../../../../shared/model';
import { NoAppButton } from '../../../../features/noapp-office';
import { OwnNameDialog } from '../../../../features/org-send';
import { Button, Card, Dialog, Select, useToast } from '../../../../shared/ui';
import {
  TIER_CHOICES,
  aboveText,
  belowTitle,
  defaultInviteTier,
  inviteTierHelp,
  invitePlaceholder,
  inviteTiers,
  needsName,
  remindOf,
  tierRefusal,
} from '../../model/levelView';
import { levelReadOnly } from '../../model/deskView';
import { DeskBlock } from './DeskBlock';

/** The small dialog that asks the name of the new office below. */
function InviteDialog({
  tiers,
  onGo,
  onClose,
}: {
  /** The tiers the new office may have, the next one down first. */
  tiers: Tier[];
  onGo: (name: string, tier: Tier) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [tier, setTier] = useState<Tier>(tiers[0]);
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
          <Button onClick={() => onGo(name.trim(), tier)}>Φτιάξε πρόσκληση</Button>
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
          maxLength={MAX_NAME}
          placeholder={invitePlaceholder(tier)}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onGo(name.trim(), tier);
          }}
        />
        <span className="field__help">{inviteTierHelp(tier)}</span>
      </div>
      {tiers.length > 1 && (
        <div className="field">
          <label className="field__label" htmlFor="ol-tier">
            Τι γραφείο θα είναι
          </label>
          <Select
            id="ol-tier"
            className="ui-select"
            value={tier}
            onChange={(e) => setTier(Number(e.target.value) as Tier)}
          >
            {tiers.map((t) => (
              <option key={t} value={t}>
                {tierRow(t).title}
              </option>
            ))}
          </Select>
        </div>
      )}
    </Dialog>
  );
}

/** The own office name: saved on blur or Enter (main trims it and refuses empty or over `MAX_NAME`). */
function OwnNameField({ org, setOrg, readOnly }: { org: OrgFile; setOrg: (org: OrgFile) => void; readOnly: boolean }) {
  const toast = useToast();
  const [text, setText] = useState<string | null>(null);
  const save = async (value: string) => {
    if (value.trim() === org.self.name) return setText(null);
    const r = await window.api.orgSet({ name: value });
    // The typed text stays until main answers, so the old name does not flash; a refused name stays to be fixed.
    if (r.ok) {
      setOrg(r.org);
      setText(null);
    } else toast({ tone: 'bad', text: r.error });
  };
  return (
    <div className="field">
      <label className="field__label" htmlFor="ol-self-name">
        Όνομα του γραφείου σου
      </label>
      <input
        id="ol-self-name"
        className="ui-input"
        maxLength={MAX_NAME}
        placeholder="π.χ. 2ος Λόχος ή 1ο Τάγμα"
        readOnly={readOnly}
        value={text ?? org.self.name}
        onChange={(e) => setText(e.target.value)}
        onBlur={(e) => save(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
      <span className="field__help">Το βλέπουν τα γραφεία πάνω και κάτω από εσένα.</span>
    </div>
  );
}

/** «Φτιάξε πρόσκληση…»; L6.3: with a level, an office above or an office below it has «+ Γραφείο χωρίς εφαρμογή…» next to it (a company alone sees the card as before). */
function InviteActs({ showNoApp, onInvite }: { showNoApp: boolean; onInvite: () => void }) {
  const invite = (
    <Button size="sm" variant="outline" onClick={onInvite}>
      Φτιάξε πρόσκληση…
    </Button>
  );
  if (!showNoApp) return invite;
  return (
    <span className="ol__acts">
      {invite}
      <NoAppButton NameAsk={OwnNameDialog} />
    </span>
  );
}

/** The card, or nothing until the org file is read. */
export function OfficeLevelCard() {
  const { org, setOrg } = useOrg();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [naming, setNaming] = useState(false);
  const [days, setDays] = useState<string | null>(null);
  const deskOpen = useDeskOpen();
  if (!org) return null;
  const tier = tierOf(org.self);
  const main = isMainDesk(org);
  const tiersBelow = inviteTiers(org);
  const below = defaultInviteTier(org);
  const failed = (error: string) => toast({ tone: 'bad', text: error });
  const setTier = async (to: Tier) => {
    if (to === tier) return;
    const why = tierRefusal(org, to);
    if (why) return failed(why);
    const r = await window.api.orgSet({ tier: to });
    if (r.ok) {
      setOrg(r.org);
      toast({ tone: 'ok', text: 'Το επίπεδο του γραφείου είναι τώρα: ' + tierRow(to).title });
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
  const makeInvite = async (name: string, to: Tier) => {
    setAsking(false);
    const r = await window.api.orgInvite(name, levelOfTier(to) ?? 'company', to);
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
          {TIER_CHOICES.map((c) => (
            <button
              key={c.tier}
              type="button"
              className="ol__tile"
              aria-pressed={tier === c.tier}
              disabled={!main}
              onClick={() => setTier(c.tier)}
            >
              <b>{c.title}</b>
              <small>{c.help}</small>
            </button>
          ))}
        </div>
        <p className="field__help">
          Η «Λειτουργία» (Μονάδα / Κέντρο εκπαίδευσης) είναι άλλη ρύθμιση και μένει όπως είναι.
        </p>
        {!main && <p className="field__help">{levelReadOnly(org)}</p>}
        {needsName(org) && <OwnNameField org={org} setOrg={setOrg} readOnly={!main} />}
        <div className="ol__box">
          <div>
            <b>Πάνω από εσένα</b>
            <span className="ol__val">{aboveText(org)}</span>
          </div>
          {main && (
            <span className="ol__acts">
              <Button size="sm" variant="outline" onClick={openInvite}>
                Άνοιξε πρόσκληση…
              </Button>
              {!hasDesks(org) && !hasTree(org) && (
                <Button size="sm" variant="outline" onClick={deskOpen.open}>
                  Άνοιξε πρόσκληση γραφείου (.gid)…
                </Button>
              )}
            </span>
          )}
        </div>
        <div className="ol__box">
          <div>
            <b>{belowTitle(org)}</b>
            <span className="ol__val">
              {org.children.length
                ? org.children.map((c) => (c.name || 'Γραφείο χωρίς όνομα') + (c.noApp ? ' (χωρίς εφαρμογή)' : '')).join(', ')
                : below
                  ? 'Κανένα ακόμα'
                  : 'Αυτό το επίπεδο δεν έχει γραφεία από κάτω.'}
            </span>
          </div>
          {below && main && (
            <InviteActs
              showNoApp={org.self.level !== 'company' || !!org.parent || org.children.length > 0}
              onInvite={() => (org.self.name ? setAsking(true) : setNaming(true))}
            />
          )}
        </div>
        <DeskBlock org={org} setOrg={setOrg} />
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
      {deskOpen.dialog}
      {naming && (
        <OwnNameDialog
          onSaved={() => {
            setNaming(false);
            setAsking(true);
          }}
          onClose={() => setNaming(false)}
        />
      )}
      {asking && below && <InviteDialog tiers={tiersBelow} onGo={makeInvite} onClose={() => setAsking(false)} />}
    </Card>
  );
}
