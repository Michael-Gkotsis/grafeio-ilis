// The panel of one column of the unit's template: what it counts, and how to create what is missing.
//
// Purpose: `ColPanel` shows the answer of the engine for the selected column and lets the user pick what it counts
//   (a state, a calculated number, the people of some posts), leave it alone, or create a new state / a hand-written field.
// Does NOT: save anything (the dialog saves the choices) or change the file.
// Owner layer: renderer/features/tpl-map. Imports shared/ui and core only.
// Why: ported from main (#349–#351, src/renderer/screens/tplMap.ts). A column that is not understood is never written.
// Covering test: test/tpl-map-screen.test.ts.
import { useEffect, useState } from 'react';
import { phraseKey } from '../../../../core/excel-in/lexicon';
import {
  MANUAL_KEYS,
  choiceValue,
  effectiveChoices,
  stateLabel,
  valueChoice,
  type ColChoice,
  type ColView,
  type TplCreate,
} from '../../../../core/excel-in/tplMap';
import { HK } from '../../../../core/model/unit';
import { Alert, Badge, Button, Select } from '../../../shared/ui';
import { colNow } from '../model/tplNow';
import type { PanelProps } from './panelProps';

const MANUAL_SET = new Set(MANUAL_KEYS);

/** What the other columns count already: `state:xx` / `calc:xx` → the name of that column (a state counts only once). */
function takenBy(model: PanelProps['model'], ch: PanelProps['ch'], self: number): Map<string, string> {
  const others = new Map<string, string>();
  for (const [c, x] of Object.entries(effectiveChoices(model, ch))) {
    if (Number(c) === self) continue;
    const name = model.cols.find((y) => y.c === Number(c))?.text || '';
    if (x.k === 'keys') for (const k of x.keys) others.set('state:' + k, name);
    else if (x.k === 'calc') others.set('calc:' + x.what, name);
  }
  return others;
}

/** The pick of the column of the app a new state counts in. */
function StatusCreate({
  v,
  free,
  keyV,
  setKey,
  onDone,
}: {
  v: ColView;
  free: string[];
  keyV: string;
  setKey: (k: string) => void;
  onDone: (k: string) => void;
}) {
  return (
    <div className="tm__mini">
      <p className="tm__help">
        Η κατάσταση «{v.text}» μπαίνει στις καταστάσεις της εφαρμογής (Λίστες › Είδη άδειας). Διάλεξε σε ποια στήλη της
        εφαρμογής μετράει.
      </p>
      <Select
        className="ui-input"
        aria-label="Στήλη της εφαρμογής"
        value={keyV}
        onChange={(e) => setKey(e.target.value)}
      >
        {free.map((k) => (
          <option key={k} value={k}>
            {stateLabel(k)}
          </option>
        ))}
      </Select>
      <Button disabled={!keyV} why="Διάλεξε στήλη" onClick={() => onDone(keyV)}>
        Δημιουργία
      </Button>
    </div>
  );
}

/** The pick of a field the user writes by hand every day. */
function ManualCreate({
  free,
  keyV,
  setKey,
  onDone,
}: {
  free: string[];
  keyV: string;
  setKey: (k: string) => void;
  onDone: (k: string) => void;
}) {
  return (
    <div className="tm__mini">
      <p className="tm__help">
        Τον αριθμό τον γράφεις κάθε μέρα στην οθόνη {HK()} › «Συμπληρώνεις εσύ». Διάλεξε ποιο από τα πεδία που γράφονται
        με το χέρι θα χρησιμοποιηθεί.
      </p>
      {free.length ? (
        <>
          <Select className="ui-input" aria-label="Πεδίο" value={keyV} onChange={(e) => setKey(e.target.value)}>
            {free.map((k) => (
              <option key={k} value={k}>
                {stateLabel(k)}
              </option>
            ))}
          </Select>
          <Button disabled={!keyV} why="Διάλεξε πεδίο" onClick={() => onDone(keyV)}>
            Δημιουργία
          </Button>
        </>
      ) : (
        <span className="field__help">Όλα τα πεδία που γράφονται με το χέρι χρησιμοποιούνται ήδη.</span>
      )}
    </div>
  );
}

/** The «Δημιουργία» block of a column: a new state, a field the user writes every day, a group of posts. */
function CreateBlock({ v, free, pick, setCol, setCreate, made }: ColCreateProps) {
  const [mode, setMode] = useState('');
  const [key, setKey] = useState('');
  useEffect(() => {
    setMode('');
    setKey('');
  }, [v.c]);
  const freeManual = free.filter((k) => MANUAL_SET.has(k));
  const toggle = (m: string, first: string | undefined) => {
    setMode(mode === m ? '' : m);
    setKey(first || '');
  };
  return (
    <div className="tm__new">
      <h3>Δημιουργία</h3>
      <div className="tm__acts">
        <Button size="sm" variant="outline" onClick={() => toggle('status', free[0])}>
          Νέα κατάσταση «{v.text}»
        </Button>
        <Button size="sm" variant="outline" onClick={() => toggle('manual', freeManual[0])}>
          Στήλη που τη γράφω εγώ κάθε μέρα
        </Button>
        <Button size="sm" variant="outline" onClick={() => pick('post')}>
          Ομάδα πόστων
        </Button>
      </div>
      {mode === 'status' && (
        <StatusCreate
          v={v}
          free={free}
          keyV={key}
          setKey={setKey}
          onDone={(k) => {
            setCreate('c:' + v.c, { k: 'leaveKind', name: v.text, col: k });
            setCol(v.c, { k: 'keys', keys: [k] });
            setMode('');
          }}
        />
      )}
      {mode === 'manual' && (
        <ManualCreate
          free={freeManual}
          keyV={key}
          setKey={setKey}
          onDone={(k) => {
            setCreate('c:' + v.c, null);
            setCol(v.c, { k: 'keys', keys: [k] });
            setMode('');
          }}
        />
      )}
      {made && (
        <p className="tm__help">
          Θα δημιουργηθεί η κατάσταση «{made.name}» στη στήλη «{'col' in made ? stateLabel(made.col) : ''}».
        </p>
      )}
    </div>
  );
}

/** Props of `CreateBlock`. */
interface ColCreateProps {
  v: ColView;
  free: string[];
  pick: (value: string) => void;
  setCol: PanelProps['setCol'];
  setCreate: PanelProps['setCreate'];
  made: TplCreate | undefined;
}

/** The posts to count: a check box for every post of the people. */
function PostsField({
  model,
  v,
  posts,
  setCol,
}: {
  model: PanelProps['model'];
  v: ColView;
  posts: string[];
  setCol: PanelProps['setCol'];
}) {
  return (
    <div className="field">
      <span className="field__label">Ποια πόστα</span>
      {model.posts.length ? (
        <div className="tm__checks">
          {model.posts.map((p) => (
            <label key={p} className="tm__check">
              <input
                type="checkbox"
                className="ui-check"
                checked={posts.some((x) => phraseKey(x) === phraseKey(p))}
                onChange={(e) =>
                  setCol(v.c, {
                    k: 'post',
                    posts: e.target.checked ? [...posts, p] : posts.filter((x) => phraseKey(x) !== phraseKey(p)),
                  })
                }
              />
              <span>{p}</span>
            </label>
          ))}
        </div>
      ) : (
        <span className="field__help">
          Δεν υπάρχουν πόστα στο Δυναμολόγιο. Γράψε πρώτα το πόστο των ατόμων στην καρτέλα τους.
        </span>
      )}
      <span className="field__help">
        Μετράει όσους έχουν αυτά τα πόστα και είναι παρόντες (όχι σε άδεια ή απουσία).
      </span>
    </div>
  );
}

/** What the engine thinks of the column, in words. */
function Help({ v, cur, to }: { v: ColView; cur: ColChoice | undefined; to: string }) {
  if (cur) return null;
  if (v.state === 'suggest')
    return (
      <p className="tm__help">
        Η εφαρμογή νομίζει ότι η στήλη μετράει: <b>{v.suggestText}</b>. Αν είναι σωστό, πάτα «Σωστό». Αλλιώς διάλεξε από
        τη λίστα.
      </p>
    );
  if (v.state === 'unknown')
    return (
      <p className="tm__help">
        {v.why && !/^(η έννοια|μόνο πρόταση|στήλη «)/.test(v.why)
          ? v.why
          : 'Η εφαρμογή δεν ξέρει τι μετράει αυτή η στήλη. Διάλεξε από τη λίστα, ή φτιάξε κάτι νέο παρακάτω. Όσο μένει άγνωστη, δεν γράφεται τίποτα σε αυτή.'}
      </p>
    );
  if (v.state === 'sure')
    return <p className="tm__help">Η εφαρμογή το κατάλαβε μόνη της: {to}. Αν δεν είναι σωστό, άλλαξέ το εδώ.</p>;
  return null;
}

/** The «Τι σημαίνει» menu of a column: what the column counts, with the choices other columns took switched off. */
function WhatSelect({
  model,
  val,
  others,
  pick,
}: {
  model: PanelProps['model'];
  val: string;
  others: Map<string, string>;
  pick: (value: string) => void;
}) {
  const groups = [...new Set(model.colOptions.map((o) => o.group))];
  return (
    <div className="field">
      <label className="field__label" htmlFor="tm-what">
        Τι σημαίνει (τι μετράει η στήλη)
      </label>
      <Select id="tm-what" className="ui-input" value={val} onChange={(e) => pick(e.target.value)}>
        <option value="">Διάλεξε…</option>
        {groups.map((g) => (
          <optgroup key={g} label={g}>
            {model.colOptions
              .filter((o) => o.group === g)
              .map((o) => (
                <option key={o.value} value={o.value} disabled={others.has(o.value)}>
                  {o.label}
                  {others.has(o.value) ? ' (τη μετρά ήδη η στήλη «' + others.get(o.value) + '»)' : ''}
                </option>
              ))}
          </optgroup>
        ))}
        <optgroup label="Άλλο">
          <option value="post">Όσους έχουν πόστο…</option>
          <option value="ignore">Την αφήνω όπως είναι (δεν γράφεται)</option>
        </optgroup>
      </Select>
    </div>
  );
}

/** The panel of the selected column. */
export function ColPanel({
  model,
  v,
  ch,
  setCol,
  setCreate,
  dups,
  creates,
}: PanelProps & { v: ColView; dups: { what: string; cols: number[] }[] }) {
  const cur: ColChoice | undefined = ch.cols[v.c];
  const now = colNow(v, ch);
  const others = takenBy(model, ch, v.c);
  const val = cur ? choiceValue(cur) : v.state === 'sure' ? v.value : '';
  const free = model.freeKeys.filter((k) => !others.has('state:' + k));
  const pick = (value: string) => {
    if (!value) return setCol(v.c, null);
    if (value === 'ignore') return setCol(v.c, { k: 'ignore' });
    if (value === 'post') return setCol(v.c, { k: 'post', posts: v.posts || [] });
    const x = valueChoice(value);
    if (x) setCol(v.c, x);
  };
  const posts: string[] = cur?.k === 'post' ? cur.posts : v.posts || [];
  const dup = dups.find((d) => d.cols.includes(v.c));
  return (
    <section className="ui-card tm__panel">
      <div className="ui-card__head">
        <h2>Στήλη «{v.text}»</h2>
        <Badge tone={now.badge.tone}>{now.badge.label}</Badge>
      </div>
      <div className="ui-card__body tm__body">
        <Help v={v} cur={cur} to={now.to} />
        <WhatSelect model={model} val={val} others={others} pick={pick} />
        {cur?.k === 'keys' && cur.keys.length > 1 && (
          <p className="tm__help">Μετράει μαζί: {cur.keys.map(stateLabel).join(' + ')}</p>
        )}
        {val === 'post' && <PostsField model={model} v={v} posts={posts} setCol={setCol} />}
        {dup && (
          <Alert tone="bad">
            <span>Δύο στήλες δεν μπορούν να μετρούν το ίδιο: «{dup.what}». Άλλαξε μία από τις δύο.</span>
          </Alert>
        )}
        <div className="tm__acts">
          {v.state === 'suggest' && !cur && <Button onClick={() => pick(v.suggest)}>Σωστό</Button>}
          {!!cur && (
            <Button variant="outline" onClick={() => setCol(v.c, null)}>
              Άκυρο, όπως το κατάλαβε η εφαρμογή
            </Button>
          )}
          {(!cur || cur.k !== 'ignore') && (
            <Button variant="ghost" onClick={() => pick('ignore')}>
              Αγνόησε
            </Button>
          )}
        </div>
        {(v.state !== 'sure' || cur) && (
          <CreateBlock v={v} free={free} pick={pick} setCol={setCol} setCreate={setCreate} made={creates['c:' + v.c]} />
        )}
      </div>
    </section>
  );
}
