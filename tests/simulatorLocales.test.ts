import { PassThrough } from 'node:stream';
import { text } from 'node:stream/consumers';
import { createElement } from 'react';
import { renderToPipeableStream } from 'react-dom/server';
import { expect, it } from 'vitest';
import { SimulatorTypeSchema, type SimulatorType } from '../library/schema/schemas';
import { LanguageContext, type Language } from '../web/src/i18n';
import { SimulatorHost } from '../web/src/components/simulators/SimulatorHost';

// Wait for lazy simulators before checking labels, live regions and initial settings.
async function renderSimulator(type: SimulatorType, value: Language, caseId?: string) {
  const output = new PassThrough();
  const stream = renderToPipeableStream(
    createElement(LanguageContext.Provider, { value }, createElement(SimulatorHost, { type, caseId })),
    {
      onAllReady: () => stream.pipe(output),
      onError: error => { output.destroy(error instanceof Error ? error : new Error(String(error))); },
    },
  );
  return (await text(output)).replaceAll('\0', '');
}

function controls(markup: string) {
  return Array.from(markup.matchAll(/<(?:input|button)\b[^>]*>/g), ([input]) =>
    input.match(/\b(?:type|aria-pressed|data-parameter|value|min|max|step|checked)="[^"]*"/g));
}

it.each(SimulatorTypeSchema.options)('%s localizes its interface without changing controls', async type => {
  const en = await renderSimulator(type, 'en');
  const zh = await renderSimulator(type, 'zh');
  expect(en).not.toMatch(/[\p{Script=Han}，。；：、（）]/u);
  expect(zh).toMatch(/\p{Script=Han}/u);
  expect(controls(en).length).toBeGreaterThan(0);
  expect(controls(en)).toEqual(controls(zh));
});

it('localizes the C117 diary independently of the injectable regimen', async () => {
  const en = await renderSimulator('lai_flipflop_tail', 'en', 'C117');
  expect(en).toContain('Thursday');
  expect(en).not.toMatch(/\p{Script=Han}/u);
});
