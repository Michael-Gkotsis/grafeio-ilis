// PR 2.36 (Q14): each table of the screens aligns its columns by their content (numbers right, codes centre, names left).
// Purpose: the class on the header and the cell of a column says its alignment; the CSS rule of that class sets it.
// Does NOT: measure pixels (bench:styles does), or test the print window and the Excel pictures.
import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { WeekTable } from '../src/renderer/pages/guard/ui/WeekTable';
import { weekDraft } from '../src/renderer/pages/guard/model/weekRules';

const css = (p: string) => readFileSync(p, 'utf8');
const legacy = css('src/renderer/app/styles/legacy.css');
const rooms = css('src/renderer/pages/settings/ui/sections/roomNames.css');

describe('PR 2.36 table alignment', () => {
  const rules = { week: {} } as Parameters<typeof weekDraft>[0];
  const html = renderToStaticMarkup(h(WeekTable, { draft: weekDraft(rules), onChange: () => undefined }));

  it('the hour columns of the week table carry the centre class, the weekday name does not', () => {
    expect(html.match(/<th class="weekt__t">/g)?.length).toBe(4);
    expect(html).toContain('<th scope="row">');
    expect(html).not.toMatch(/<th scope="row" class="weekt__t"/);
    expect(legacy).toMatch(/\.weekt \.weekt__t\{text-align:center\}/);
  });

  it('number classes are right, code classes are centre, with no !important', () => {
    expect(legacy).toMatch(/\.legend__n \{[^}]*text-align: right/);
    expect(legacy).toMatch(/\.legend__c \{[^}]*text-align: center/);
    expect(legacy).toMatch(/\.basegrid__n\{[^}]*text-align:right/);
    expect(rooms).toMatch(/\.rooms-names__n \{[^}]*text-align: right/);
    expect(legacy + rooms).not.toMatch(/(legend__n|legend__c|basegrid__n|rooms-names__n|weekt__t)[^}]*!important/);
  });
});
