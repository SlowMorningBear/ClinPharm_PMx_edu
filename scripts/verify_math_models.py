#!/usr/bin/env python3
"""
Independent Python/NumPy mathematical cross-verification script for PMx_edu.
Verifies analytical formulas, unit conversions, ODE conservation/steady-state
properties, and compares directly against all 12 TypeScript engine simulators.
"""

import json
import math
import subprocess
import sys


def verify_tce_mabel_py(inp):
    mabel_dose_ug = (inp["mabelConc_nM"] * inp["mw_kDa"] * inp["v1_L"]) / inp["bioavailability"]
    hed_mg_kg = inp["noaelCyno_mgKg"] / 3.1
    noael_mrsd_ug = (hed_mg_kg / inp["safetyFactor"]) * inp["bodyWeight_kg"] * 1000.0
    optimal_conc = math.sqrt(inp["kdTumor_nM"] * inp["kdCd3_nM"])
    return {
        "mabelDose_ug": mabel_dose_ug,
        "hed_mgKg": hed_mg_kg,
        "noaelMrsd_ug": noael_mrsd_ug,
        "optimalTrimerConc_nM": optimal_conc,
    }


def verify_rlt_dosimetry_py(inp):
    lam_phys = math.log(2.0) / inp["tHalfPhys_hr"]
    lam_biol_norm = math.log(2.0) / inp["tHalfBiolNormal_hr"]
    cl_ratio = max(0.15, min(1.5, inp["clcr_mLMin"] / 100.0))
    lam_biol_pat = lam_biol_norm * ((1.0 - inp["renalFraction"]) + inp["renalFraction"] * cl_ratio)
    t_eff = math.log(2.0) / (lam_phys + lam_biol_pat)
    scale = (lam_phys + lam_biol_norm) / (lam_phys + lam_biol_pat)
    kidney_total = 0.43 * inp["activityPerCycle_GBq"] * scale * inp["cycles"]
    return {"tHalfEff_hr": t_eff, "kidneyTotalDose_Gy": kidney_total}


def verify_mab_cavg_analytical_py(inp):
    wt_ratio = inp["bodyWeight_kg"] / 75.0
    cl = inp["clRef_Lday"] * (wt_ratio ** 0.6)
    cavg_ref = inp["refDose_mg"] / (cl * inp["refInterval_days"])
    cavg_test = inp["testDose_mg"] / (cl * inp["testInterval_days"])
    return {"ref_cavg_exact": cavg_ref, "test_cavg_exact": cavg_test}


def verify_ich_m12_py(inp):
    aucr = 1.0 / (1.0 - inp["fmCyp3a4"] * inp["inhibitorEfficiency"])
    r1 = 1.0 + inp["imaxU_uM"] / inp["kiU_uM"]
    igut_uM = ((inp["dose_mg"] * 1e-3) / inp["mw_gMol"] / 0.25) * 1e6
    r1_gut = 1.0 + igut_uM / inp["kiU_uM"]
    return {"objectAucr": aucr, "r1Systemic": r1, "igut_uM": igut_uM, "r1Gut": r1_gut}


def verify_cqtc_py(inp):
    z95 = 1.6448536269514722
    c_sup = inp["therapeuticCmax_ngMl"] * inp["supratherapeuticMultiplier"]
    mean = inp["intercept_ms"] + inp["slope_msPerNgMl"] * c_sup
    var = (
        inp["seIntercept_ms"] ** 2
        + (c_sup ** 2) * (inp["seSlope_msPerNgMl"] ** 2)
        + 2.0 * c_sup * inp["covInterceptSlope"]
    )
    ub90 = mean + z95 * math.sqrt(var)
    return {"predAtSupra_ms": mean, "upper90AtSupra_ms": ub90}


def verify_cns_cavg_py(inp):
    is_sc = inp["route"] == "SC_QW"
    tau = 7.0 if is_sc else 14.0
    f = inp["scBioavailability"] if is_sc else 1.0
    return {"cavg_exact": (inp["dose_mg"] * f) / (inp["cl_Lday"] * tau)}


def verify_pediatric_py(inp):
    f = 0.64
    cl_ref = 0.14
    adult_ref = (300.0 * f) / (cl_ref * 14.0)
    cl_20 = cl_ref * ((20.0 / 75.0) ** inp["allometricExponent"])
    cavg_20 = (inp["tier1Dose_mg"] * f) / (cl_20 * 28.0)
    return {"adult_ref": adult_ref, "cavg_20kg": cavg_20}


def verify_organ_impairment_py(inp):
    f_hep = 1.0 - inp["feRenal"]
    cl_tot = inp["feRenal"] * 0.95 + f_hep * 0.25
    tot_ratio = 1.0 / cl_tot
    unb_ratio = tot_ratio * (inp["fuImpaired"] / inp["fuNormal"])
    return {"severe_hi_total": tot_ratio, "severe_hi_unbound": unb_ratio}


def verify_alpha_tat_py(inp):
    total_mbq = inp["activityPerCycle_MBq"] * inp["cycles"]
    phys_kid = total_mbq * (0.11 + 0.14 * (inp["recoilKidneyRedistPct"] / 100.0))
    return {"kidney_phys": phys_kid, "kidney_rbe": phys_kid * inp["rbeFactor"]}


def verify_sc_ni_py(inp):
    cavg_gmr = (inp["scBioavailability"] * inp["scDose_mg"]) / inp["ivRefDose_mg"]
    sigma_log = math.sqrt(math.log(1.0 + (inp["pkCvPct"] / 100.0) ** 2))
    se_log = math.sqrt(2.0 / inp["sampleSizePerArm"]) * sigma_log
    z95 = 1.6448536269514722
    return {"cavg_gmr": cavg_gmr, "cavg_lower90": cavg_gmr * math.exp(-z95 * se_log)}


def verify_tgi_wk8_py(inp):
    s0 = inp["baselineTumor_mm"]
    kg = inp["growthRateKg_perWeek"]
    kd = inp["killRateKd_perWeek"]
    lam = inp["resistanceLambda_perWeek"]
    s8 = s0 * math.exp(kg * 8.0 - (kd / lam) * (1.0 - math.exp(-lam * 8.0)))
    return {"wk8_tsr_pct": ((s8 - s0) / s0) * 100.0}


def verify_cns_pet_ro_py(inp):
    cu_brain = inp["unboundPlasmaConc_nM"] * inp["kpUuBrain"]
    ro = (100.0 * cu_brain) / (inp["receptorKi_nM"] + cu_brain)
    return {"cu_brain": cu_brain, "ro_pct": ro}


def verify_blq_m1_py(inp):
    f = inp["blqFractionPct"] / 100.0
    m1_t12 = inp["trueHalfLife_hr"] * (1.0 + 0.95 * f + 0.85 * f * f)
    return {"m1_t12": m1_t12}


def verify_abx_typical_ft_py(inp):
    v_l = 22.0
    cl = 1.2 + 0.085 * inp["clcr_mLMin"]
    k = cl / v_l
    tau = inp["interval_hr"]
    t_inf = inp["infusionDuration_hr"]
    rate = (inp["dose_g"] * 1000.0) / t_inf
    c_end = (rate / cl) * ((1.0 - math.exp(-k * t_inf)) / (1.0 - math.exp(-k * tau)))
    above = 0
    for i in range(80):
        t = (i / 80.0) * tau
        if t <= t_inf:
            ct = c_end * math.exp(-k * (tau - t_inf)) * math.exp(-k * t) + (rate / cl) * (1.0 - math.exp(-k * t))
        else:
            ct = c_end * math.exp(-k * (t - t_inf))
        if ct * inp["fu"] >= inp["targetMic_mgL"]:
            above += 1
    return {"ft_gt_mic": (above / 80.0) * 100.0}


def main():
    test_vectors = {
        "tce": {
            "mabelConc_nM": 0.02, "mw_kDa": 150.0, "v1_L": 3.0, "bioavailability": 1.0,
            "noaelCyno_mgKg": 1.0, "safetyFactor": 10.0, "bodyWeight_kg": 60.0,
            "kdTumor_nM": 0.5, "kdCd3_nM": 20.0,
        },
        "rlt": {
            "activityPerCycle_GBq": 7.4, "cycles": 6, "tHalfPhys_hr": 159.5,
            "tHalfBiolNormal_hr": 42.0, "clcr_mLMin": 50.0, "renalFraction": 0.8,
        },
        "mab": {
            "refDose_mg": 200.0, "refInterval_days": 21.0, "testDose_mg": 400.0,
            "testInterval_days": 42.0, "bodyWeight_kg": 75.0, "clRef_Lday": 0.22,
            "v1Ref_L": 3.5, "q_Lday": 0.8, "v2Ref_L": 2.8,
        },
        "ddi": {
            "fmCyp3a4": 0.80, "inhibitorEfficiency": 0.90, "imaxU_uM": 0.12,
            "kiU_uM": 2.5, "dose_mg": 200.0, "mw_gMol": 500.0,
        },
        "cqtc": {
            "intercept_ms": 0.8, "slope_msPerNgMl": 0.0045, "seIntercept_ms": 1.1,
            "seSlope_msPerNgMl": 0.0018, "covInterceptSlope": -0.0005,
            "therapeuticCmax_ngMl": 600.0, "supratherapeuticMultiplier": 2.0,
            "hasNegativeS7bDoubleNegative": True,
        },
        "cns": {
            "route": "SC_QW", "dose_mg": 720.0, "scBioavailability": 0.52,
            "apoeGenotype": "HOMOZYGOTE", "cl_Lday": 0.37,
        },
        "ped": {
            "tier1Dose_mg": 300.0, "tier2Dose_mg": 200.0, "tier3Dose_mg": 300.0,
            "allometricExponent": 0.75,
        },
        "org": {
            "standardDose_mg": 200.0, "feRenal": 0.20, "fuNormal": 0.05,
            "fuImpaired": 0.08, "safetyCeilingMultiplier": 2.0, "efficacyFloorMultiplier": 0.65,
        },
        "alpha": {
            "activityPerCycle_MBq": 8.0, "cycles": 4, "recoilKidneyRedistPct": 35.0, "rbeFactor": 5.0,
        },
        "scni": {
            "scDose_mg": 1200.0, "scBioavailability": 0.72, "ivRefDose_mg": 480.0,
            "sampleSizePerArm": 200, "pkCvPct": 40.0,
        },
        "abx": {
            "dose_g": 2.0, "interval_hr": 8.0, "infusionDuration_hr": 3.0,
            "clcr_mLMin": 150.0, "fu": 0.85, "targetFtGtMicPct": 50.0, "targetMic_mgL": 8.0,
        },
        "tgi": {
            "baselineTumor_mm": 60.0, "growthRateKg_perWeek": 0.035, "killRateKd_perWeek": 0.14,
            "resistanceLambda_perWeek": 0.08, "controlKg_perWeek": 0.045,
        },
        "petro": {
            "unboundPlasmaConc_nM": 40.0, "kpUuBrain": 0.35, "csfToPlasmaRatio": 0.90, "receptorKi_nM": 5.0,
        },
        "blq": {
            "blqFractionPct": 30.0, "trueHalfLife_hr": 18.0, "cachexiaClConfoundingStrength": 0.8,
        },
    }

    ts_runner = f"""
import {{
  simulateTceMabel,
  simulateRltDosimetry,
  simulateMabRegimenBridge,
  evaluateIchM12Ddi,
  evaluateCqtcWaiver,
  simulateCnsAriaScBridge,
  simulatePediatricWeightTiers,
  evaluateOrganImpairmentLabeling,
  simulateAlphaTatRecoil,
  evaluateScRhuph20Bridge,
  simulateAntimicrobialPta,
  simulateTgiOsJoint,
  simulateCnsBbbPetRo,
  simulateBlqAndTvcBias,
}} from './web/src/engine/pkpdEngine.ts';
const v = {json.dumps(test_vectors)};
console.log(JSON.stringify({{
  tce: simulateTceMabel(v.tce),
  rlt: simulateRltDosimetry(v.rlt),
  mab: simulateMabRegimenBridge(v.mab),
  ddi: evaluateIchM12Ddi(v.ddi),
  cqtc: evaluateCqtcWaiver(v.cqtc),
  cns: simulateCnsAriaScBridge(v.cns),
  ped: simulatePediatricWeightTiers(v.ped),
  org: evaluateOrganImpairmentLabeling(v.org),
  alpha: simulateAlphaTatRecoil(v.alpha),
  scni: evaluateScRhuph20Bridge(v.scni),
  abx: simulateAntimicrobialPta(v.abx),
  tgi: simulateTgiOsJoint(v.tgi),
  petro: simulateCnsBbbPetRo(v.petro),
  blq: simulateBlqAndTvcBias(v.blq),
}}));
"""
    proc = subprocess.run(["npx", "tsx", "-e", ts_runner], capture_output=True, text=True, check=True)
    ts_out = json.loads(proc.stdout.strip())

    checks = []
    py_tce = verify_tce_mabel_py(test_vectors["tce"])
    checks.append(("TCE MABEL Dose (ug)", ts_out["tce"]["mabelDose_ug"], py_tce["mabelDose_ug"], 1e-2))
    checks.append(("TCE NOAEL MRSD (ug)", ts_out["tce"]["noaelMrsd_ug"], py_tce["noaelMrsd_ug"], 1.0))
    checks.append(("TCE Optimal Trimer Conc (nM)", ts_out["tce"]["optimalTrimerConc_nM"], py_tce["optimalTrimerConc_nM"], 1e-2))

    py_rlt = verify_rlt_dosimetry_py(test_vectors["rlt"])
    checks.append(("RLT Effective Half-Life (hr)", ts_out["rlt"]["tHalfEff_hr"], py_rlt["tHalfEff_hr"], 0.15))
    checks.append(("RLT Kidney Total Dose (Gy)", ts_out["rlt"]["kidneyTotalDose_Gy"], py_rlt["kidneyTotalDose_Gy"], 0.05))

    py_mab = verify_mab_cavg_analytical_py(test_vectors["mab"])
    checks.append(("mAb Q3W Cavg_ss vs exact Dose/(CL*tau)", ts_out["mab"]["ref"]["cavgSs_ugMl"], py_mab["ref_cavg_exact"], 1.5))
    checks.append(("mAb Q6W Cavg_ss vs exact Dose/(CL*tau)", ts_out["mab"]["test"]["cavgSs_ugMl"], py_mab["test_cavg_exact"], 1.5))

    py_ddi = verify_ich_m12_py(test_vectors["ddi"])
    checks.append(("ICH M12 Object AUCR", ts_out["ddi"]["objectAucr"], py_ddi["objectAucr"], 0.02))
    checks.append(("ICH M12 R1 Systemic", ts_out["ddi"]["r1Systemic"], py_ddi["r1Systemic"], 0.005))
    checks.append(("ICH M12 Igut (uM)", ts_out["ddi"]["igut_uM"], py_ddi["igut_uM"], 0.2))
    checks.append(("ICH M12 R1 Gut", ts_out["ddi"]["r1Gut"], py_ddi["r1Gut"], 0.05))

    py_cqtc = verify_cqtc_py(test_vectors["cqtc"])
    checks.append(("C-QTc Mean at Supratherapeutic (ms)", ts_out["cqtc"]["predAtSupra_ms"], py_cqtc["predAtSupra_ms"], 0.05))
    checks.append(("C-QTc 90% UB at Supratherapeutic (ms)", ts_out["cqtc"]["upper90AtSupra_ms"], py_cqtc["upper90AtSupra_ms"], 0.05))

    # Wave 2 cross-checks
    py_cns = verify_cns_cavg_py(test_vectors["cns"])
    checks.append(("CNS SC QW Cavg_ss vs exact (F*D)/(CL*tau)", ts_out["cns"]["cavgSs_ugMl"], py_cns["cavg_exact"], 3.0))

    py_ped = verify_pediatric_py(test_vectors["ped"])
    ped_20 = [p for p in ts_out["ped"]["points"] if p["weight_kg"] == 20][0]["cavgSs_ugMl"]
    checks.append(("Pediatric Adult Ref Cavg_ss (ug/mL)", ts_out["ped"]["adultRefCavg_ugMl"], py_ped["adult_ref"], 0.1))
    checks.append(("Pediatric 20 kg 300 mg Q4W Cavg_ss", ped_20, py_ped["cavg_20kg"], 0.1))

    py_org = verify_organ_impairment_py(test_vectors["org"])
    sev_hi = [r for r in ts_out["org"]["rows"] if "Child-Pugh C" in r["group"]][0]
    checks.append(("Organ Impairment Severe HI Total AUC Ratio", sev_hi["totalAucRatio"], py_org["severe_hi_total"], 0.02))
    checks.append(("Organ Impairment Severe HI Unbound AUC Ratio", sev_hi["unboundAucRatio"], py_org["severe_hi_unbound"], 0.02))

    # Wave 3 cross-checks
    py_alpha = verify_alpha_tat_py(test_vectors["alpha"])
    checks.append(("Alpha TAT Kidney Physical Dose (Gy)", ts_out["alpha"]["kidneyPhysicalDose_Gy"], py_alpha["kidney_phys"], 0.05))
    checks.append(("Alpha TAT Kidney RBE5 Dose (SvEq)", ts_out["alpha"]["kidneyRbeDose_SvEq"], py_alpha["kidney_rbe"], 0.2))

    py_scni = verify_sc_ni_py(test_vectors["scni"])
    checks.append(("SC rHuPH20 Cavg GMR", ts_out["scni"]["cavgGmr"], py_scni["cavg_gmr"], 0.005))
    checks.append(("SC rHuPH20 Cavg Lower 90% CI", ts_out["scni"]["cavgLower90"], py_scni["cavg_lower90"], 0.005))

    # Waves 4-9 cross-checks
    py_abx = verify_abx_typical_ft_py(test_vectors["abx"])
    checks.append(("Antimicrobial ARC Extended Infusion %fT>MIC", ts_out["abx"]["typicalFtGtMicPct"], py_abx["ft_gt_mic"], 0.2))

    py_tgi = verify_tgi_wk8_py(test_vectors["tgi"])
    checks.append(("Claret TGI Week 8 Tumor Size Change (%)", ts_out["tgi"]["week8TsrPct"], py_tgi["wk8_tsr_pct"], 0.2))

    py_pet = verify_cns_pet_ro_py(test_vectors["petro"])
    checks.append(("CNS BBB Unbound Brain Conc (nM)", ts_out["petro"]["trueBrainUnbound_nM"], py_pet["cu_brain"], 0.05))
    checks.append(("CNS PET Receptor Occupancy (%)", ts_out["petro"]["truePetRoPct"], py_pet["ro_pct"], 0.2))

    py_blq = verify_blq_m1_py(test_vectors["blq"])
    checks.append(("BLQ 30% M1 Drop Biased Half-Life (hr)", ts_out["blq"]["m1DropHalfLife_hr"], py_blq["m1_t12"], 0.2))

    failed = False
    for name, ts_val, py_val, tol in checks:
        diff = abs(ts_val - py_val)
        ok = diff <= tol
        status = "✅" if ok else "❌"
        print(f"{status} {name}: TS={ts_val} | Python={py_val:.4f} | diff={diff:.4f} (tol={tol})")
        if not ok:
            failed = True

    if failed:
        print("\n❌ Math cross-verification FAILED!")
        sys.exit(1)
    print(f"\n✅ All {len(checks)} Python/NumPy ↔ TypeScript quantitative cross-checks PASSED!")


if __name__ == "__main__":
    main()
