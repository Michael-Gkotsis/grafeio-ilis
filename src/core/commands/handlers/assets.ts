// Handlers: the register of weapons and material (save, delete, maintenance, state, holder, removal).
//
// Purpose: the handlers of `saveAsset`, `deleteAsset`, `assetMaint`, `assetState`, `assetHolder` and `assetGone`.
// Does NOT: the vehicle commands (assetsVeh.ts) or the checks of the screen.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/assets and core/model.
// Why: ported from main (#346–#348). The main weapon of a person stays in the people list (Person.weapon), so a charge
//   goes through the same commands as the screen «Οπλισμός» (`setWeapons`): one holder, not two truths.
// Covering test: test/assets.test.ts.
import {
  assetCfgOf,
  catOf,
  cleanAsset,
  doMaint,
  holderText,
  primaryWeapons,
  sameHolder,
  STATE_TXT,
} from '../../assets/assets';
import { doVehMaint, withKm } from '../../assets/vehicles';
import { normGreek } from '../../lib/text';
import type { Asset, AssetEvent } from '../../model/assets';
import type { AppState } from '../../model/state';
import { normPos, normRack, normWeapon, weaponKey } from '../../weapons/weaponKeys';
import { run } from '../run';
import type { CommandOf, Ctx, Result } from '../types';
import { assetEvent, assetLabel, assetTarget, putAsset } from './assetsKit';
import { renameWeaponTypeList } from './typeLists';

/** Handler of `renameAssetType`: the type in the category and in every record that has it (a main weapon too), one undo. */
export function handleRenameAssetType(s: AppState, c: CommandOf<'renameAssetType'>): Result {
  const one = (v: unknown) =>
    String(v ?? '')
      .replace(/\s+/g, ' ')
      .trim();
  const to = one(c.to);
  const from = one(c.from);
  if (!to) throw new Error('Γράψε το νέο όνομα του τύπου');
  const cfg = assetCfgOf(s.settings);
  const cat = catOf(cfg, c.cat);
  if (!cat) throw new Error('Δεν βρέθηκε η κατηγορία');
  const fk = normGreek(from);
  const i = cat.types.findIndex((x) => normGreek(x) === fk);
  if (i < 0) throw new Error('Δεν βρέθηκε ο τύπος «' + from + '»');
  if (normGreek(to) !== fk && cat.types.some((x) => normGreek(x) === normGreek(to)))
    throw new Error('Υπάρχει ήδη ο τύπος «' + to + '» στην κατηγορία');
  const cats = cfg.cats.map((x) => (x === cat ? { ...x, types: x.types.map((t, j) => (j === i ? to : t)) } : x));
  let n = 0;
  const assets = (s.assets || []).map((a) =>
    a.cat === cat.id && normGreek(a.type) === fk && a.type !== to ? (n++, { ...a, type: to }) : a,
  );
  // the main weapon of people and cadre (the virtual rows of the register): weapons only, the type in capitals as `setWeapons` writes it
  const up = to.toUpperCase();
  const hit = (x: { wtype?: string }) => cat.kind === 'weapon' && normGreek(x.wtype) === fk && x.wtype !== up;
  const people = s.people.map((p) => (hit(p) ? (n++, { ...p, wtype: up }) : p));
  const cadreList = s.cadreList.map((p) => (hit(p) ? (n++, { ...p, wtype: up }) : p));
  // the list «Τύποι όπλων»: else the old type comes back as an automatic category and stays in the drop-downs
  const lists = cat.kind === 'weapon' ? renameWeaponTypeList(s.settings.lists, from, to) : s.settings.lists;
  return {
    state: {
      ...s,
      settings: {
        ...s.settings,
        ...(lists !== s.settings.lists ? { lists } : {}),
        assets: { ...s.settings.assets, cats },
      },
      assets: s.assets ? assets : s.assets,
      people,
      cadreList,
    },
    text:
      'Μητρώο: ο τύπος «' +
      from +
      '» της κατηγορίας ' +
      cat.name +
      ' έγινε «' +
      to +
      '»' +
      (n ? ' (' + n + ' εγγραφές)' : ''),
    files: [],
  };
}

/** Handler of `deleteAsset`: the record and its history go. */
export function handleDeleteAsset(s: AppState, c: CommandOf<'deleteAsset'>): Result {
  const a = (s.assets || []).find((x) => x.id === c.id);
  if (!a) throw new Error('Δεν βρέθηκε η εγγραφή');
  return {
    state: {
      ...s,
      assets: (s.assets || []).filter((x) => x !== a),
      assetLog: (s.assetLog || []).filter((e) => e.aid !== a.id),
    },
    text: 'Μητρώο: σβήστηκε η εγγραφή ' + assetLabel(a),
    files: [],
  };
}

/**
 * The type, the rack and the seat of a main weapon live in the people list: a change from the register form goes there too
 * (the form «Αλλαγή», `syncPrimary`), or it would show nowhere. Only the fields that differ are written.
 */
function syncPrimary(s: AppState, x: Asset, ctx: Ctx): AppState {
  const pr = primaryWeapons(s)
    .filter((y) => weaponKey(y.no) === weaponKey(x.no))
    .sort((a, b) => Number(b.active) - Number(a.active))[0];
  if (!pr) return s;
  const ch = {
    ...(normWeapon(x.type).toUpperCase() !== normWeapon(pr.type).toUpperCase() ? { wtype: x.type } : {}),
    ...((x.rack || '') !== pr.rack ? { rack: x.rack || '' } : {}),
    ...((x.wpos || '') !== pr.wpos ? { wpos: x.wpos || '' } : {}),
  };
  if (!Object.keys(ch).length) return s;
  if (pr.h.k === 'person')
    return run(s, { t: 'setWeapons', changes: [{ pid: pr.h.pid, ...ch }], what: 'μητρώο' }, ctx).state;
  const cid = pr.h.cid;
  const put = (q: AppState['cadreList'][number]) => {
    const n = { ...q };
    if (ch.wtype !== undefined) {
      const v = normWeapon(ch.wtype);
      if (v) n.wtype = v;
      else delete n.wtype;
    }
    if (ch.rack !== undefined) {
      const v = normRack(ch.rack);
      if (v) n.rack = v;
      else delete n.rack;
    }
    if (ch.wpos !== undefined) {
      const v = normPos(ch.wpos);
      if (v) n.wpos = v;
      else delete n.wpos;
    }
    return n;
  };
  return { ...s, cadreList: s.cadreList.map((q) => (q.id === cid ? put(q) : q)) };
}

/**
 * Handler of `saveAsset`: a new record, or (with an id) a change of its data. Material without a serial number needs only
 * its type (a quantity of «διόπτρες»). `addType`: the type written in the form also joins the list of types of the category.
 * `syncPrimary`: see `syncPrimary` above.
 */
export function handleSaveAsset(s: AppState, c: CommandOf<'saveAsset'>, ctx: Ctx): Result {
  const list = s.assets || [];
  const cfg = assetCfgOf(s.settings);
  const old = c.asset.id ? list.find((x) => x.id === c.asset.id) : undefined;
  const x = cleanAsset(c.asset, old?.id || 'a' + ctx.newId());
  if (!x.no && !(catOf(cfg, x.cat)?.kind === 'material' && x.type)) throw new Error('Γράψε τον αριθμό');
  if (!x.cat) throw new Error('Διάλεξε κατηγορία');
  let out: AppState = old ? { ...s, assets: list.map((y) => (y === old ? x : y)) } : { ...s, assets: [...list, x] };
  const cat = catOf(cfg, x.cat);
  if (c.addType && x.type && cat && !cat.types.some((t) => normGreek(t) === normGreek(x.type))) {
    const cats = cfg.cats.map((y) => (y.id === cat.id ? { ...y, types: [...y.types, x.type] } : y));
    out = { ...out, settings: { ...out.settings, assets: { ...out.settings.assets, cats } } };
  }
  if (c.syncPrimary && (!cat || cat.kind === 'weapon') && weaponKey(x.no)) out = syncPrimary(out, x, ctx);
  const ev = assetEvent(ctx, x.id, c.date, 'note', old ? 'άλλαξαν τα στοιχεία' : 'καταχωρήθηκε');
  return {
    state: { ...out, assetLog: [...(s.assetLog || []), ev] },
    text: 'Μητρώο: ' + (old ? 'αλλαγή ' : 'νέο ') + assetLabel(x),
    files: [],
  };
}

/**
 * Handler of `assetBulk`: one charge, maintenance or state for many items. Each item goes through the command it would
 * run alone (same rules for the people list), all in one command and one undo.
 */
export function handleAssetBulk(s: AppState, c: CommandOf<'assetBulk'>, ctx: Ctx): Result {
  if (!c.items.length) throw new Error('Διάλεξε είδη');
  const op = c.op;
  let st = s;
  for (const it of c.items) {
    const cmd =
      op.k === 'holder'
        ? ({ t: 'assetHolder', ...it, holder: op.holder, date: c.date } as const)
        : op.k === 'maint'
          ? ({ t: 'assetMaint', ...it, date: c.date, note: op.note } as const)
          : ({ t: 'assetState', ...it, state: op.state, why: op.why, date: c.date } as const);
    st = run(st, cmd, ctx).state;
  }
  const what =
    op.k === 'holder'
      ? op.holder
        ? 'χρέωση σε ' + holderText(st, op.holder)
        : 'αχρέωτα'
      : op.k === 'maint'
        ? 'συντήρηση'
        : STATE_TXT[op.state].toLowerCase();
  return {
    state: st,
    text: 'Μητρώο: ' + what + ' σε ' + c.items.length + (c.items.length === 1 ? ' είδος' : ' είδη'),
    files: [],
  };
}

/** Handler of `assetMaint`: the maintenance is done on `date` (a vehicle also gets its km). */
export function handleAssetMaint(s: AppState, c: CommandOf<'assetMaint'>, ctx: Ctx): Result {
  const { cur, a0 } = assetTarget(s, c, ctx);
  const cfg = assetCfgOf(s.settings);
  const cat = catOf(cfg, a0.cat);
  const veh = cat?.kind === 'vehicle';
  const km = veh && c.km != null && isFinite(c.km) && c.km >= 0 ? c.km : undefined;
  const maint = veh ? doVehMaint(a0, cat, c.date, km) : doMaint(a0, cat, c.date);
  const a = withKm({ ...a0, maint }, km, c.date);
  const ev = assetEvent(ctx, a.id, c.date, 'maint', c.note?.trim() || undefined, km != null ? { km } : undefined);
  return { state: putAsset(s, cur, a, ev), text: 'Μητρώο: συντήρηση ' + assetLabel(a0), files: [] };
}

/** Handler of `assetState`: working, to repair, to write off, or immobile (with a reason). */
export function handleAssetState(s: AppState, c: CommandOf<'assetState'>, ctx: Ctx): Result {
  const { cur, a0 } = assetTarget(s, c, ctx);
  const why = (c.why || '').replace(/\s+/g, ' ').trim();
  const a: Asset = { ...a0, state: c.state };
  if (why && c.state !== 'ok') a.why = why;
  else delete a.why;
  const what: AssetEvent['what'] = c.state === 'ok' ? 'back' : c.state;
  const text = c.state === 'ok' && a0.state === 'ok' ? undefined : why || undefined;
  return {
    state: putAsset(s, cur, a, assetEvent(ctx, a.id, c.date, what, text)),
    text: 'Μητρώο: ' + assetLabel(a0) + ' ' + STATE_TXT[c.state].toLowerCase(),
    files: [],
  };
}

/** Handler of `assetGone`: the item is removed for good (the history stays). */
export function handleAssetGone(s: AppState, c: CommandOf<'assetGone'>, ctx: Ctx): Result {
  const { cur, a0, linkOf } = assetTarget(s, c, ctx);
  const a: Asset = { ...a0, gone: c.date, state: 'writeoff' };
  const why = (c.why || '').trim();
  if (why) a.why = why;
  const ev = assetEvent(ctx, a.id, c.date, 'writeoff', 'διαγράφηκε οριστικά' + (why ? ': ' + why : ''));
  // the main weapon of a person or member (sweep 17/11): it leaves the Δυναμολόγιο too, or the Κατάσταση οπλισμού would still show it ΕΝΤΟΣ
  const link = linkOf();
  const st = link ? releaseLink(s, link, ctx) : s;
  const from = link ? ' (βγήκε και από τον Οπλισμό του ' + holderText(s, link) + ')' : '';
  return { state: putAsset(st, cur, a, ev), text: 'Μητρώο: διαγράφηκε ' + assetLabel(a0) + from, files: [] };
}

/** The main weapon moves between the people list and the register: the old holder loses the number there. */
function releaseLink(
  s: AppState,
  link: NonNullable<ReturnType<ReturnType<typeof assetTarget>['linkOf']>>,
  ctx: Ctx,
): AppState {
  if (link.k === 'person') {
    return run(s, { t: 'setWeapons', changes: [{ pid: link.pid, weapon: '' }], what: 'μητρώο' }, ctx).state;
  }
  return {
    ...s,
    cadreList: s.cadreList.map((x) => {
      if (x.id !== link.cid) return x;
      const { weapon: _w, ...rest } = x;
      return rest;
    }),
  };
}

/** A weapon charged to a person or member who has no main weapon yet becomes his main weapon in the people list. */
function adoptWeapon(s: AppState, a: Asset, h: NonNullable<Asset['holder']>, ctx: Ctx): AppState {
  if (h.k === 'person') {
    const p = s.people.find((x) => x.id === h.pid);
    if (!p || weaponKey(p.weapon)) return s;
    const change = { pid: p.id, weapon: a.no, ...(a.type ? { wtype: a.type } : {}) };
    return run(s, { t: 'setWeapons', changes: [change], what: 'μητρώο' }, ctx).state;
  }
  if (h.k !== 'cadre') return s;
  const q = s.cadreList.find((x) => x.id === h.cid);
  if (!q || weaponKey(q.weapon)) return s;
  const patch = { weapon: a.no, ...(a.type ? { wtype: normWeapon(a.type) } : {}) };
  return { ...s, cadreList: s.cadreList.map((x) => (x === q ? { ...x, ...patch } : x)) };
}

/** Handler of `assetHolder`: charge the item to somebody, or make it free (null). */
export function handleAssetHolder(s: AppState, c: CommandOf<'assetHolder'>, ctx: Ctx): Result {
  const { cur, a0, linkOf } = assetTarget(s, c, ctx);
  const h = c.holder;
  const link = linkOf();
  const same = !!link && !!h && sameHolder(h, link);
  let st = s;
  if (link && !same) st = releaseLink(st, link, ctx);
  const a: Asset = { ...a0 };
  if (h) a.holder = h;
  else delete a.holder;
  if (link && !same) {
    delete a.rack;
    delete a.wpos;
  }
  if (h && catOf(assetCfgOf(s.settings), a0.cat)?.kind === 'weapon' && !same) st = adoptWeapon(st, a, h, ctx);
  const to = h ? 'χρεώθηκε σε ' + holderText(st, h) : 'έγινε αχρέωτο';
  return {
    state: putAsset(st, cur, a, assetEvent(ctx, a.id, c.date, 'assign', to)),
    text: 'Μητρώο: ' + assetLabel(a0) + ' ' + to,
    files: [],
  };
}
