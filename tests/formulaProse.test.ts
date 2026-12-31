import { readdirSync, readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { FormulaText, MathFormula } from '../web/src/components/MathFormula';
import type { CaseModule } from '../library/schema/schemas';

it('renders every lesson formula and inline command without exposing raw TeX in the reading text', { timeout: 25_000 }, () => {
  for (const file of readdirSync('library/cases').filter(name => name.endsWith('.json'))) {
    const c: CaseModule = JSON.parse(readFileSync('library/cases/' + file, 'utf8'));
    for (const f of c.act3Quantitative.formulas) {
      const display = renderToStaticMarkup(createElement(MathFormula, { latex: f.latex }));
      expect(display, c.id).toContain('katex-display');
      expect(display, c.id).not.toContain('katex-error');
      for (const text of [...f.variablesZh, f.interpretationZh]) {
        const html = renderToStaticMarkup(createElement(FormulaText, { text }));
        const plain = html.replace(/<annotation\b[^>]*>.*?<\/annotation>/g, '').replace(/<[^>]*>/g, '');
        expect(plain, c.id + ' ' + text).not.toMatch(/\\[a-zA-Z%,;!]|_[a-zA-Z0-9]/);
        // KaTeX may emit a literal caret for a hat accent.
        if (!html.includes('katex')) expect(plain, c.id + ' ' + text).not.toContain('^');
        expect(html, c.id).not.toContain('katex-error');
      }
    }
  }
});

it('keeps ordinary text and invalid input as escaped React text', () => {
  const text = '普通文本 <img src=x> 和 3%';
  const html = renderToStaticMarkup(createElement(FormulaText, { text }));
  expect(html).toContain('普通文本 &lt;img src=x&gt; 和 3%');
  expect(html).not.toContain('katex');
  expect(renderToStaticMarkup(createElement(MathFormula, { latex: '\\badinput{ <img src=x>' }))).not.toContain('<img');
});

it('keeps multi-letter indices together in plain variable labels', () => {
  const label = renderToStaticMarkup(createElement(FormulaText, { text: 'k_inact / K_I 和 F_g,0' }));
  expect(label).toBe('k<sub>inact</sub> / K<sub>I</sub> 和 F<sub>g,0</sub>');
});

it('renders the complete exponent in plain labels, rates and decay factors', () => {
  const text = 'J_k^T、WT^0.55、h^-1、2^(−24/144)、(Circ0/Circ)^γ';
  const html = renderToStaticMarkup(createElement(FormulaText, { text }));
  expect(html).toBe('J<sub>k</sub><sup>T</sup>、WT<sup>0.55</sup>、h<sup>-1</sup>、2<sup>(−24/144)</sup>、(Circ0/Circ)<sup>γ</sup>');
});
