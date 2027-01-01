// The search and filter bar of the cadre month calendars (PE.2, Michael 15/12).
// Purpose: `CadreFindBar` puts «Βαθμός», «Ομάδα» and «Φύλο» (and the search) into the shared `FindBar`; `cadreTitle` is the
//   first heading of the table («Υπαξιωματικοί · 18 από 24»).
// Does NOT: filter (model/cadreFind.ts) or hold state (model/useCadreFind.ts). The group value is given by the caller,
//   because the leave plan keeps it in `cgrp` and «Υπηρεσίες › Μήνας» in `cdg`.
// Owner layer: renderer/pages/cadre. Why: both cadre calendars show the same bar.
// Covering test: test/pe2-cal-find-ui.test.ts.
import type { ReactNode } from 'react';
import type { OwnField } from '../../../../core/model/ownField';
import { ownFilterText, type OwnGroup } from '../../../../core/people/ownFilter';
import { findOptions } from '../../../features/own-find';
import { FindBar, type FindChip, type FindOption, type FindSelect } from '../../../shared/ui';
import { RANK_WORDS, SEX_WORDS, cadreFindOn, rankChoices, type CadreFind, type RankGroup } from '../model/cadreFind';

/** The first heading of the table: `label`, or with a filter on «Υπαξιωματικοί · 18 από 24». */
export function cadreTitle(label: string, f: CadreFind, shown: number, all: number): string {
  if (!cadreFindOn(f)) return label;
  return (f.rank ? RANK_WORDS[f.rank] + ' · ' : '') + shown + ' από ' + all;
}

/** Props of `CadreFindBar`. */
export interface CadreFindBarProps {
  find: CadreFind;
  onQ: (q: string) => void;
  onRank: (r: RankGroup) => void;
  onSex: (s: CadreFind['sex']) => void;
  /** The duty group (its id, '' = all), its choices (none: no select) and what changes it. */
  grp: string;
  groups: FindOption[];
  onGrp: (id: string) => void;
  /** The choices of «Φύλο»; none = the select is not drawn. */
  sexes: FindOption[];
  /** Search only (the rows are services, not people): no rank and sex. */
  svc?: boolean;
  /** «Δικά μου πεδία»: the choices (none: no select), the fields for the words of the chip, and what changes it. */
  own: { ownGroups: OwnGroup[]; fields: readonly OwnField[]; onOwn: (key: string) => void };
  /** «Δείξε» of the leave plan. */
  children?: ReactNode;
}

const ALL: FindOption = { value: '', label: 'όλες' };

/** The bar: search, «Βαθμός», «Ομάδα» (only with groups), «Φύλο» (only when somebody has one) and the chips. */
export function CadreFindBar(p: CadreFindBarProps) {
  const { find, groups, sexes, own } = p;
  const selects: FindSelect[] = [
    ...(p.svc
      ? []
      : [
          {
            id: 'rank',
            label: 'Βαθμός',
            value: find.rank,
            options: rankChoices(),
            onChange: (v: string) => p.onRank(v as RankGroup),
          },
        ]),
    ...(groups.length
      ? [{ id: 'grp', label: 'Ομάδα', value: p.grp, options: [ALL, ...groups], onChange: p.onGrp }]
      : []),
    ...(sexes.length && !p.svc
      ? [
          {
            id: 'sex',
            label: 'Φύλο',
            value: find.sex,
            options: sexes,
            onChange: (v: string) => p.onSex(v as CadreFind['sex']),
          },
        ]
      : []),
  ];
  if (own.ownGroups.length && !p.svc)
    selects.push({
      id: 'own',
      label: 'Δικά μου πεδία',
      value: find.own ?? '',
      options: findOptions(own.ownGroups),
      onChange: own.onOwn,
    });
  const chips: FindChip[] = [
    !p.svc && find.rank && { key: 'rank', text: 'Βαθμός: ' + RANK_WORDS[find.rank], onClear: () => p.onRank('') },
    p.grp && {
      key: 'grp',
      text: 'Ομάδα: ' + (groups.find((g) => g.value === p.grp)?.label ?? p.grp),
      onClear: () => p.onGrp(''),
    },
    !p.svc &&
      find.own && {
        key: 'own',
        text: ownFilterText(own.fields, find.own, 'c'),
        onClear: () => own.onOwn(''),
      },
    !p.svc && find.sex && { key: 'sex', text: 'Φύλο: ' + SEX_WORDS[find.sex], onClear: () => p.onSex('') },
  ].filter((c): c is FindChip => !!c);
  return (
    <FindBar
      label="Αναζήτηση και φίλτρα του προγράμματος"
      q={find.q}
      onQ={p.onQ}
      placeholder={p.svc ? 'Γράψε υπηρεσία…' : 'Γράψε επώνυμο…'}
      selects={selects}
      chips={chips}
    >
      {p.children}
    </FindBar>
  );
}
