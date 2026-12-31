import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LanguageContext } from '../web/src/i18n';
import { CampaignSimulatorView } from '../web/src/pages/CampaignSimulatorView';
import { PmxClinicWorkbench } from '../web/src/components/PmxClinicWorkbench';
import {
  campaignArchetypes, getStage4CmcCrisisCopy, getStage4ExtraCrisisCopy, getStage6ModalityPillarCopy,
} from '../web/src/engine/campaignEngine';
import {
  displayCampaignReplay, exportCampaignRun, importCampaignRun, initialCampaignDrafts, runCampaign,
  type CampaignConfig,
} from '../web/src/engine/campaignRun';
import { dirtyDataLabs, evaluateDirtyDataLab, nonmemClinicCases } from '../web/src/engine/pmxClinicEngine';

const expectEnglish = (content: unknown) => {
  const text = JSON.stringify(content);
  expect(text.match(/.{0,24}[\p{Script=Han}。，：！、（）].{0,24}/gu)).toBeNull();
};

describe('Campaign and PMx Clinic localization', () => {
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
