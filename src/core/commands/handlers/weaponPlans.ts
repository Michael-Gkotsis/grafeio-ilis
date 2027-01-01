// Handler: the κατόψεις of the weapons room: `saveWeaponPlan`, `deleteWeaponPlan`.
//
// Purpose: each command changes `state.weaponPlans` (kv «weaponPlans») and nothing else; one command = one undo.
// Does NOT: change the rack or the place of any weapon (the command `setWeapons` does).
// Owner layer: core/commands (pure: no fs, no Electron, no React). A refusal is a thrown Greek error.
// Covering test: test/weapon-plan.test.ts.
import { placeProblem } from '../../armory/pieces';
import { readWeaponPlans, WEAPON_LIMITS } from '../../armory/readPlans';
import { upperKey } from '../../lib/text';
import type { WeaponPlan } from '../../model/weaponPlan';
import type { AppState } from '../../model/state';
import type { CommandOf, Result } from '../types';

const NAME_MAX = 40;

const done = (s: AppState, weaponPlans: WeaponPlan[], text: string): Result => ({
  state: { ...s, weaponPlans },
  text,
  files: [],
});

/** The cleaned plan, or a refusal when its size or a piece is not right. */
function checkedShape(raw: WeaponPlan): WeaponPlan {
  const side = (n: number) => n >= WEAPON_LIMITS.min && n <= WEAPON_LIMITS.max;
  if (!side(raw.w) || !side(raw.h)) throw new Error('Το πλάτος και το βάθος είναι από 1,50 ως 30 μέτρα.');
  if (raw.items.length > WEAPON_LIMITS.items) throw new Error(`Έως ${WEAPON_LIMITS.items} κομμάτια σε έναν χώρο.`);
  const [plan] = readWeaponPlans([raw]);
  if (!plan || plan.items.length !== raw.items.length) throw new Error('Η κάτοψη δεν είναι σωστή.');
  const out = raw.items.some((i) => i.x < 0 || i.y < 0 || i.x + i.w > raw.w || i.y + i.h > raw.h);
  if (out) throw new Error('Ένα κομμάτι βγαίνει έξω από τον χώρο.');
  return plan;
}

function save(s: AppState, c: CommandOf<'saveWeaponPlan'>): Result {
  const list = s.weaponPlans ?? [];
  const plan = checkedShape(c.plan);
  const others = list.filter((p) => p.id !== plan.id);
  if (!plan.name || plan.name.length > NAME_MAX) throw new Error(`Γράψε όνομα χώρου (έως ${NAME_MAX} γράμματα).`);
  if (others.some((p) => upperKey(p.name) === upperKey(plan.name)))
    throw new Error(`Υπάρχει ήδη χώρος «${plan.name}».`);
  const bad = placeProblem([...others.flatMap((p) => p.items), ...plan.items]);
  if (bad) throw new Error(bad);
  const old = list.find((p) => p.id === plan.id);
  if (old && JSON.stringify(old) === JSON.stringify(plan)) return { state: s, text: '', files: [] };
  const next = old ? list.map((p) => (p === old ? plan : p)) : [...list, plan];
  return done(s, next, `Κάτοψη «${plan.name}»: ${old ? 'άλλαξε' : 'νέα'}`);
}

/** Handler of `saveWeaponPlan` and `deleteWeaponPlan`. */
export function handleWeaponPlan(s: AppState, c: CommandOf<'saveWeaponPlan' | 'deleteWeaponPlan'>): Result {
  if (c.t === 'saveWeaponPlan') return save(s, c);
  const list = s.weaponPlans ?? [];
  const old = list.find((p) => p.id === c.id);
  if (!old) throw new Error('Η κάτοψη δεν υπάρχει.');
  return done(
    s,
    list.filter((p) => p !== old),
    `Κάτοψη «${old.name}»: σβήστηκε`,
  );
}
