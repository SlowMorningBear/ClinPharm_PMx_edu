import { describe, expect, it } from 'vitest';
import c48 from '../library/cases/C48-oral-peptide-snac-ultra-low-f.json';
import c113 from '../library/cases/C113-bcs3-negative-food-effect-transporter.json';
import {
  evaluateFoodAndFormulationBridge,
  simulateFihSadMadEscalation,
  type FihSadMadInput,
} from '../web/src/engine/pkpdEngine';

describe('M1 · Food effect and the exposure window', () => {
  it.each([c48, c113])('$id cannot be unrestricted when the high-fat result is below the floor', (lesson) => {
    const input = lesson.act3Quantitative.simulatorPreset.params;
    const result = evaluateFoodAndFormulationBridge(input);
    const highFat = result.scenarios[3];
    expect(highFat.aucRatio).toBeLessThan(input.efficacyFloorRatio);
    expect(highFat.withinWindow).toBe(false);
    expect(result.recommendedLabelStrategy).not.toBe('NO_FOOD_RESTRICTION');
  });
});

const escalation: FihSadMadInput = {
  startDose_mg: 20,
  escalationScheme: 'TWO_FOLD_STANDARD',
  powerBeta: 1,
  halfLife_hr: 24,
  dosingInterval_hr: 24,
  noaelAucCap_ugHrMl: 50,
};

describe('M2 · SAD/MAD cohort cap', () => {
  it('returns no qualifying dose when all six cohorts exceed the cap', () => {
    const result = simulateFihSadMadEscalation(escalation);
    expect(result.cohorts).toHaveLength(6);
    expect(result.cohorts[0].madAucSs).toBe(72);
    expect(result.cohorts.every((c) => c.breachesCap)).toBe(true);
    expect(result.stoppingCohortIndex).toBe(1);
    expect(result.maxSafeCohortDose_mg).toBeNull();
  });
});
