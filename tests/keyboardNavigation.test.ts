import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { tabDestination } from '../web/src/components/useModeTabs';
import { SandboxLabView } from '../web/src/pages/SandboxLabView';
import { TceMabelSudSimulator } from '../web/src/components/simulators/TceMabelSudSimulator';
import { MbmaBenchmarkSimulator } from '../web/src/components/simulators/PmxMasterySimulatorsPack';
import { PbpkTdiAutoInductionSimulator } from '../web/src/components/simulators/AdvancedPmxSimulatorsPack';
import { McpModDoseFindingSimulator } from '../web/src/components/simulators/FrontierPmxSimulatorsPack';
import { FihStartingDoseSimulator } from '../web/src/components/simulators/FihFrontierSimulatorsPack';

const attribute = (tag: string, name: string) => new RegExp(' ' + name + '="([^"]*)"').exec(tag)?.[1];

describe('Sandbox and clinic mode tabs', () => {
  it('wraps in both directions and leaves Tab, Enter and vertical scrolling to the browser', () => {
    expect(tabDestination('ArrowLeft', 0, 2)).toBe(1);
    expect(tabDestination('ArrowRight', 1, 2)).toBe(0);
    expect(tabDestination('Home', 1, 2)).toBe(0);
    expect(tabDestination('End', 0, 2)).toBe(1);
    for (const key of ['Tab', 'Enter', ' ', 'ArrowUp', 'ArrowDown']) {
      expect(tabDestination(key, 0, 2)).toBeNull();
    }
  });

  it('renders one tab stop per group and a labelled panel for each tab', () => {
    const html = renderToStaticMarkup(createElement(SandboxLabView, { initialMode: 'PMX_CLINIC', onOpenCase: () => {} }));
    const groups = [...html.matchAll(/<div[^>]* role="tablist"[^>]*>(.*?)<\/div>/gs)];
    const panels = html.match(/<div[^>]* role="tabpanel"[^>]*>/g) ?? [];
    expect(groups).toHaveLength(2);
    expect(panels).toHaveLength(4);
    for (const [, group] of groups) {
      const tabs = group.match(/<button[^>]* role="tab"[^>]*>/g) ?? [];
      expect(tabs).toHaveLength(2);
      expect(tabs.filter(t => attribute(t, 'tabindex') === '0')).toHaveLength(1);
      for (const tab of tabs) {
        const active = attribute(tab, 'aria-selected') === 'true';
        expect(attribute(tab, 'tabindex')).toBe(active ? '0' : '-1');
        const panel = panels.filter(p => attribute(p, 'id') === attribute(tab, 'aria-controls'));
        expect(panel).toHaveLength(1);
        expect(attribute(panel[0], 'aria-labelledby')).toBe(attribute(tab, 'id'));
        expect(panel[0].includes(' hidden=')).toBe(!active);
      }
    }
  });
});

describe('Visible labels and spoken units', () => {
  it.each([
    { component: TceMabelSudSimulator, unit: 'nM' },
    { component: MbmaBenchmarkSimulator, unit: 'mg' },
    { component: PbpkTdiAutoInductionSimulator, unit: 'µM' },
    { component: McpModDoseFindingSimulator, unit: 'pts' },
    { component: FihStartingDoseSimulator, unit: 'mg/kg' },
  ])('links every slider and exposes a value in $unit', ({ component, unit }) => {
    const html = renderToStaticMarkup(createElement(component));
    const inputs = html.match(/<input[^>]* type="range"[^>]*>/g) ?? [];
    const ids = inputs.map(input => attribute(input, 'id'));
    expect(new Set(ids).size).toBe(inputs.length);
    expect(inputs.some(input => attribute(input, 'aria-valuetext')?.endsWith(' ' + unit))).toBe(true);
    for (const input of inputs) {
      const id = attribute(input, 'id');
      expect(id).toBeTruthy();
      expect(html).toContain(`<label for="${id}"`);
      expect(attribute(input, 'aria-valuetext')?.split(' ')[0]).toBe(attribute(input, 'value'));
    }
  });
});
