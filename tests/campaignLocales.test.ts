import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import katex from 'katex';
import { describe, expect, it, vi } from 'vitest';
import { DiagnosticMath, ScalingMath } from '../web/src/components/CampaignMath';
import type { PlotMathProps } from '../web/src/components/PlotMath';
import { LanguageContext } from '../web/src/i18n';
import { campaignDisplayText } from '../web/src/i18n/campaignLabels';
import { CampaignSimulatorView } from '../web/src/pages/CampaignSimulatorView';
import { PmxClinicWorkbench } from '../web/src/components/PmxClinicWorkbench';
import {
  evaluateStage1Fih, evaluateStage6ClinPharm, generateCampaignAsset, getStage2ShockInfo,
  campaignArchetypes, getStage4CmcCrisisCopy, getStage4ExtraCrisisCopy, getStage6ModalityPillarCopy,
} from '../web/src/engine/campaignEngine';
import {
  displayCampaignReplay, exportCampaignRun, importCampaignRun, initialCampaignDrafts, runCampaign,
  type CampaignConfig,
} from '../web/src/engine/campaignRun';
import { dirtyDataLabs, evaluateDirtyDataLab, nonmemClinicCases } from '../web/src/engine/pmxClinicEngine';

vi.mock('../web/src/components/PlotMath', () => ({
  PlotMath: ({ example, scope, rows }: PlotMathProps) => {
    for (const { latex } of rows) katex.renderToString(latex, { throwOnError: true, strict: 'ignore' });
    return createElement('div', {}, example, scope, rows.map(row => row.note));
  },
}));

const expectEnglish = (content: unknown) => {
  const text = JSON.stringify(content);
  expect(text.match(/.{0,24}[\p{Script=Han}。，：！、（）].{0,24}/gu)).toBeNull();
};

describe('Campaign and PMx Clinic localization', () => {
  it.each(['ALPHA_RLT', 'TOPO1_ADC', 'ORAL_KINASE'] as const)('typesets current %s equations with matching units in both languages', archetype => {
    const config: CampaignConfig = {
      archetype, seed: 202604, difficulty: 'STANDARD', startStage: 'STAGE_3_POPPK_LAB', portfolioMode: false,
    };
    for (const value of ['en', 'zh'] as const) {
      const { asset, stage3 } = runCampaign(config, [initialCampaignDrafts(false, 0)[3]], value);
      const scaling = renderToStaticMarkup(createElement(LanguageContext.Provider, { value }, createElement(ScalingMath, { asset })));
      const diagnostics = renderToStaticMarkup(createElement(LanguageContext.Provider, { value }, createElement(DiagnosticMath, { asset, out: stage3! })));
      if (value === 'en') expectEnglish([scaling, diagnostics]);
      if (archetype === 'ALPHA_RLT') {
        expect(scaling).toContain('kBq/kg');
        expect(scaling).toContain('Gy(RBE)');
        expect(scaling).not.toMatch(/mg\/kg|µg·h\/mL/);
      } else {
        expect(scaling).toContain('µg·h/mL');
        expect(scaling).not.toContain('Gy(RBE)');
      }
      expect(diagnostics).toContain(value === 'en' ? 'standardized log residuals' : '标准化对数残差');
      expect(diagnostics).toContain(archetype === 'ALPHA_RLT' ? '1 Bq/mL' : '1 ng/mL');
    }
  });

  it('distinguishes ISR pairs from a rounded 67% threshold, including in embedded V5 report titles', () => {
    const asset = generateCampaignAsset('ORAL_KINASE', 202604);
    asset.physics.stage2EventId = 'BIOANALYTICAL_ISR_FAIL';
    for (const language of ['zh', 'en'] as const) {
      const { titleZh, alertZh } = getStage2ShockInfo(asset, language);
      const heading = campaignDisplayText(titleZh);
      expect(heading).toContain('54%');
      expect(heading).not.toContain('67%');
      expect(campaignDisplayText('1 · ' + titleZh)).toBe('1 · ' + heading);
      expect(alertZh).toContain(language === 'zh' ? '三分之二' : 'two thirds');
      expect(alertZh).toContain(language === 'zh' ? '均值' : 'mean');
      expect(alertZh).toContain('20%');
    }
  });

  it('agrees with the modeled safety rate and separates QT budget changes from study cost', () => {
    const asset = generateCampaignAsset('ORAL_KINASE', 202604);
    asset.physics.hergMarginRatio = 25;
    const choices = initialCampaignDrafts(false, asset.physics.fmMajorPathway);
    for (const language of ['zh', 'en'] as const) {
      const first = evaluateStage1Fih(asset, {
        ...choices[1].decision, startingDoseStrategy: 'MABEL_CONSERVATIVE',
      }, language);
      expect(first.dltOrCrsRatePct).toBe(8);
      expect(first.summaryZh).toContain(first.dltOrCrsRatePct + '%');
      const evaluate = (qtcStrategy: typeof choices[6]['decision']['qtcStrategy']) =>
        evaluateStage6ClinPharm(asset, { ...choices[6].decision, qtcStrategy }, undefined, language);
      const baseline = evaluate('MINIMAL_ECG').budgetSpentM;
      const waiver = evaluate('CQTC_WAIVER');
      const study = evaluate('STANDALONE_TQT');
      expect(baseline - waiver.budgetSpentM).toBeCloseTo(1.4);
      expect(study.budgetSpentM - baseline).toBeCloseTo(2.8);
      expect(waiver.summaryZh).toContain(language === 'zh' ? '140 万美元' : '$1.4M');
      expect(study.summaryZh).toContain(language === 'zh' ? '280 万美元' : '$2.8M');
    }
  });

  it('renders English setup and clinic controls, including accessible names', () => {
    for (const component of [createElement(CampaignSimulatorView), createElement(PmxClinicWorkbench)]) {
      const render = (value: 'en' | 'zh') =>
        renderToStaticMarkup(createElement(LanguageContext.Provider, { value }, component));
      expectEnglish(render('en'));
      expect(render('zh')).toMatch(/\p{Script=Han}/u);
    }
  });

  it('preserves every archetype’s results and replays verified actions in either language', () => {
    for (const { id } of campaignArchetypes('en')) {
      const config: CampaignConfig = {
        archetype: id, seed: 202604, difficulty: 'STANDARD', startStage: 'STAGE_1_FIH', portfolioMode: true,
      };
      const asset = runCampaign(config, []).asset;
      const draft = initialCampaignDrafts(true, asset.physics.fmMajorPathway);
      draft[2].choice = 'RECKLESS';
      const actions = Object.values(draft);
      const en = runCampaign(config, actions, 'en');
      const zh = runCampaign(config, actions, 'zh');
      expectEnglish([
        en, getStage4CmcCrisisCopy(en.asset, 'en'),
        getStage4ExtraCrisisCopy(en.asset.physics.stage4ExtraCrisisId, 'en'),
        getStage6ModalityPillarCopy(en.asset, 'en'),
      ]);
      expect(en.asset.cohortObservations).toEqual(zh.asset.cohortObservations);
      expect(en.hud).toEqual(zh.hud);
      expect(en.scorecard?.overallScore).toBe(zh.scorecard?.overallScore);
      const original = exportCampaignRun(config, actions);
      expect(original).not.toHaveProperty('language');
      const imported = importCampaignRun(JSON.stringify(original));
      const translated = displayCampaignReplay(imported, 'en');
      expectEnglish(translated);
      const reloaded = importCampaignRun(JSON.stringify(translated));
      expect(displayCampaignReplay(reloaded, 'zh')).toEqual(original);
      expect(() => importCampaignRun(JSON.stringify({ ...translated, overallScore: -1 }))).toThrow();
    }
  });

  it('keeps clinic IDs, scores and NCA values across languages for every action', () => {
    const labs = dirtyDataLabs('en');
    const original = dirtyDataLabs('zh');
    expectEnglish([labs, nonmemClinicCases('en')]);
    for (const lab of labs) {
      const zh = original.find(item => item.id === lab.id)!;
      const flags = lab.rows.filter(row => row.isCorrupted).map(row => row.rowId);
      for (const { id } of lab.fixOptions) {
        const action = evaluateDirtyDataLab(lab, flags, id, 'en');
        const baseline = evaluateDirtyDataLab(zh, flags, id, 'zh');
        expectEnglish(action);
        expect(action.score).toBe(baseline.score);
        expect(action.learner.rows).toEqual(baseline.learner.rows);
        expect(action.repairedNca).toEqual({ ...baseline.repairedNca, noteZh: action.repairedNca.noteZh });
      }
    }
  });
});
