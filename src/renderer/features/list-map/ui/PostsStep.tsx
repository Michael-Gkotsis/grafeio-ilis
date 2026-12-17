// The «Θέσεις» step of the service list of another unit: every block of the file and the service of the app it is.
//
// Purpose: `PostsStep` lists the blocks that need a look first and the ready ones below; `BlockRow` is one block with its
//   list of services, the badge, «Σωστό», «Δημιουργία…» (a new service) and «Αγνόησε».
// Does NOT: hold the choices (`useListMap` does) or write anything.
// Owner layer: renderer/features/list-map. Imports shared/ui and core only.
// Why: ported from main (#371, src/renderer/screens/listMap.ts).
// Covering test: test/unit-lists.test.ts (the model); the dialog is driven by hand.
import { useState } from 'react';
import type { ListModel, SvcBlockView } from '../../../../core/excel-in/listMap';
import { Alert, Badge, Button, Select, type ValueEvent } from '../../../shared/ui';
import type { ListAdd } from '../../../../core/model/tplStore';
import { TONE, nowOf, showOf, type Edits } from '../model/listNow';
import { AddsPanel } from './AddsPanel';
import { StatesBox } from './StatesBox';
import { readMultiBlock, statesOfBlock } from '../../../../core/excel-in/listMultiValue';
import { shortState } from '../../../../core/excel-in/cellMapMulti';

/** Props of `PostsStep`. */
export interface PostsStepProps {
  model: ListModel;
  e: Edits;
  setPost(b: SvcBlockView, v: string): void;
  setCreate(b: SvcBlockView, name: string): void;
  setShow(b: SvcBlockView, v: '' | 'keep' | 'remove'): void;
  addSvc(a: ListAdd): void;
  dropAdd(value: string): void;
  skipSvc(value: string): void;
}
interface RowProps extends PostsStepProps {
  b: SvcBlockView;
}

/** The mini form that makes a new service of the app from a block of the file. */
function NewService({ b, onMake }: { b: SvcBlockView; onMake(name: string): void }) {
  const [name, setName] = useState(b.label.replace(/\s+/g, ' '));
  return (
    <div className="tm__mini">
      <p className="tm__help">
        Νέα υπηρεσία στις Ρυθμίσεις (ανενεργή μέχρι να τη ρυθμίσεις, με δική της στήλη στις δυνατότητες υπηρεσιών):
      </p>
      <input
        className="ui-input"
        aria-label="Όνομα υπηρεσίας"
        value={name}
        onChange={(ev) => setName(ev.target.value)}
      />
      <Button disabled={!name.trim()} why="Γράψε ένα όνομα" onClick={() => onMake(name.trim().replace(/\s+/g, ' '))}>
        Δημιουργία
      </Button>
    </div>
  );
}

/** What happens to the block in the form that comes out: it shows and is filled, it only shows, or it is deleted. */
function ShowSelect({ b, e, setShow }: Pick<RowProps, 'b' | 'e' | 'setShow'>) {
  return (
    <div className="tm__acts" style={{ margin: '0 12px 6px', alignItems: 'center' }}>
      <label className="muted" htmlFor={'sh-' + b.labelKey}>
        <small>Στο έντυπο που βγαίνει:</small>
      </label>
      <Select
        id={'sh-' + b.labelKey}
        className="ui-input"
        style={{ maxWidth: '260px' }}
        value={showOf(b, e)}
        onChange={(ev: ValueEvent) => setShow(b, ev.target.value as '' | 'keep' | 'remove')}
      >
        <option value="">Φαίνεται και γεμίζει</option>
        <option value="keep">Φαίνεται, δεν γεμίζει (ανενεργό)</option>
        <option value="remove">Δεν υπάρχει στο έντυπο (σβήνεται)</option>
      </Select>
    </div>
  );
}

/** One block of the file: the service it is, the badge and the buttons. */
function BlockRow({ b, model, e, setPost, setCreate, setShow }: RowProps) {
  const [open, setOpen] = useState(false);
  const now = nowOf(b, e);
  const badge = TONE[now.state] || TONE.unknown;
  const made = e.creates[b.labelKey];
  const options = model.svc?.options ?? [];
  const groups = [...new Set(options.map((o) => o.group))];
  return (
    <div className="tm__word">
      <div className="tm__wgrid">
        <span>
          <b>{b.label}</b>{' '}
          <small className="muted">
            {b.rows} {b.rows === 1 ? 'γραμμή' : 'γραμμές'} · {b.groups} {b.groups === 1 ? 'νούμερο' : 'νούμερα'}
          </small>
        </span>
        <Select
          className="ui-input"
          aria-label={'Τι είναι η θέση ' + b.label}
          value={made ? '' : now.value}
          onChange={(ev: ValueEvent) => setPost(b, ev.target.value)}
        >
          <option value="">{made ? 'Νέα υπηρεσία: ' + made : 'Διάλεξε…'}</option>
          {readMultiBlock(now.value) && (
            <option value={now.value}>Καταστάσεις: {statesOfBlock(now.value).map(shortState).join(' + ')}</option>
          )}
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {options
                .filter((o) => o.group === g)
                .map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
            </optgroup>
          ))}
          <option value="ignore">Δεν είναι υπηρεσία της εφαρμογής (αγνόησέ το)</option>
        </Select>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>
      {!made && statesOfBlock(now.value).length > 0 && (
        <StatesBox value={now.value} lines={b.rows} onValue={(v) => setPost(b, v)} />
      )}
      <ShowSelect b={b} e={e} setShow={setShow} />
      {b.why && (now.state === 'suggest' || now.state === 'unknown') && (
        <div className="tm__acts" style={{ margin: '0 12px 6px' }}>
          <small className="muted">{b.why}</small>
        </div>
      )}
      {now.state !== 'sure' && now.state !== 'mine' && (
        <div className="tm__acts" style={{ margin: '0 12px 8px' }}>
          {b.value && now.state === 'suggest' && (
            <Button size="sm" onClick={() => setPost(b, b.value)}>
              Σωστό: {b.suggestLabel}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setOpen(!open)}>
            Δημιουργία…
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPost(b, 'ignore')}>
            Αγνόησε
          </Button>
        </div>
      )}
      {open && (
        <NewService
          b={b}
          onMake={(name) => {
            setCreate(b, name);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

/** One card of blocks (the ones to look at, or the ready ones). */
function Part({ title, list, p }: { title: string; list: SvcBlockView[]; p: PostsStepProps }) {
  if (!list.length) return null;
  return (
    <section className="ui-card">
      <div className="ui-card__head">
        <h2>
          {title} ({list.length})
        </h2>
      </div>
      <div className="tm__wgrid tm__wgrid--head">
        <span>Η θέση του αρχείου</span>
        <span>Τι είναι στην εφαρμογή</span>
        <span />
      </div>
      {list.map((b) => (
        <BlockRow key={b.labelKey} b={b} {...p} />
      ))}
    </section>
  );
}

/** The step. */
export function PostsStep(p: PostsStepProps) {
  const blocks = p.model.svc?.blocks ?? [];
  const need = blocks.filter((b) => ['suggest', 'unknown'].includes(nowOf(b, p.e).state));
  const done = blocks.filter((b) => !need.includes(b));
  return (
    <div className="tm">
      <div className="tm__note">
        <Alert tone="info">
          <span>
            Η εφαρμογή γράφει βαθμό και ονοματεπώνυμο μόνο στις θέσεις που ξέρει τι είναι. Στο αρχείο σου δεν αλλάζει
            τίποτα άλλο: ούτε τύποι, ούτε δικά σου κείμενα, ούτε οι ώρες.
          </span>
        </Alert>
      </div>
      <Part title="Να τις δεις" list={need} p={p} />
      <Part title="Έτοιμες" list={done} p={p} />
      <AddsPanel model={p.model} e={p.e} addSvc={p.addSvc} dropAdd={p.dropAdd} skipSvc={p.skipSvc} />
      {!blocks.length && <p className="note">Δεν βρέθηκαν θέσεις κάτω από την επικεφαλίδα.</p>}
    </div>
  );
}
