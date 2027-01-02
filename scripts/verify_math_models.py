#!/usr/bin/env python3
"""
Independent Python mathematical cross-verification script for ClinPharm_PMx_edu.
Verifies analytical formulas, unit conversions, ODE conservation/steady-state
properties, and selected outputs of the TypeScript engines. The check count
is versioned in library/numericalChecks.json. Some checks share model
assumptions; cross-language agreement does not validate clinical predictions.
"""

import json
import math
import subprocess
from pathlib import Path
import sys
from statistics import NormalDist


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


def verify_optimus_py(inp):
    d = inp["selectedDose_mg"]
    auc = (inp["aucMax_ugHrMl"] * d) / (inp["d50Abs_mg"] + d)
    orr = (inp["emaxOrrPct"] * (auc ** 1.5)) / ((inp["ec50Eff_ugHrMl"] ** 1.5) + (auc ** 1.5))
    logit = -2.6 + 0.022 * auc + inp["giToxSlopePer100mg"] * (d / 100.0)
    ae = 100.0 / (1.0 + math.exp(-logit))
    return {"auc": auc, "orr": orr, "ae": ae, "cui": orr - 1.2 * ae}


def verify_adc_cmax_py(inp):
    dose_mg = inp["dose_mgKg"] * 70.0
    # Cycle 1 initial Cmax = Dose / V_adc (3.2 L); finite accumulation through the third dose
    k_tot = (0.42 / 3.2) + inp["linkerDeconjRate_perDay"]
    acc_c3 = 1.0 + math.exp(-k_tot * 21.0) + math.exp(-k_tot * 42.0)
    return {"adc_cmax_c3": (dose_mg / 3.2) * acc_c3}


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


def verify_sirna_py(inp):
    k_risc = math.log(2.0) / 95.0
    k_out = math.log(2.0) / 7.0
    dt = 0.5
    steps = int(360 / dt)
    first_maintenance_anchor = 90 if inp["includeMonth3Booster"] else 0
    interval = round(inp["maintenanceInterval_days"] / dt)
    dose_steps = {0, *range(int(first_maintenance_anchor / dt), steps + 1, interval)}
    r, ldl = 0.0, 100.0
    day180_red, day360_red = 0.0, 0.0
    for s in range(steps + 1):
        if s in dose_steps:
            r += 100.0 * (inp["dose_mg"] / 284.0) * inp["hepaticUptakeFactor"]
        if s == int(180 / dt):
            day180_red = 100.0 - ldl
        if s == steps:
            day360_red = 100.0 - ldl
        def dv(rr, ll):
            inh = 0.58 * rr / (14.0 + rr)
            return (-k_risc * rr, k_out * 100.0 * (1.0 - inh) - k_out * ll)
        k1 = dv(r, ldl)
        k2 = dv(r + 0.5*dt*k1[0], ldl + 0.5*dt*k1[1])
        k3 = dv(r + 0.5*dt*k2[0], ldl + 0.5*dt*k2[1])
        k4 = dv(r + dt*k3[0], ldl + dt*k3[1])
        r = max(0.0, r + (dt/6.0)*(k1[0]+2*k2[0]+2*k3[0]+k4[0]))
        ldl = max(25.0, min(100.0, ldl + (dt/6.0)*(k1[1]+2*k2[1]+2*k3[1]+k4[1])))
    return {"day180_red": day180_red, "day360_red": day360_red}


def verify_cart_py(inp):
    rho = 0.72 if inp["lymphodepletionAdequate"] else 0.42
    tmax = 10.0 if inp["lymphodepletionAdequate"] else 12.0
    seed = 18.0 * ((inp["infusedDose_millions"] / 100.0) ** 0.2) * (0.55 + 0.75 * inp["baselineTumorBurden"])
    cmax = seed * math.exp(rho * tmax)
    day90 = cmax * (0.92 * math.exp(-0.16 * (90.0 - tmax)) + 0.08 * math.exp(-0.008 * (90.0 - tmax)))
    def density(t):
        if t <= tmax:
            return seed * math.exp(rho * t)
        return cmax * (0.92 * math.exp(-0.16 * (t - tmax)) + 0.08 * math.exp(-0.008 * (t - tmax)))
    area = math.fsum(density((i + 0.5) / 4096) for i in range(28 * 4096)) / 4096
    return {"cmax_expected": cmax, "day90_expected": day90, "area": area}


def verify_pediatric_py(inp):
    f = 0.64
    cl_ref = 0.14
    adult_ref = (300.0 * f) / (cl_ref * 14.0)
    cl_20 = cl_ref * ((20.0 / 75.0) ** inp["allometricExponent"])
    cavg_20 = (inp["tier1Dose_mg"] * f) / (cl_20 * 28.0)
    return {"adult_ref": adult_ref, "cavg_20kg": cavg_20}


def verify_ada_py(inp):
    # Direct quadrature of instantaneous elimination, including the onset week.
    c = 0.0
    for i in range(52 * 1024):
        if i % 2048 == 0:
            c += 150 * 0.65 / 5
        age = max(0, (i + 0.5) / 1024 - inp["adaOnsetWeek"])
        factor = 1 + (inp["adaClMultiplier"] - 1) * (1 - math.exp(-age / 6))
        c *= math.exp(-0.35 * factor / 1024)
    return c


def verify_organ_impairment_py(inp):
    f_hep = 1.0 - inp["feRenal"]
    # Normalize reference unbound clearance to 1 L/h, then calculate total
    # clearance separately for each group at a common unit dose.
    normal = inp["fuNormal"]
    impaired = inp["fuImpaired"] * (inp["feRenal"] * 0.95 + f_hep * 0.25)
    tot_ratio = normal / impaired
    unb_ratio = (inp["fuImpaired"] / impaired) / (inp["fuNormal"] / normal)
    return {"severe_hi_total": tot_ratio, "severe_hi_unbound": unb_ratio}


def verify_protac_hook_py(inp):
    # Optimal ternary complex concentration occurs at geometric mean sqrt(Kd_T * Kd_E3)
    opt_cu = math.sqrt(inp["kdTarget_nM"] * inp["kdE3_nM"])
    # Superpose discrete oral doses. Independently integrate the turnover
    # equation with a midpoint exponential step rather than Runge–Kutta.
    kd = math.log(2) / inp["targetResynthHalfLife_hr"]
    ka, ke = 0.6, math.log(2) / 12
    scale = inp["dose_mg"] * inp["foodMultiplier"] / 300 * 1e6 / 750 * ka / (ka - ke)

    def drive(t):
        c = scale * sum(math.exp(-ke * (t - dose)) - math.exp(-ka * (t - dose))
                        for dose in range(0, 168, 24) if dose < t)
        inverse = (1 + inp["kdTarget_nM"] / c) * (1 + c / inp["kdE3_nM"])
        return inp["cooperativityAlpha"] / (inp["cooperativityAlpha"] + inverse)

    protein = 100
    for step in range(168 * 512):
        rate = kd + 0.45 * drive((step + 0.5) / 512)
        equilibrium = 100 * kd / rate
        protein = equilibrium + (protein - equilibrium) * math.exp(-rate / 512)
    return {"opt_cu_nM": opt_cu, "drive": 100 * drive(168), "remaining": protein}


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


def verify_food_rba_py(inp):
    return {
        "fasted_tab": inp["tabletFrelVsFfp"],
        "low_fat_tab": inp["tabletFrelVsFfp"] * inp["lowFatFoodFactor"],
        "high_fat_tab": inp["tabletFrelVsFfp"] * inp["highFatFoodFactor"],
    }


def verify_abx_typical_ft_py(inp):
    # Independent midpoint counts, including the full deterministic cohort.
    tau = inp["interval_hr"]
    duration = inp["infusionDuration_hr"]
    rate = inp["dose_g"] * 1000.0 / duration
    def fraction(z, n):
        cl = (1.2 + 0.085 * inp["clcr_mLMin"]) * math.exp(0.30 * z)
        k = cl / 22
        end = rate / cl * (1 - math.exp(-k * duration)) / (1 - math.exp(-k * tau))
        start = end * math.exp(-k * (tau - duration))
        count = 0
        for i in range(n):
            t = (i + 0.5) * tau / n
            if t <= duration:
                c = rate / cl + (start - rate / cl) * math.exp(-k * t)
            else:
                c = end * math.exp(-k * (t - duration))
            count += c * inp["fu"] > inp["targetMic_mgL"]
        return 100 * count / n

    hits = sum(fraction(NormalDist().inv_cdf(p / 100), 32768) >= inp["targetFtGtMicPct"]
               for p in range(1, 100))
    return {"ft_gt_mic": fraction(0, 200000), "pta": 100 * hits / 99}


def verify_lai_flipflop_py(inp):
    ka = math.log(2.0) / inp["absorptionHalfLife_days"]
    kel = math.log(2.0) / inp["eliminationHalfLife_days"]
    stop = inp["nDosesBeforeStop"] * 56

    # Superpose individual doses directly at each observation time. Writing
    # the Bateman function with sinh(x)/x gives a removable limit of 1 at x=0.
    def single(age):
        x = 0.5 * (kel - ka) * age
        sinhc = math.sinh(x) / x if x else 1.0
        fraction = ka * age * math.exp(-0.5 * (ka + kel) * age) * sinhc
        return inp["dose_mg"] * fraction * 1000.0 / 12.0

    def concentration(day):
        return sum(single(day - d) for d in range(0, min(stop, day), 56))

    return {
        "apparent_t12": max(inp["absorptionHalfLife_days"], inp["eliminationHalfLife_days"]),
        "pre_last": concentration(stop - 56),
        "weekly": [(day, concentration(day)) for day in range(0, stop + 301, 7)],
    }


def verify_tgi_wk8_py(inp):
    s0 = inp["baselineTumor_mm"]
    kg = inp["growthRateKg_perWeek"]
    kd = inp["killRateKd_perWeek"]
    lam = inp["resistanceLambda_perWeek"]
    dt = 1 / 4096
    size = smallest = s0
    for i in range(36 * 4096):
        size *= math.exp(dt * (kg - kd * math.exp(-lam * (i + 0.5) * dt)))
        smallest = min(size, smallest)
        if i + 1 == 8 * 4096:
            s8 = size
    return {"wk8_tsr_pct": 100 * (s8 / s0 - 1), "nadir": 100 * (smallest / s0 - 1)}


def verify_tmdd_qss_py(inp):
    v = 4.5
    # Integrate dt/dC by partial fractions and invert elapsed time by bisection.
    c0 = inp["dose_mg"] / v
    a, b, k = inp["clLinear_Lday"] / v, inp["vmax_mgDay"] / v, inp["kss_ugMl"]
    d = a * k + b
    lo, hi = 0.0, c0
    for _ in range(100):
        c = (lo + hi) / 2
        days = k / d * math.log(c0 / c) + b / (a * d) * math.log((a * c0 + d) / (a * c + d))
        if days > 14:
            lo = c
        else:
            hi = c
    occ = 100.0 * c / (inp["kss_ugMl"] + c)
    eff_cl = inp["clLinear_Lday"] + inp["vmax_mgDay"] / (inp["kss_ugMl"] + c)
    return {"day14_trough": c, "occ_pct": occ, "eff_cl": eff_cl}


def verify_covalent_to_py(inp):
    ka = 1.1
    kel = math.log(2.0) / inp["plasmaHalfLife_hr"]
    kdeg = math.log(2.0) / inp["targetResynthHalfLife_hr"]
    # Superpose Bateman curves and use the local exponential solution for binding.
    def plasma(t):
        ages = [t - n * inp["dosingInterval_hr"] for n in range(math.ceil(t / inp["dosingInterval_hr"]))]
        return inp["dose_mg"] * 0.45 * ka * sum(
            (math.exp(-kel * age) - math.exp(-ka * age)) / (ka - kel)
            if ka != kel else age * math.exp(-ka * age) for age in ages)

    occ = 0.0
    trough = 96 - (96 % inp["dosingInterval_hr"])
    for i in range(int(trough * 512)):
        rate = inp["kinactOverKi_perHrNm"] * plasma((i + 0.5) / 512)
        target = 100 * rate / (rate + kdeg)
        occ = target + (occ - target) * math.exp(-(rate + kdeg) / 512)
    return {"trough_occ": occ, "plasma": plasma(trough)}


def verify_fcrn_igg_py(inp):
    # Piecewise exponential approach to a moving equilibrium, not Euler/RK4.
    days = [0, 7, 14, 21, 56, 63, 70, 77] if inp["regimen"] == "CYCLIC_4QW_Q8W" else list(range(0, 112, 14))
    igg, minimum, area = 100.0, 100.0, 0.0
    for i in range(112 * 512):
        t = (i + 0.5) / 512
        drug = 2.5 * inp["dose_mgKg"] * sum(2 ** (-(t - d) / 4.5) for d in days if d < t)
        boost = 1 + (inp["maxCatabolismBoost"] - 1) * drug / (4 + drug)
        after = 100 / boost + (igg - 100 / boost) * 2 ** (-boost / (21 * 512))
        minimum = min(minimum, after)
        area += (100 - (igg + after) / 2) / 512
        igg = after
        if i + 1 == 56 * 512:
            day56 = 100 - igg
    return {"nadir_red_pct": 100 - minimum, "day56": day56, "mean": area / 112}


def verify_cns_pet_ro_py(inp):
    cu_brain = inp["unboundPlasmaConc_nM"] * inp["kpUuBrain"]
    ro = (100.0 * cu_brain) / (inp["receptorKi_nM"] + cu_brain)
    return {"cu_brain": cu_brain, "ro_pct": ro}


def verify_blq_m1_py(inp):
    f = inp["blqFractionPct"] / 100.0
    m1_t12 = inp["trueHalfLife_hr"] * (1.0 + 0.95 * f + 0.85 * f * f)
    return {"m1_t12": m1_t12}


def normal_cdf_py(z):
    return 0.5 * (1.0 + math.erf(z / math.sqrt(2.0)))


def verify_mbma_pos_py(inp):
    pbo = 14.0
    hill = 1.25
    d = inp["candidateDose_mg"]
    pred = min(96.0, pbo + (inp["candidateEmaxPct"] * (d ** hill)) / ((inp["candidateEd50_mg"] ** hill) + (d ** hill)))
    delta = pred - inp["socResponsePct"]
    pc = pred / 100.0
    ps = inp["socResponsePct"] / 100.0
    samp_var = ((pc * (1.0 - pc) + ps * (1.0 - ps)) / max(inp["phase3SampleSizePerArm"], 20)) * 10000.0
    pred_sd = math.sqrt(samp_var + inp["betweenTrialTauPct"] ** 2 + 9.0)
    return {
        "pred_pct": pred,
        "prob_beat_soc": normal_cdf_py(delta / pred_sd) * 100.0,
        "prob_beat_tpp": normal_cdf_py((delta - inp["tppMarginPct"]) / pred_sd) * 100.0,
    }


def verify_friberg_py(inp):
    ktr = 4.0 / inp["mtt_hr"]
    kel = math.log(2.0) / 28.0
    vpk = 40.0
    tau_hr = 336 if inp["schedule"] == "Q14D" else (504 if inp["schedule"] == "Q21D" else 672)
    total_hr = tau_hr * 2
    dt = 1.0
    c, p, t1, t2, t3, ci = 0.0, inp["baselineAnc"], inp["baselineAnc"], inp["baselineAnc"], inp["baselineAnc"], inp["baselineAnc"]
    nadir = inp["baselineAnc"]
    for hr in range(total_hr + 1):
        if hr % tau_hr == 0 and hr < total_hr:
            c += inp["dose_mg"] / vpk
        nadir = min(nadir, ci)
        def dv(cc, pp, r1, r2, r3, cr):
            ed = min(0.95, inp["drugSlope_perUgMl"] * cc)
            fb = (inp["baselineAnc"] / max(cr, 0.05)) ** inp["feedbackGamma"]
            return (-kel*cc, ktr*pp*(1.0-ed)*fb - ktr*pp, ktr*(pp-r1), ktr*(r1-r2), ktr*(r2-r3), ktr*(r3-cr))
        k1 = dv(c, p, t1, t2, t3, ci)
        k2 = dv(c+0.5*dt*k1[0], p+0.5*dt*k1[1], t1+0.5*dt*k1[2], t2+0.5*dt*k1[3], t3+0.5*dt*k1[4], ci+0.5*dt*k1[5])
        k3 = dv(c+0.5*dt*k2[0], p+0.5*dt*k2[1], t1+0.5*dt*k2[2], t2+0.5*dt*k2[3], t3+0.5*dt*k2[4], ci+0.5*dt*k2[5])
        k4 = dv(c+dt*k3[0], p+dt*k3[1], t1+dt*k3[2], t2+dt*k3[3], t3+dt*k3[4], ci+dt*k3[5])
        c = max(0.0, c + (dt/6.0)*(k1[0]+2*k2[0]+2*k3[0]+k4[0]))
        p = max(0.02, p + (dt/6.0)*(k1[1]+2*k2[1]+2*k3[1]+k4[1]))
        t1 = max(0.02, t1 + (dt/6.0)*(k1[2]+2*k2[2]+2*k3[2]+k4[2]))
        t2 = max(0.02, t2 + (dt/6.0)*(k1[3]+2*k2[3]+2*k3[3]+k4[3]))
        t3 = max(0.02, t3 + (dt/6.0)*(k1[4]+2*k2[4]+2*k3[4]+k4[4]))
        ci = max(0.02, ci + (dt/6.0)*(k1[5]+2*k2[5]+2*k3[5]+k4[5]))
    z_g4 = math.log(0.5 / max(nadir, 0.05)) / 0.43
    return {"nadir_anc": nadir, "g4_risk_pct": normal_cdf_py(z_g4) * 100.0}


def verify_dopt_fim_py(inp):
    dose, cl, v, ka = 100.0, 5.0, 50.0, 1.0
    sig = inp["propResidualCvPct"] / 100.0
    def cf(t, c_v, v_v, k_v):
        ke = c_v / v_v
        return (dose * k_v / (v_v * (k_v - ke))) * (math.exp(-ke * t) - math.exp(-k_v * t))
    def eval_sch(times):
        fim = [[0.0]*3 for _ in range(3)]
        eps = 1e-4
        for t in times:
            c0 = max(cf(t, cl, v, ka), 1e-4)
            vk = (sig * c0) ** 2 + 0.002 ** 2
            j = [
                (cf(t, cl*(1+eps), v, ka) - cf(t, cl*(1-eps), v, ka)) / (2*cl*eps),
                (cf(t, cl, v*(1+eps), ka) - cf(t, cl, v*(1-eps), ka)) / (2*v*eps),
                (cf(t, cl, v, ka*(1+eps)) - cf(t, cl, v, ka*(1-eps))) / (2*ka*eps),
            ]
            for r in range(3):
                for c_i in range(3):
                    fim[r][c_i] += (inp["nSubjects"] / vk) * j[r] * j[c_i]
        a,b,c_m = fim[0]; d,e,f_m = fim[1]; g,h,i_m = fim[2]
        det = a*(e*i_m - f_m*h) - b*(d*i_m - f_m*g) + c_m*(d*h - e*g)
        inv00 = (e*i_m - f_m*h) / det
        inv11 = (a*i_m - c_m*g) / det
        inv22 = (a*e - b*d) / det
        return det, (math.sqrt(inv00)/cl)*100.0, (math.sqrt(inv11)/v)*100.0, (math.sqrt(inv22)/ka)*100.0
    det_d, cl_rse, v_rse, ka_rse = eval_sch([0.5, 2.5, 8.0, 24.0])
    det_ref, _, _, _ = eval_sch([0.25, 0.5, 1.0, 2.0, 3.0, 4.0, 6.0, 8.0, 12.0, 24.0])
    return {"cl_rse": cl_rse, "ka_rse": ka_rse, "d_eff": ((det_d / det_ref) ** (1.0/3.0)) * 100.0}


def verify_disease_prog_rtte_py(inp):
    alpha = inp["naturalSlopePerYear"] / 12.0
    f_slow = inp["drugEffectPct"] / 100.0
    switch = min(24, inp["delayedStartSwitchMonth"])
    if inp["mechanism"] == "DISEASE_MODIFYING_SLOPE":
        m24_delta = alpha * f_slow * switch
    else:
        def offset(months):
            return 0.55 * inp["drugEffectPct"] / 30 * (1 - math.exp(-0.55 * months))
        m24_delta = offset(24) - offset(24 - switch)
    hr = max(0.08, 1.0 - f_slow * 1.45)
    return {"m24_delta": m24_delta, "active_rate": inp["baselineAnnualEventRate"] * hr}


def verify_pbpk_tdi_py(inp):
    kdeg_h = math.log(2.0) / inp["cyp3a4HalfLife_hr"]
    kdeg_g = math.log(2.0) / 24.0
    e_h, e_g = 1.0, 1.0
    dt = 1.0
    d14_end = 14 * 24
    total_hr = 24 * 24
    d14_aucr, d14_hep, w3_aucr = 1.0, 100.0, 1.0
    def calc_aucr(eh, eg):
        cl_r = 1.0 - inp["victimFmCyp3a4"] + inp["victimFmCyp3a4"] * eh
        fg = 1.0 / (1.0 + ((1.0 - inp["victimFgBaseline"]) / inp["victimFgBaseline"]) * eg)
        return (fg / inp["victimFgBaseline"]) / cl_r
    def deriv(e, kd, conc):
        ind = (inp["emaxInduction"] * conc / (inp["ec50Ind_uM"] + conc)) if (conc > 0 and inp["emaxInduction"] > 0) else 0.0
        tdi = (inp["kinact_perHr"] * conc / (inp["ki_uM"] + conc)) if (conc > 0 and inp["kinact_perHr"] > 0) else 0.0
        return kd * (1.0 + ind) - (kd + tdi) * e
    for hr in range(total_hr + 1):
        ih = inp["inhibitorConc_uM"] if hr < d14_end else 0.0
        ig = (inp["inhibitorConc_uM"] * 4.0) if hr < d14_end else 0.0
        if hr == d14_end:
            d14_aucr = calc_aucr(e_h, e_g)
            d14_hep = e_h * 100.0
        if hr == d14_end + 72:
            w3_aucr = calc_aucr(e_h, e_g)
        for_h = lambda x: deriv(x, kdeg_h, ih)
        k1 = for_h(e_h); k2 = for_h(e_h+0.5*dt*k1); k3 = for_h(e_h+0.5*dt*k2); k4 = for_h(e_h+dt*k3)
        e_h += (dt/6.0)*(k1+2*k2+2*k3+k4)
        for_g = lambda x: deriv(x, kdeg_g, ig)
        g1 = for_g(e_g); g2 = for_g(e_g+0.5*dt*g1); g3 = for_g(e_g+0.5*dt*g2); g4 = for_g(e_g+dt*g3)
        e_g += (dt/6.0)*(g1+2*g2+2*g3+g4)
    return {"d14_aucr": d14_aucr, "d14_hep": d14_hep, "w3_aucr": w3_aucr}


def verify_joint_bm_os_py(inp):
    # Simpson quadrature at 1/1024 month, exact horizon, no HR floor.
    lam = inp["resistanceRate_perMo"]
    def biomarker(t, kill):
        exposure = (1 - math.exp(-lam * t)) / lam if lam else t
        return min(120, inp["baselineMProtein_gL"] * math.exp(inp["regrowthRate_perMo"] * t - kill * exposure))

    def cumulative(months, kill):
        n = 1024 * months
        def hazard(i):
            return 0.012 * math.exp(inp["hazardAlphaLink"] * biomarker(i / 1024, kill))
        interior = math.fsum((4 if i % 2 else 2) * hazard(i) for i in range(1, n))
        return (hazard(0) + interior + hazard(n)) / (3 * 1024)

    kill = inp["drugKillRate_perMo"]
    nadir = min(biomarker(i / 1024, kill) for i in range(36 * 1024 + 1))
    ratio = cumulative(36, kill) / cumulative(36, 0.45 * kill)
    return {"nadir": nadir, "m24_os": 100 * math.exp(-cumulative(24, kill)),
            "ratio": ratio, "discounted": ratio * math.exp(-0.075 * inp["landmarkMonth"])}


def verify_local_pbbm_py(inp):
    jmax = (inp["testViscosityRatio"] ** -0.32) * (inp["testSolubilityRatio"] ** 0.85)
    auc = (inp["testViscosityRatio"] ** -0.26) * (inp["testSolubilityRatio"] ** 0.85)
    sig = math.sqrt(math.log(1.0 + (inp["ivptInterDonorCvPct"] / 100.0) ** 2))
    se = math.sqrt(0.55 * (2.0 / max(inp["nDonorsPerArm"], 6))) * sig
    z95 = 1.6448536269514722
    return {"jmax": jmax, "auc": auc, "ci_lo": auc * math.exp(-z95 * se)}


def verify_mcp_mod_py(inp):
    doses = [0.0, 10.0, 30.0, 100.0, 300.0]
    mu = []
    for d in doses:
        if d <= 0:
            mu.append(0.0)
        elif inp["trueShape"] == "QUADRATIC_UMBRELLA":
            x = d / 150.0
            mu.append(inp["emaxEffect"] * max(0.0, (x - 0.55 * x * x) / 0.454545))
        elif inp["trueShape"] == "EMAX":
            mu.append(inp["emaxEffect"] * d / (inp["ed50_mg"] + d))
        else:
            mu.append(inp["emaxEffect"] * (d / 300.0))
    cands = [
        lambda d: d / (30.0 + d),
        lambda d: (d ** 3) / ((60.0 ** 3) + (d ** 3)),
        lambda d: max(0.0, d / 150.0 - 0.52 * ((d / 150.0) ** 2)),
        lambda d: d / 300.0,
    ]
    t_vals = []
    for fn in cands:
        f = [fn(d) for d in doses]
        fm = sum(f) / len(f)
        cen = [v - fm for v in f]
        nrm = math.sqrt(sum(v * v for v in cen))
        c = [v / nrm for v in cen]
        t_vals.append((math.sqrt(inp["nPerArm"]) / inp["residualSd"]) * sum(ci * mi for ci, mi in zip(c, mu)))
    max_pw = max(mu[1:]) / (inp["residualSd"] * math.sqrt(2.0 / inp["nPerArm"]))
    return {"max_t": max(t_vals), "max_pw": max_pw}


def verify_neonatal_ontogeny_py(inp):
    pma = inp["postmenstrualAge_wk"]
    wt = inp["bodyWeight_kg"]
    fren = (pma ** 3.4) / ((47.7 ** 3.4) + (pma ** 3.4))
    eff = max(pma - 24.0, 0.5)
    fhep = 0.08 + 0.92 * ((eff ** 2.6) / ((20.5 ** 2.6) + (eff ** 2.6)))
    fcomb = inp["fractionRenal"] * fren + (1.0 - inp["fractionRenal"]) * fhep
    fsize = (wt / 70.0) ** 0.75
    true_cl = 6.0 * fsize * fcomb
    naive_cl = 6.0 * fsize
    daily_dose = inp["proposedDose_mgKg"] * wt * (24.0 / inp["dosingInterval_hr"])
    auc24 = daily_dose / true_cl
    return {"fcomb_pct": fcomb * 100.0, "fold": naive_cl / true_cl, "auc24": auc24}


def verify_vaccine_cop_py(inp):
    ks = math.log(2.0) / inp["slpcHalfLife_days"]
    kl = math.log(2.0) / inp["llpcHalfLife_days"]
    def ve_at(m, ic50):
        td = m * 30.0
        raw = inp["peakTiterRatioVsConv"] * ((1.0 - inp["llpcFraction"]) * math.exp(-ks * td) + inp["llpcFraction"] * math.exp(-kl * td))
        if inp["boosterMonth"] > 0 and m >= inp["boosterMonth"]:
            dt = (m - inp["boosterMonth"]) * 30.0
            bl = min(0.55, inp["llpcFraction"] * 1.5)
            raw += (inp["peakTiterRatioVsConv"] * 1.6) * ((1.0 - bl) * math.exp(-ks * dt) + bl * math.exp(-kl * dt))
        eff = max(raw / inp["variantFoldDrop"], 1e-6)
        z = 3.0 * (math.log10(eff) - math.log10(ic50))
        return 100.0 / (1.0 + math.exp(-z))
    return {
        "ve_infection_m6": ve_at(6, 0.202),
        "ve_infection_m12": ve_at(12, 0.202),
        "ve_sev_m12": ve_at(12, 0.030),
    }


def verify_pulmonary_oip_py(inp):
    imp = inp["mmad_um"] * inp["mmad_um"] * inp["pifr_Lmin"]
    fsw = max(0.20, min(0.85, 0.25 + 0.55 * (imp / (imp + 950.0))))
    flung = max(0.05, 0.92 - fsw)
    cshare = max(0.22, min(0.82, 0.22 + 0.14 * (inp["mmad_um"] - 1.5)))
    fc = flung * cshare
    fp = flung * (1.0 - cshare)
    kd = inp["dissolutionRate_perHr"]
    km = inp["mccRate_perHr"]
    lung_f = (fc * (kd / (kd + km)) + fp) * 100.0

    def run_rk4(f_oral):
        sc, dc, sp, dp, gut, sys_a = 500.0 * fc, 0.0, 500.0 * fp, 0.0, 500.0 * fsw, 0.0
        dt = 0.002
        ke = 55.0 / 120.0
        def deriv(y):
            ysc, ydc, ysp, ydp, yg, ys = y
            return [
                -(kd + km) * ysc,
                kd * ysc - 1.8 * ydc,
                -kd * ysp,
                kd * ysp - 3.2 * ydp,
                km * ysc - 1.0 * yg,
                1.8 * ydc + 3.2 * ydp + f_oral * 1.0 * yg - ke * ys,
            ]
        auc, prev_c, cmax = 0.0, 0.0, 0.0
        for s in range(round(24 / dt) + 1):
            c = (sys_a * 1000.0) / 120.0
            if c > cmax:
                cmax = c
            if s > 0:
                auc += 0.5 * (prev_c + c) * dt
            prev_c = c
            y = [sc, dc, sp, dp, gut, sys_a]
            k1 = deriv(y)
            k2 = deriv([y[i] + 0.5 * dt * k1[i] for i in range(6)])
            k3 = deriv([y[i] + 0.5 * dt * k2[i] for i in range(6)])
            k4 = deriv([y[i] + dt * k3[i] for i in range(6)])
            sc, dc, sp, dp, gut, sys_a = [y[i] + (dt / 6.0) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) for i in range(6)]
        return cmax, auc

    cmax_b, auc_b = run_rk4(0.0)
    _, auc_u = run_rk4(inp["oralBioavailabilityPct"] / 100.0)
    return {"lung_f_pct": lung_f, "cmax_blk": cmax_b, "auc_blk": auc_b, "gi_pct": ((auc_u - auc_b) / auc_u) * 100.0}


def verify_fih_start_dose_py(inp):
    km = {"RAT": 6.0, "DOG": 20.0, "CYNO": 12.0}[inp["toxSpecies"]]
    hed = inp["noaelOrStd10_mgKg"] * (km / 37.0) * 60.0
    mrsd = hed / inp["safetyFactor"]
    s9 = hed / (10.0 if inp["toxSpecies"] == "RAT" else 6.0)
    volume = inp["v1_L"] if inp["modalityMode"] == "HIGH_RISK_BIOLOGIC" else 24 * inp["predHumanCl_Lhr"]
    # Integrate in nmol first. One nmol of a compound of mass M Da weighs M ng.
    nmol = inp["humanEc20_nM"] * volume
    mabel = nmol * inp["mw_Da"] * 1e-6
    return {"hed": hed, "mrsd": mrsd, "s9": s9, "mabel": mabel}


def verify_human_pk_ivive_py(inp):
    wts = [0.25, 5.0, 10.0]
    cls = [inp["ratCl_mLminKg"] * 0.25, inp["cynoCl_mLminKg"] * 5.0, inp["dogCl_mLminKg"] * 10.0]
    def ols(xs, ys):
        lx = [math.log(v) for v in xs]
        ly = [math.log(v) for v in ys]
        mx, my = sum(lx) / 3.0, sum(ly) / 3.0
        b = sum((x - mx) * (y - my) for x, y in zip(lx, ly)) / sum((x - mx) ** 2 for x in lx)
        a = math.exp(my - b * mx)
        return a, b
    a, b = ols(wts, cls)
    simple_cl = (a * (70.0 ** b) * 60.0) / 1000.0
    cyno_fu = (inp["cynoCl_mLminKg"] * 5.0 * ((70.0 / 5.0) ** 0.75) * inp["fuHumanToCynoRatio"] * 60.0) / 1000.0
    cl_int = inp["hepClint_uLmin1e6"] * 1e-6 * 216000.0 * 60.0
    ivive = (90.0 * 0.15 * cl_int) / (90.0 + 0.15 * cl_int)
    ao_true = (90.0 * 0.15 * cl_int * (1.0 + 2.2 * inp["nonCypAoFraction"])) / (90.0 + 0.15 * cl_int * (1.0 + 2.2 * inp["nonCypAoFraction"]))
    return {"b": b, "simple_cl": simple_cl, "cyno_fu": cyno_fu, "ivive": ivive, "ao_true": ao_true}


def verify_fih_sad_mad_py(inp):
    ke = math.log(2.0) / inp["halfLife_hr"]
    rac = 1.0 / (1.0 - math.exp(-ke * inp["dosingInterval_hr"]))
    c4_multiplier = {"TWO_FOLD_STANDARD": 8, "MODIFIED_FIBONACCI": 5, "ATD_THEN_BOIN": 6}
    c4_dose = inp["startDose_mg"] * c4_multiplier[inp["escalationScheme"]]
    c4_mad = 1.8 * (c4_dose ** inp["powerBeta"]) * rac
    return {"rac": rac, "c4_mad": c4_mad}


def verify_fih_safety_mist_py(inp):
    cu = inp["humanCmaxTotal_uM"] * inp["fuHuman"]
    margin = inp["hergIc50_uM"] / cu
    shift = inp["fuHuman"] / inp["fuToxSpecies"]
    return {"cu": cu, "margin": margin, "shift": shift}


def main():
    test_vectors = {
        "tce": {
            "mabelConc_nM": 0.02, "mw_kDa": 150.0, "v1_L": 3.0, "bioavailability": 1.0,
            "noaelCyno_mgKg": 1.0, "safetyFactor": 10.0, "bodyWeight_kg": 60.0,
            "kdTumor_nM": 0.5, "kdCd3_nM": 20.0,
        },
        "optimus": {
            "selectedDose_mg": 480.0, "aucMax_ugHrMl": 95.0, "d50Abs_mg": 140.0,
            "emaxOrrPct": 48.0, "ec50Eff_ugHrMl": 22.0, "giToxSlopePer100mg": 0.28, "tabletStrength_mg": 120.0,
        },
        "adc": {
            "dose_mgKg": 5.4, "dar": 8.0, "ddiAucFactor": 1.22, "renalFactor": 1.0, "linkerDeconjRate_perDay": 0.035,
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
        "sirna": {
            "includeMonth3Booster": True, "maintenanceInterval_days": 180.0, "dose_mg": 284.0,
            "plasmaHalfLife_hr": 9.0, "hepaticUptakeFactor": 1.0,
        },
        "cart": {
            "infusedDose_millions": 100.0, "baselineTumorBurden": 1.0, "lymphodepletionAdequate": True, "tocilizumabGiven": False,
        },
        "ped": {
            "tier1Dose_mg": 300.0, "tier2Dose_mg": 200.0, "tier3Dose_mg": 300.0,
            "allometricExponent": 0.75,
        },
        "ada": {
            "isNeutralizing": True, "adaClMultiplier": 3.2, "assayDrugTolerance_ugMl": 10.0, "adaOnsetWeek": 4,
        },
        "org": {
            "standardDose_mg": 200.0, "feRenal": 0.20, "fuNormal": 0.05,
            "fuImpaired": 0.08, "safetyCeilingMultiplier": 2.0, "efficacyFloorMultiplier": 0.65,
        },
        "protac": {
            "dose_mg": 200.0, "foodMultiplier": 1.8, "kdTarget_nM": 10.0, "kdE3_nM": 250.0,
            "targetResynthHalfLife_hr": 48.0, "cooperativityAlpha": 8.0,
        },
        "alpha": {
            "activityPerCycle_MBq": 8.0, "cycles": 4, "recoilKidneyRedistPct": 35.0, "rbeFactor": 5.0,
        },
        "scni": {
            "scDose_mg": 1200.0, "scBioavailability": 0.72, "ivRefDose_mg": 480.0,
            "sampleSizePerArm": 200, "pkCvPct": 40.0,
        },
        "food": {
            "tabletFrelVsFfp": 0.72, "lowFatFoodFactor": 1.45, "highFatFoodFactor": 1.85,
            "efficacyFloorRatio": 0.80, "safetyCeilingRatio": 1.60,
        },
        "abx": {
            "dose_g": 2.0, "interval_hr": 8.0, "infusionDuration_hr": 3.0,
            "clcr_mLMin": 150.0, "fu": 0.85, "targetFtGtMicPct": 50.0, "targetMic_mgL": 8.0,
        },
        "lai": {
            "dose_mg": 600.0, "absorptionHalfLife_days": 42.0, "eliminationHalfLife_days": 2.0,
            "paIc90_ngMl": 166.0, "nDosesBeforeStop": 4,
        },
        "tgi": {
            "baselineTumor_mm": 60.0, "growthRateKg_perWeek": 0.035, "killRateKd_perWeek": 0.14,
            "resistanceLambda_perWeek": 0.08, "controlKg_perWeek": 0.045,
        },
        "tmdd": {
            "dose_mg": 800.0, "clLinear_Lday": 0.25, "vmax_mgDay": 18.0, "kss_ugMl": 3.0,
        },
        "cov": {
            "dose_mg": 160.0, "dosingInterval_hr": 12.0, "plasmaHalfLife_hr": 3.0,
            "targetResynthHalfLife_hr": 36.0, "kinactOverKi_perHrNm": 0.012,
        },
        "fcrn": {
            "regimen": "CYCLIC_4QW_Q8W", "dose_mgKg": 10.0, "maxCatabolismBoost": 3.5,
        },
        "petro": {
            "unboundPlasmaConc_nM": 40.0, "kpUuBrain": 0.35, "csfToPlasmaRatio": 0.90, "receptorKi_nM": 5.0,
        },
        "blq": {
            "blqFractionPct": 30.0, "trueHalfLife_hr": 18.0, "cachexiaClConfoundingStrength": 0.8,
        },
        "mbma": {
            "candidateDose_mg": 100.0, "candidateEmaxPct": 68.0, "candidateEd50_mg": 30.0,
            "socResponsePct": 62.0, "tppMarginPct": 8.0, "betweenTrialTauPct": 4.5, "phase3SampleSizePerArm": 150,
        },
        "friberg": {
            "dose_mg": 150.0, "schedule": "Q21D", "baselineAnc": 4.2,
            "mtt_hr": 110.0, "feedbackGamma": 0.17, "drugSlope_perUgMl": 0.22,
        },
        "fim": {
            "designPreset": "D_OPTIMAL_4PT", "nSubjects": 24, "propResidualCvPct": 18.0,
        },
        "dp_rtte": {
            "mechanism": "DISEASE_MODIFYING_SLOPE", "naturalSlopePerYear": 1.6,
            "drugEffectPct": 30.0, "delayedStartSwitchMonth": 12, "baselineAnnualEventRate": 15.0,
        },
        "gof_clean": {
            "structuralModel": "TWO_CMT", "absorptionModel": "ALAG_TRANSIT",
            "residualModel": "PROPORTIONAL_COMBINED", "subpopModel": "MIXTURE_PM",
        },
        "gof_bad": {
            "structuralModel": "ONE_CMT", "absorptionModel": "FIRST_ORDER",
            "residualModel": "ADDITIVE", "subpopModel": "UNIMODAL",
        },
        "pbpk_tdi": {
            "inhibitorConc_uM": 0.8, "kinact_perHr": 1.1, "ki_uM": 1.0,
            "emaxInduction": 0.0, "ec50Ind_uM": 1.5, "cyp3a4HalfLife_hr": 36.0,
            "victimFmCyp3a4": 0.85, "victimFgBaseline": 0.55,
        },
        "joint_os": {
            "baselineMProtein_gL": 35.0, "drugKillRate_perMo": 0.55, "resistanceRate_perMo": 0.08,
            "regrowthRate_perMo": 0.14, "hazardAlphaLink": 0.032, "landmarkMonth": 6,
        },
        "local_ivpt": {
            "testViscosityRatio": 1.05, "testSolubilityRatio": 1.00, "stratumCorneumKp_cmHr": 0.002,
            "ivptInterDonorCvPct": 36.0, "nDonorsPerArm": 28,
        },
        "mcp_mod": {
            "trueShape": "QUADRATIC_UMBRELLA", "emaxEffect": 16.0, "ed50_mg": 35.0,
            "nPerArm": 50, "residualSd": 24.0, "targetDelta": 11.0,
        },
        "neonate": {
            "postmenstrualAge_wk": 32.0, "bodyWeight_kg": 1.6, "fractionRenal": 0.85,
            "proposedDose_mgKg": 20.0, "dosingInterval_hr": 8.0,
        },
        "vaccine": {
            "peakTiterRatioVsConv": 3.2, "llpcFraction": 0.15, "slpcHalfLife_days": 55.0,
            "llpcHalfLife_days": 730.0, "variantFoldDrop": 3.5, "boosterMonth": 0,
        },
        "oip": {
            "mmad_um": 3.2, "pifr_Lmin": 60.0, "dissolutionRate_perHr": 0.35,
            "mccRate_perHr": 0.35, "oralBioavailabilityPct": 20.0, "charcoalBlock": True,
        },
        "fih_dose": {
            "modalityMode": "HIGH_RISK_BIOLOGIC", "toxSpecies": "CYNO", "noaelOrStd10_mgKg": 10.0,
            "safetyFactor": 10.0, "humanEc20_nM": 0.1, "humanVsToxAffinityRatio": 5.0,
            "predHumanCl_Lhr": 0.01, "mw_Da": 150000.0, "v1_L": 3.0,
        },
        "fih_small": {
            "modalityMode": "NON_ONC_SMALL_MOL", "toxSpecies": "CYNO", "noaelOrStd10_mgKg": 10.0,
            "safetyFactor": 10.0, "humanEc20_nM": 2.0, "humanVsToxAffinityRatio": 4.0,
            "predHumanCl_Lhr": 12.0, "mw_Da": 480.0,
        },
        "pk_pred": {
            "ratCl_mLminKg": 20.0, "dogCl_mLminKg": 18.0, "cynoCl_mLminKg": 14.0,
            "fuHumanToCynoRatio": 1.2, "hepClint_uLmin1e6": 22.0, "nonCypAoFraction": 0.45,
        },
        "sad_mad": {
            "startDose_mg": 10.0, "escalationScheme": "TWO_FOLD_STANDARD",
            "powerBeta": 1.35, "halfLife_hr": 24.0, "dosingInterval_hr": 24.0, "noaelAucCap_ugHrMl": 350.0,
        },
        "fih_mist": {
            "hergIc50_uM": 8.0, "humanCmaxTotal_uM": 3.5, "fuHuman": 0.12,
            "fuToxSpecies": 0.04, "metabolitePctHumanAuc": 16.0, "animalToHumanMetabRatio": 0.25,
        },
    }

    test_vectors["lai_limits"] = [
        {**test_vectors["lai"], "absorptionHalfLife_days": 10.0, "eliminationHalfLife_days": half_life}
        for half_life in (10.0 - 1e-8, 10.0, 10.0 + 1e-8)
    ]
    ts_runner = f"""
import {{
  simulateTceMabel,
  simulateOptimusTradeoff,
  simulateAdcMultiAnalyte,
  simulateRltDosimetry,
  simulateMabRegimenBridge,
  evaluateIchM12Ddi,
  evaluateCqtcWaiver,
  simulateCnsAriaScBridge,
  simulateSirnaPkPd,
  simulateCartCellularKinetics,
  simulatePediatricWeightTiers,
  simulateAdaImpact,
  evaluateOrganImpairmentLabeling,
  simulateProtacDegrader,
  simulateAlphaTatRecoil,
  evaluateScRhuph20Bridge,
  evaluateFoodAndFormulationBridge,
  simulateAntimicrobialPta,
  simulateLaiFlipFlopTail,
  simulateTgiOsJoint,
  simulateTmddQssSink,
  simulateCovalentTargetOccupancy,
  simulateFcrnIggQsp,
  simulateCnsBbbPetRo,
  simulateBlqAndTvcBias,
  simulateMbmaBenchmarkPos,
  simulateFribergMyelosuppression,
  evaluateDOptimalFimDesign,
  simulateDiseaseProgAndRtte,
  evaluatePopPkGofDiagnostics,
  simulatePbpkTdiAutoInduction,
  simulateJointBiomarkerSurvival,
  simulateLocalPbbmIvptVbe,
  evaluateMcpModDoseFinding,
  simulateNeonatalOntogeny,
  simulateVaccinePersistence,
  simulatePulmonaryOipPbbm,
  evaluateFihStartingDose,
  simulateHumanPkPrediction,
  simulateFihSadMadEscalation,
  evaluateFihSafetyAndMist,
}} from './web/src/engine/pkpdEngine.ts';
const v = {json.dumps(test_vectors)};
console.log(JSON.stringify({{
  tce: simulateTceMabel(v.tce),
  optimus: simulateOptimusTradeoff(v.optimus),
  adc: simulateAdcMultiAnalyte(v.adc),
  rlt: simulateRltDosimetry(v.rlt),
  mab: simulateMabRegimenBridge(v.mab),
  ddi: evaluateIchM12Ddi(v.ddi),
  cqtc: evaluateCqtcWaiver(v.cqtc),
  cns: simulateCnsAriaScBridge(v.cns),
  sirna: simulateSirnaPkPd(v.sirna),
  cart: simulateCartCellularKinetics(v.cart),
  ped: simulatePediatricWeightTiers(v.ped),
  ada: simulateAdaImpact(v.ada),
  org: evaluateOrganImpairmentLabeling(v.org),
  protac: simulateProtacDegrader(v.protac),
  alpha: simulateAlphaTatRecoil(v.alpha),
  scni: evaluateScRhuph20Bridge(v.scni),
  food: evaluateFoodAndFormulationBridge(v.food),
  abx: simulateAntimicrobialPta(v.abx),
  lai: simulateLaiFlipFlopTail(v.lai),
  lai_limits: v.lai_limits.map(simulateLaiFlipFlopTail),
  tgi: simulateTgiOsJoint(v.tgi),
  tmdd: simulateTmddQssSink(v.tmdd),
  cov: simulateCovalentTargetOccupancy(v.cov),
  cov18: simulateCovalentTargetOccupancy({{ ...v.cov, dosingInterval_hr: 18 }}),
  fcrn: simulateFcrnIggQsp(v.fcrn),
  petro: simulateCnsBbbPetRo(v.petro),
  blq: simulateBlqAndTvcBias(v.blq),
  mbma: simulateMbmaBenchmarkPos(v.mbma),
  friberg: simulateFribergMyelosuppression(v.friberg),
  fim: evaluateDOptimalFimDesign(v.fim),
  dp_rtte: simulateDiseaseProgAndRtte(v.dp_rtte),
  gof_clean: evaluatePopPkGofDiagnostics(v.gof_clean),
  gof_bad: evaluatePopPkGofDiagnostics(v.gof_bad),
  pbpk_tdi: simulatePbpkTdiAutoInduction(v.pbpk_tdi),
  joint_os: simulateJointBiomarkerSurvival(v.joint_os),
  local_ivpt: simulateLocalPbbmIvptVbe(v.local_ivpt),
  mcp_mod: evaluateMcpModDoseFinding(v.mcp_mod),
  neonate: simulateNeonatalOntogeny(v.neonate),
  vaccine: simulateVaccinePersistence(v.vaccine),
  oip: simulatePulmonaryOipPbbm(v.oip),
  fih_dose: evaluateFihStartingDose(v.fih_dose),
  fih_small: evaluateFihStartingDose(v.fih_small),
  pk_pred: simulateHumanPkPrediction(v.pk_pred),
  sad_mad: simulateFihSadMadEscalation(v.sad_mad),
  fih_mist: evaluateFihSafetyAndMist(v.fih_mist),
}}));
"""
    proc = subprocess.run(["npx", "tsx", "-e", ts_runner], capture_output=True, text=True, check=True)
    ts_out = json.loads(proc.stdout.strip())

    checks = []
    # 1. TCE MABEL
    py_tce = verify_tce_mabel_py(test_vectors["tce"])
    checks.append(("1. TCE MABEL Dose (ug)", ts_out["tce"]["mabelDose_ug"], py_tce["mabelDose_ug"], 0.000501))
    checks.append(("2. TCE NOAEL MRSD (ug)", ts_out["tce"]["noaelMrsd_ug"], py_tce["noaelMrsd_ug"], 0.05001))
    checks.append(("3. TCE Optimal Trimer Conc (nM)", ts_out["tce"]["optimalTrimerConc_nM"], py_tce["optimalTrimerConc_nM"], 0.000501))

    # 2. Optimus E-R Tradeoff
    py_opt = verify_optimus_py(test_vectors["optimus"])
    checks.append(("4. Optimus 480mg Saturable AUC", ts_out["optimus"]["selectedPoint"]["auc_ugHrMl"], py_opt["auc"], 0.00501))
    checks.append(("5. Optimus 480mg Clinical Utility Index", ts_out["optimus"]["selectedPoint"]["utilityIndex"], py_opt["cui"], 0.05001))

    # 3. ADC Multi-Analyte
    py_adc = verify_adc_cmax_py(test_vectors["adc"])
    checks.append(("6. ADC Cycle 3 Intact Cmax (ug/mL)", ts_out["adc"]["adcCmax_ugMl"], py_adc["adc_cmax_c3"], 0.00501))

    # 4. RLT Dosimetry
    py_rlt = verify_rlt_dosimetry_py(test_vectors["rlt"])
    checks.append(("7. RLT Effective Half-Life (hr)", ts_out["rlt"]["tHalfEff_hr"], py_rlt["tHalfEff_hr"], 0.05001))
    checks.append(("8. RLT Kidney Total Dose (Gy)", ts_out["rlt"]["kidneyTotalDose_Gy"], py_rlt["kidneyTotalDose_Gy"], 0.00501))

    # 5. mAb Q3W->Q6W Bridge
    py_mab = verify_mab_cavg_analytical_py(test_vectors["mab"])
    checks.append(("9. mAb Q3W Cavg_ss vs exact Dose/(CL*tau)", ts_out["mab"]["ref"]["cavgSs_ugMl"], py_mab["ref_cavg_exact"], 0.00501))
    checks.append(("10. mAb Q6W Cavg_ss vs exact Dose/(CL*tau)", ts_out["mab"]["test"]["cavgSs_ugMl"], py_mab["test_cavg_exact"], 0.00501))

    # 6. ICH M12 DDI & C-QTc
    py_ddi = verify_ich_m12_py(test_vectors["ddi"])
    checks.append(("11. ICH M12 Object AUCR", ts_out["ddi"]["objectAucr"], py_ddi["objectAucr"], 0.00501))
    checks.append(("12. ICH M12 R1 Systemic", ts_out["ddi"]["r1Systemic"], py_ddi["r1Systemic"], 0.000501))
    checks.append(("13. ICH M12 Igut (uM)", ts_out["ddi"]["igut_uM"], py_ddi["igut_uM"], 0.05001))
    checks.append(("14. ICH M12 R1 Gut", ts_out["ddi"]["r1Gut"], py_ddi["r1Gut"], 0.00501))

    py_cqtc = verify_cqtc_py(test_vectors["cqtc"])
    checks.append(("15. C-QTc Mean at Supratherapeutic (ms)", ts_out["cqtc"]["predAtSupra_ms"], py_cqtc["predAtSupra_ms"], 0.00501))
    checks.append(("16. C-QTc 90% UB at Supratherapeutic (ms)", ts_out["cqtc"]["upper90AtSupra_ms"], py_cqtc["upper90AtSupra_ms"], 0.00501))

    # 7. CNS ARIA SC Bridge
    py_cns = verify_cns_cavg_py(test_vectors["cns"])
    checks.append(("17. CNS SC QW Cavg_ss vs exact (F*D)/(CL*tau)", ts_out["cns"]["cavgSs_ugMl"], py_cns["cavg_exact"], 0.05001))

    # 8. GalNAc-siRNA Decoupling
    py_sirna = verify_sirna_py(test_vectors["sirna"])
    checks.append(("18. siRNA Day-180 LDL-C Reduction (%)", ts_out["sirna"]["day180LdlReductionPct"], py_sirna["day180_red"], 0.05001))
    checks.append(("19. siRNA Day-360 LDL-C Reduction (%)", ts_out["sirna"]["day360LdlReductionPct"], py_sirna["day360_red"], 0.05001))

    # 9. CAR-T Cellular Kinetics
    py_cart = verify_cart_py(test_vectors["cart"])
    checks.append(("20. CAR-T Peak Expansion Cmax (copies/ug)", ts_out["cart"]["cmax_copiesUg"], py_cart["cmax_expected"], 0.50001))
    checks.append(("20b. CAR-T Day-90 Total Persistence (copies/ug)", ts_out["cart"]["day90Persistence_copiesUg"], py_cart["day90_expected"], 0.50001))

    # 10. Pediatric Allometry
    py_ped = verify_pediatric_py(test_vectors["ped"])
    ped_20 = [p for p in ts_out["ped"]["points"] if p["weight_kg"] == 20][0]["cavgSs_ugMl"]
    checks.append(("21. Pediatric Adult Ref Cavg_ss (ug/mL)", ts_out["ped"]["adultRefCavg_ugMl"], py_ped["adult_ref"], 0.05001))
    checks.append(("22. Pediatric 20 kg 300 mg Q4W Cavg_ss", ped_20, py_ped["cavg_20kg"], 0.05001))

    # 11. ADA Impact
    checks.append(("23. ADA Week-52 Pre-dose Concentration", ts_out["ada"]["week52TroughAdaPos_ugMl"], verify_ada_py(test_vectors["ada"]), 0.00501))

    # 12. Organ Impairment Unbound Labeling
    py_org = verify_organ_impairment_py(test_vectors["org"])
    sev_hi = [r for r in ts_out["org"]["rows"] if "Child-Pugh C" in r["group"]][0]
    checks.append(("24. Organ Impairment Severe HI Total AUC Ratio", sev_hi["totalAucRatio"], py_org["severe_hi_total"], 0.00501))
    checks.append(("25. Organ Impairment Severe HI Unbound AUC Ratio", sev_hi["unboundAucRatio"], py_org["severe_hi_unbound"], 0.00501))

    # 13. PROTAC Degrader Hook Effect
    py_protac = verify_protac_hook_py(test_vectors["protac"])
    checks.append(("26. PROTAC Optimal Ternary Complex Cu (nM)", ts_out["protac"]["hookPeakConc_nM"], py_protac["opt_cu_nM"], 0.05001))

    # 14. Alpha TAT Recoil
    py_alpha = verify_alpha_tat_py(test_vectors["alpha"])
    checks.append(("27. Alpha TAT Kidney Physical Dose (Gy)", ts_out["alpha"]["kidneyPhysicalDose_Gy"], py_alpha["kidney_phys"], 0.00501))
    checks.append(("28. Alpha TAT Kidney RBE5 Dose (Gy RBE)", ts_out["alpha"]["kidneyRbeDose_SvEq"], py_alpha["kidney_rbe"], 0.05001))

    # 15. SC rHuPH20 Non-Inferiority
    py_scni = verify_sc_ni_py(test_vectors["scni"])
    checks.append(("29. SC rHuPH20 Cavg GMR", ts_out["scni"]["cavgGmr"], py_scni["cavg_gmr"], 0.000501))
    checks.append(("30. SC rHuPH20 Cavg Lower 90% CI", ts_out["scni"]["cavgLower90"], py_scni["cavg_lower90"], 0.000501))

    # 16. Food & Formulation rBA Bridge
    py_food = verify_food_rba_py(test_vectors["food"])
    low_fat_sc = [s for s in ts_out["food"]["scenarios"] if "Low-Fat" in s["scenario"]][0]["aucRatio"]
    high_fat_sc = [s for s in ts_out["food"]["scenarios"] if "High-Fat" in s["scenario"]][0]["aucRatio"]
    checks.append(("31. Food Bridge Low-Fat Tablet AUC Ratio", low_fat_sc, py_food["low_fat_tab"], 1e-12))
    checks.append(("32. Food Bridge High-Fat Tablet AUC Ratio", high_fat_sc, py_food["high_fat_tab"], 1e-12))

    # 17. Antimicrobial ARC PTA
    py_abx = verify_abx_typical_ft_py(test_vectors["abx"])
    checks.append(("33. Antimicrobial ARC Extended Infusion %fT>MIC", ts_out["abx"]["typicalFtGtMicPct"], py_abx["ft_gt_mic"], 0.051))

    # 18. LAI Flip-Flop Tail
    py_lai = verify_lai_flipflop_py(test_vectors["lai"])
    checks.append(("34. LAI Flip-Flop Apparent Half-Life (days)", ts_out["lai"]["apparentHalfLife_days"], py_lai["apparent_t12"], 0.05001))
    lai_errors = []
    for params, result in zip([test_vectors["lai"], *test_vectors["lai_limits"]], [ts_out["lai"], *ts_out["lai_limits"]], strict=True):
        reference = verify_lai_flipflop_py(params)
        lai_errors.append(abs(result["preLastDose_ngMl"] - reference["pre_last"]))
        for point, (day, expected) in zip(result["series"], reference["weekly"], strict=True):
            if point["day"] != day:
                raise ValueError(f"LAI observation time mismatch on day {day}")
            lai_errors.append(abs(point["conc_ngMl"] - expected))
    # TypeScript displays one decimal place. Include the equal-rate limit and both sides.
    checks.append(("35. LAI max weekly/pre-last error incl. equal rates (ng/mL)", max(lai_errors), 0.0, 0.050001))

    # 19. Claret TGI-OS Joint Model
    py_tgi = verify_tgi_wk8_py(test_vectors["tgi"])
    checks.append(("36. Claret TGI Week 8 Tumor Size Change (%)", ts_out["tgi"]["week8TsrPct"], py_tgi["wk8_tsr_pct"], 0.05001))

    # 20. TMDD QSS Antigen Sink
    py_tmdd = verify_tmdd_qss_py(test_vectors["tmdd"])
    checks.append(("37. TMDD QSS Day-14 Trough Conc (ug/mL)", ts_out["tmdd"]["day14Trough_ugMl"], py_tmdd["day14_trough"], 0.00501))
    checks.append(("38. TMDD QSS Trough Target Occupancy (%)", ts_out["tmdd"]["targetOccupancyAtTroughPct"], py_tmdd["occ_pct"], 0.05001))

    # 21. Covalent Inhibitor Target Occupancy
    py_cov = verify_covalent_to_py(test_vectors["cov"])
    checks.append(("39. Covalent 96h Pre-dose TO (%)", ts_out["cov"]["steadyStateTroughOccupancyPct"], py_cov["trough_occ"], 0.05001))

    # 22. FcRn IgG Catabolism QSP
    py_fcrn = verify_fcrn_igg_py(test_vectors["fcrn"])
    checks.append(("40. FcRn Blockade Nadir IgG Reduction (%)", ts_out["fcrn"]["nadirIggReductionPct"], py_fcrn["nadir_red_pct"], 0.0501))

    # 23. CNS BBB Kp,uu & PET RO
    py_pet = verify_cns_pet_ro_py(test_vectors["petro"])
    checks.append(("41. CNS BBB Unbound Brain Conc (nM)", ts_out["petro"]["trueBrainUnbound_nM"], py_pet["cu_brain"], 0.00501))
    checks.append(("42. CNS PET Receptor Occupancy (%)", ts_out["petro"]["truePetRoPct"], py_pet["ro_pct"], 0.05001))

    # 24. BLQ M1 vs M3 Half-Life Bias
    py_blq = verify_blq_m1_py(test_vectors["blq"])
    checks.append(("43. BLQ 30% M1 Drop Biased Half-Life (hr)", ts_out["blq"]["m1DropHalfLife_hr"], py_blq["m1_t12"], 0.05001))

    # 25. MBMA Competitor Benchmarking & Phase 3 PoS
    py_mbma = verify_mbma_pos_py(test_vectors["mbma"])
    checks.append(("44. MBMA Predicted Candidate Response (%)", ts_out["mbma"]["predictedCandidatePct"], py_mbma["pred_pct"], 0.05001))
    checks.append(("45. MBMA Prob Beat SOC (%)", ts_out["mbma"]["probBeatSocPct"], py_mbma["prob_beat_soc"], 0.05001))
    checks.append(("46. MBMA Prob Beat TPP (%)", ts_out["mbma"]["probBeatTppPct"], py_mbma["prob_beat_tpp"], 0.05001))

    # 26. Friberg 5-Compartment Myelosuppression ODE
    py_frib = verify_friberg_py(test_vectors["friberg"])
    checks.append(("47. Friberg Q21D Nadir ANC (x10^9/L)", ts_out["friberg"]["nadirAnc"], py_frib["nadir_anc"], 0.00501))
    checks.append(("48. Friberg Q21D Grade 4 Neutropenia Risk (%)", ts_out["friberg"]["grade4RiskPct"], py_frib["g4_risk_pct"], 0.05001))

    # 27. D-Optimal 3x3 Fisher Information Matrix (FIM)
    py_fim = verify_dopt_fim_py(test_vectors["fim"])
    checks.append(("49. Preset 4-Pt CL RSE (%)", ts_out["fim"]["clRsePct"], py_fim["cl_rse"], 0.05001))
    checks.append(("50. Preset 4-Pt Ka RSE (%)", ts_out["fim"]["kaRsePct"], py_fim["ka_rse"], 0.05001))
    checks.append(("51. Preset 4-Pt D-Efficiency vs 10-Pt (%)", ts_out["fim"]["dEfficiencyPct"], py_fim["d_eff"], 0.05001))

    # 28. Disease Progression Delayed-Start & RTTE Hazard
    py_dp = verify_disease_prog_rtte_py(test_vectors["dp_rtte"])
    checks.append(("52. Disease-Modifying Delayed-Start M24 Delta", ts_out["dp_rtte"]["month24DelayedStartDelta"], py_dp["m24_delta"], 0.000501))
    checks.append(("53. RTTE Active Annual Event Rate (/yr)", ts_out["dp_rtte"]["activeAnnualEventRate"], py_dp["active_rate"], 0.00501))

    # 29. Interactive PopPK GOF Diagnostics ($MIX + 2-CMT + Prop Error)
    checks.append(("54. PopPK GOF Clean OFV < Bad Misspecified OFV", 1.0 if ts_out["gof_clean"]["ofv"] < ts_out["gof_bad"]["ofv"] - 100 else 0.0, 1.0, 0.01))
    checks.append(("55. PopPK GOF Additive Funnel Ratio > Prop Funnel Ratio", 1.0 if ts_out["gof_bad"]["iwresFunnelRatio"] > ts_out["gof_clean"]["iwresFunnelRatio"] * 1.4 else 0.0, 1.0, 0.01))

    # 30. Hepatic-Gut Dynamic PBPK + CYP3A4 TDI Washout
    py_tdi = verify_pbpk_tdi_py(test_vectors["pbpk_tdi"])
    checks.append(("56. PBPK TDI Day-14 Instantaneous AUCR", ts_out["pbpk_tdi"]["day14Aucr"], py_tdi["d14_aucr"], 0.00501))
    checks.append(("57. PBPK TDI Day-14 Active Hepatic CYP3A4 (%)", ts_out["pbpk_tdi"]["day14ActiveHepaticCypPct"], py_tdi["d14_hep"], 0.05001))
    checks.append(("58. PBPK TDI Post-Stop 72h Residual AUCR (D17)", ts_out["pbpk_tdi"]["washoutDay3Aucr"], py_tdi["w3_aucr"], 0.00501))

    # 31. Joint Longitudinal Biomarker–Survival & Immortal Time Bias
    py_jm = verify_joint_bm_os_py(test_vectors["joint_os"])
    checks.append(("59. Joint Model M-Protein Nadir (g/L)", ts_out["joint_os"]["nadirMProtein_gL"], py_jm["nadir"], 0.05001))
    checks.append(("60. Joint Model 24-Month OS (%)", ts_out["joint_os"]["month24OsPct"], py_jm["m24_os"], 0.0501))
    checks.append(("61. 36-Month Cumulative Hazard Ratio", ts_out["joint_os"]["jointUnbiasedHr"], py_jm["ratio"], 0.00051))

    # 32. Locally Acting Dermal PBPK & Paired IVPT VBE
    py_loc = verify_local_pbbm_py(test_vectors["local_ivpt"])
    checks.append(("62. Dermal PBPK Paired IVPT J_max GMR", ts_out["local_ivpt"]["jmaxGmr"], py_loc["jmax"], 0.000501))
    checks.append(("63. Dermal PBPK Paired IVPT Dermis AUC 90% CI Low", ts_out["local_ivpt"]["aucCiLow"], py_loc["ci_lo"], 0.000501))

    # 33. Phase 2 MCP-Mod Dose-Finding (Bretz 2005)
    py_mcp = verify_mcp_mod_py(test_vectors["mcp_mod"])
    checks.append(("64. MCP-Mod Design Max Contrast Signal", ts_out["mcp_mod"]["maxMcpTStat"], py_mcp["max_t"], 0.00501))
    checks.append(("65. MCP-Mod Design Pairwise Signal", ts_out["mcp_mod"]["maxPairwiseTStat"], py_mcp["max_pw"], 0.00501))

    # 34. Neonatal & Infant Developmental Ontogeny (Rhodin 2009 / Salem 2014)
    py_neo = verify_neonatal_ontogeny_py(test_vectors["neonate"])
    checks.append(("66. Neonatal 32w Combined Maturation (%)", ts_out["neonate"]["combinedMaturationPct"], py_neo["fcomb_pct"], 0.05001))
    checks.append(("67. Neonatal 32w Naive WT^0.75 Overprediction Fold", ts_out["neonate"]["naiveOverpredictionFold"], py_neo["fold"], 0.00501))
    checks.append(("68. Neonatal 32w Predicted AUC24 (mg*hr/L)", ts_out["neonate"]["predictedAuc24_mgHrL"], py_neo["auc24"], 0.05001))

    # 35. Vaccine SLPC/LLPC Persistence & Khoury 2021 CoP
    py_vax = verify_vaccine_cop_py(test_vectors["vaccine"])
    checks.append(("69. Vaccine Month-6 Detectable Infection VE (%)", ts_out["vaccine"]["veInfectionMonth6Pct"], py_vax["ve_infection_m6"], 0.05001))
    checks.append(("70. Vaccine Month-12 Detectable Infection VE (%)", ts_out["vaccine"]["veInfectionMonth12Pct"], py_vax["ve_infection_m12"], 0.05001))
    checks.append(("71. Vaccine Month-12 Severe Protection VE (%)", ts_out["vaccine"]["veSevereMonth12Pct"], py_vax["ve_sev_m12"], 0.05001))

    # 36. Pulmonary / OIP 6-Compartment Regional Lung PBBM & Charcoal Block
    py_oip = verify_pulmonary_oip_py(test_vectors["oip"])
    checks.append(("72. Pulmonary OIP Model Lung Bioavailability (%)", ts_out["oip"]["lungBioavailablePct"], py_oip["lung_f_pct"], 0.05001))
    checks.append(("73. Pulmonary OIP Charcoal-Block AUC24 (pg*hr/mL)", ts_out["oip"]["auc24_pgHrML"], py_oip["auc_blk"], 0.051))
    checks.append(("74. Pulmonary OIP Unblocked Swallowed GI Contribution (%)", ts_out["oip"]["giContributionPct"], py_oip["gi_pct"], 0.05001))

    # 37. FIH Starting Dose Triangulation (FDA 2005 / ICH S9 / MABEL)
    py_fd = verify_fih_start_dose_py(test_vectors["fih_dose"])
    checks.append(("75. FIH Starting Dose Cyno HED (mg)", ts_out["fih_dose"]["hed_mg"], py_fd["hed"], 0.00501))
    checks.append(("76. FIH Starting Dose ICH S9 1/6 HNSTD (mg)", ts_out["fih_dose"]["ichS9Dose_mg"], py_fd["s9"], 0.000501))
    checks.append(("77. FIH Starting Dose MABEL EC20 (mg)", ts_out["fih_dose"]["mabelDose_mg"], py_fd["mabel"], 1e-9))

    # 38. Human PK Prediction (Allometry / Cyno fu / IVIVE-AO)
    py_pkp = verify_human_pk_ivive_py(test_vectors["pk_pred"])
    checks.append(("78. Human PK Allometric Exponent b", ts_out["pk_pred"]["allometricExponentB"], py_pkp["b"], 0.00501))
    checks.append(("79. Human PK Cyno fu-Scaled CL (L/hr)", ts_out["pk_pred"]["cynoFuScaledCl_Lhr"], py_pkp["cyno_fu"], 0.00501))
    checks.append(("80. Human PK AO-Adjusted IVIVE CL (L/hr)", ts_out["pk_pred"]["aoAdjustedTrueCl_Lhr"], py_pkp["ao_true"], 0.00501))

    # 39. FIH SAD/MAD Escalation & Exposure Cap
    py_sm = verify_fih_sad_mad_py(test_vectors["sad_mad"])
    checks.append(("81. FIH MAD Theoretical Accumulation Ratio R_ac", ts_out["sad_mad"]["accumulationRatioRac"], py_sm["rac"], 0.00501))
    checks.append(("82. FIH Cohort 4 Supra-Proportional MAD AUC_ss", ts_out["sad_mad"]["cohorts"][3]["madAucSs"], py_sm["c4_mad"], 0.05001))

    # 40. Pre-IND Safety Margin (Redfern hERG 30x, fu Shift & MIST)
    py_mist = verify_fih_safety_mist_py(test_vectors["fih_mist"])
    checks.append(("83. Pre-IND Redfern hERG Safety Margin (x)", ts_out["fih_mist"]["hergSafetyMargin"], py_mist["margin"], 0.05001))
    checks.append(("84. Pre-IND Species fu Unbound Shift Factor", ts_out["fih_mist"]["unboundShiftFactor"], py_mist["shift"], 0.00501))

    py_cov18 = verify_covalent_to_py({**test_vectors["cov"], "dosingInterval_hr": 18})
    py_small = verify_fih_start_dose_py(test_vectors["fih_small"])
    # Additional comparisons at the precision shown in the interactive exercises.
    checks.extend([
        ("85. CAR-T Integrated Area 0-28d", ts_out["cart"]["auc0to28d_copiesDayUg"], py_cart["area"], 0.501),
        ("86. Antimicrobial 99-quantile PTA (%)", ts_out["abx"]["ptaAtTargetMicPct"], py_abx["pta"], 0.05001),
        ("87. TGI Continuous Nadir Change (%)", ts_out["tgi"]["nadirChangePct"], py_tgi["nadir"], 0.05001),
        ("88. TMDD Effective CL at Trough (L/d)", ts_out["tmdd"]["effectiveClAtTrough_Lday"], py_tmdd["eff_cl"], 0.00501),
        ("89. Covalent 96h Pre-dose Concentration", ts_out["cov"]["plasmaTrough_nM"], py_cov["plasma"], 0.00501),
        ("90. FcRn Day-56 Reduction (%)", ts_out["fcrn"]["day56IggReductionPct"], py_fcrn["day56"], 0.0501),
        ("91. FcRn Mean Reduction (%)", ts_out["fcrn"]["timeAveragedReductionPct"], py_fcrn["mean"], 0.0501),
        ("92. Window Discount Illustration", ts_out["joint_os"]["naiveImmortalBiasHr"], py_jm["discounted"], 0.00051),
        ("93. PROTAC 168h catalytic activity (%)", ts_out["protac"]["series"][-1]["ternaryDrivePct"], py_protac["drive"], 0.05001),
        ("94. PROTAC 168h remaining protein (%)", ts_out["protac"]["series"][-1]["targetRemainingPct"], py_protac["remaining"], 0.05001),
        ("95. FIH 24h replacement (mg)", ts_out["fih_small"]["mabelDose_mg"], py_small["mabel"], 1e-9),
        ("96. Covalent Q18h concentration before 90h dose", ts_out["cov18"]["plasmaTrough_nM"], py_cov18["plasma"], 0.00501),
        ("97. Covalent Q18h occupancy before 90h dose", ts_out["cov18"]["steadyStateTroughOccupancyPct"], py_cov18["trough_occ"], 0.05001),
    ])
    failed = 0
    manifest = Path(__file__).resolve().parents[1] / "library" / "numericalChecks.json"
    if len(checks) != json.loads(manifest.read_text(encoding="utf-8"))["count"]:
        raise ValueError(f"Numerical check count has changed to {len(checks)}. Review the coverage manifest.")
    for name, ts_val, py_val, tol in checks:
        diff = abs(ts_val - py_val)
        ok = diff <= tol
        icon = "✅" if ok else "❌"
        print(f"{icon} {name}: TS={ts_val} | Python={py_val:.4f} | diff={diff:.4f} (tol={tol})")
        if not ok:
            failed += 1

    if failed > 0:
        print(f"\n❌ {failed} numerical cross-checks FAILED!")
        sys.exit(1)
    print(f"\n✅ All {len(checks)} Python ↔ TypeScript quantitative cross-checks PASSED!")


if __name__ == "__main__":
    main()
