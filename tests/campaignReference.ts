import type { CohortPkObservation, TrueDrugPhysics } from '../web/src/engine/campaignEngine';

// Direct Bateman equation and numerical derivatives, independent of the
// production integral and analytical sensitivity. All campaign doses are single.
export function referencePoint(
  p: TrueDrugPhysics, row: CohortPkObservation,
  { weight = false, clDivisor = 1, input = 1, assay = 1, bias = 1 } = {}
) {
  const wt = weight ? row.bodyWeight_kg : 70;
  const dose = p.trueOptimalDose_mg * (p.doseUnit === 'mg/kg' ? wt : p.doseUnit === 'g' ? 1000 : 1);
  const t = row.time_hr, a = p.humanKa_perHr;
  const concentration = (logCl: number, logV: number) => {
    const v = p.humanV_L * wt / 70 * Math.exp(logV);
    const k = p.humanCl_Lhr * (wt / 70) ** 0.75 * Math.exp(logCl) / (clDivisor * v);
    const fraction = p.route === 'IV' ? Math.exp(-k * t) :
      p.humanF_ffp * a * (Math.exp(-k * t) - Math.exp(-a * t)) / (a - k);
    return 1000 * dose * input * fraction / v;
  };
  const h = 1e-5;
  const dCl = Math.log(concentration(h, 0) / concentration(-h, 0)) / (2 * h);
  const dV = Math.log(concentration(0, h) / concentration(0, -h)) / (2 * h);
  const pred = Number((Math.max(1, concentration(0, 0)) * assay).toFixed(1)) * bias;
  const variance = Math.max(1 / pred ** 2, 0.11 ** 2 + (0.22 * dCl) ** 2 + (0.16 * dV) ** 2);
  const residual = (Math.log(row.dv_ngMl) - Math.log(pred)) / Math.sqrt(variance);
  return { pred, residual, objective: Math.log(variance) + residual ** 2 };
}
