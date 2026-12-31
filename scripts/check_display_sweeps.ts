// Reproduce the boundary sweeps without a browser. These compare the displayed
// values with the corresponding engine decisions. Independent equation checks
// live in verify_math_models.py and the model-specific regression tests.
import { strict as assert } from 'node:assert';
import lesson from '../library/cases/C05-mab-midd-bridging-ichm15.json';
import { evaluateCqtcWaiver, simulateMabRegimenBridge, simulatePediatricWeightTiers } from '../web/src/engine/pkpdEngine';

let bridge = 0;
for (let dose = 100; dose <= 800; dose += 20) {
  for (let weight = 40; weight <= 125; weight += 5) {
    for (let cl = 6; cl <= 40; cl++) {
      const input = { ...lesson.act3Quantitative.simulatorPreset.params,
        testDose_mg: dose, bodyWeight_kg: weight, clRef_Lday: cl / 100 };
      const r = simulateMabRegimenBridge(input);
      const key = `C05 dose=${dose} weight=${weight} CL=${cl / 100}`;
      assert.equal(r.matches.ctrough, r.ratioCtroughPct >= 75, key);
      assert.equal(r.matches.cmax, r.ratioCmaxPct <= 220, key);
      assert.equal(r.matches.cavg, r.ratioCavgPct >= 80 && r.ratioCavgPct <= 125, key);
      bridge++;
    }
  }
}

let curves = 0;
for (let multiplier = 10; multiplier <= 30; multiplier++) {
  for (let slope = 0; slope <= 24; slope++) {
    for (let se = 5; se <= 40; se++) {
      const r = evaluateCqtcWaiver({
        intercept_ms: 0.8, slope_msPerNgMl: slope / 2000, seIntercept_ms: 1.1,
        seSlope_msPerNgMl: se / 10000, covInterceptSlope: -0.0005,
        therapeuticCmax_ngMl: 600, supratherapeuticMultiplier: multiplier / 10,
        hasNegativeS7bDoubleNegative: true,
      });
      const key = `C06 multiplier=${multiplier / 10} slope=${slope / 2000} SE=${se / 10000}`;
      const upper = (c: number) => r.curve.find(p => p.conc_ngMl === c)?.upper90_ms;
      assert.equal(upper(600), r.upper90AtTherapeutic_ms, key);
      assert.equal(upper(60 * multiplier), r.upper90AtSupra_ms, key);
      assert(r.curve.every((p, i, a) => i === 0 || p.conc_ngMl > a[i - 1].conc_ngMl), key);
      curves++;
    }
  }
}

let weights = 0;
for (let exponent = 10; exponent <= 20; exponent++) {
  for (let dose = 100; dose <= 600; dose += 50) {
    const { points } = simulatePediatricWeightTiers({
      allometricExponent: exponent / 20, tier1Dose_mg: dose,
      tier2Dose_mg: Math.min(dose, 400), tier3Dose_mg: Math.max(200, Math.min(400, dose)),
    });
    for (const p of points) {
      assert.equal(p.withinAdultBand, p.cavgSs_ugMl >= p.adultP5_ugMl && p.cavgSs_ugMl <= p.adultP95_ugMl,
        `C10 exponent=${exponent / 20} dose=${dose} point=${JSON.stringify(p)}`);
      weights++;
    }
  }
}
assert.deepEqual([bridge, curves, weights], [22680, 18900, 1452]);
console.log(`C05 ${bridge} regimens, C06 ${curves} curves, C10 ${weights} weight points passed`);
