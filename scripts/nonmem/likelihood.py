"""Independent checks of conditional predictions and observation likelihood factors."""
from math import erfc, exp, expm1, hypot, log, sqrt

from scipy.integrate import quad
from scipy.stats import weibull_min

from .design import Trial


def trials():
    ck = (10., .65, 50000., .18, .004, .3, .65)
    for name, ld, burden, eta in (
        ('peak-and-tail', 1, 2., (0., .12, -.2, .1, -.05)),
        ('delayed-peak', 0, .5, (.2, -.1, .15, -.1, .2)),
    ):
        yield Trial('C09', name, ck, dict(LD_ADEQ=ld, TUMOR_BURDEN=burden, MED_TB=1.),
                    (0., 9.99, 10., 10.01, 14., 28., 180.), eta=eta, eps=(.15,))

    for name, trt, shape, flag in (
        ('treated-death', 1, 1.4, 1),
        ('control-censor', 0, .75, 0),
    ):
        yield Trial('C25', name, (60., .045, .16, .08, .01, 1/3, shape, .8),
                    dict(TRT=trt, DVID=1, FLAG=0), (0., 4., 8., 24.),
                    eta=(.12, -.15, .08, -.1), eps=(.07, -.5),
                    rows=({}, {}, {}, dict(DVID=2, FLAG=flag)), changed_theta=() if trt else (7,))

    # Include the lag boundary and a near-LLOQ sensitivity check with the SD floor active.
    pk = (4.33217, 100., 1.2, .25)
    yield Trial('C49', 'combined-error', (*pk, .12, .2), {}, (0., .25, 1., 3., 24., 48., 72.),
                ((0., .5, 0.),), (.1, -.08), (-.4,),
                tuple(dict(BLQ=b) for b in (1, 1, 0, 0, 0, 1, 1)))
    k = pk[0]/pk[1]
    # Choose a dose with F(24 h)=1 ng/mL, then sample on either side.
    dose = .1*(pk[2]-k)/(pk[2]*(exp(-k*23.75)-exp(-pk[2]*23.75)))
    yield Trial('C49', 'sd-floor', (*pk, .00002, 0.), {}, (23.999, 24., 24.001),
                ((0., dose, 0.),), (0., 0.), (-.4,), tuple(dict(BLQ=1) for _ in range(3)),
                changed_theta=(5, 6))

    for name, trt, pet in (('placebo', 0, 0.), ('early', 1, 1.), ('switch', 2, .7)):
        yield Trial('C58', name, (3., .1, .15, .2, .5), dict(TRT=trt, TSW=12., PETCL=pet),
                    (0., 6., 12., 12.01, 18., 24.), eta=(.1, -.15), eps=(-.2,))

    for name, doses, times in (
        ('untreated-no-bleeds', (), (28.,)),
        ('sc-no-bleeds', ((0., 90., 0.),), (28.,)),
        ('recurrent', ((0., 90., 0.), (14., 90., 0.)), (1., 8., 21., 28.)),
        ('bleed-at-end', ((0., 90., 0.),), (7., 28., 28.)),
    ):
        yield Trial('C59', name, (.5, .25, 10., .04, .92, 1.5), {}, times, doses=doses,
                    eta=(.1, -.2, .25), rows=tuple(dict(DV=int(i < len(times)-1))
                                                  for i in range(len(times))))

    for name, base, death, eta in (
        ('preset-censor', 35., 0, (0., 0., 0., 0.)),
        ('death', 28., 1, (.1, .15, -.12, .1)),
        ('baseline-above-cap', 115., 0, (.1, -.08, .12, -.04)),
    ):
        yield Trial('C63', name, (.14, .55, .08, .012, .032), dict(BASEM=base, DVID=1),
                    (0., 1., 6., 12., 24.), eta=eta, eps=(-.08, .3),
                    rows=({}, {}, {}, {}, dict(DVID=2, DV=death)))


def _cart(tr):
    boost, power = tr.theta[5:]
    peak_day, rate, peak, fast, slow = [p * exp(e) for p, e in zip(tr.theta, tr.eta)]
    rate *= 1 + boost * tr.cov['LD_ADEQ']
    peak *= (tr.cov['TUMOR_BURDEN'] / tr.cov['MED_TB']) ** power
    initial = peak / exp(rate * peak_day)
    for t in tr.times:
        if t <= peak_day:
            value = initial * exp(rate * t)
        else:
            value = sum(weight * peak * exp(k * (peak_day-t))
                        for weight, k in ((.92, fast), (.08, slow)))
        yield dict(TMAX=peak_day, RHO=rate, CMAX=peak, IPRED=value,
                   LPRED=log(value), Y=log(value) + tr.eps[0])


def _tgi(tr):
    baseline, kg, kd, lam = [p * exp(e) for p, e in zip(tr.theta, tr.eta)]
    h0, benefit, shape, beta = tr.theta[4:]
    kg *= 1 - benefit * tr.cov['TRT']
    scale = (h0 * (kg/.04)**beta) ** (-1/shape)
    os = weibull_min(shape, scale=scale)
    for t, row in tr.records():
        sld = baseline * exp(kg*t + kd*expm1(-lam*t)/lam)
        result = {'A(1)': sld, 'IPRED': sld, 'KG': kg}
        if row['DVID'] == 1:
            result.update(F_FLAG=0, Y=sld + sld*tr.eps[0] + tr.eps[1])
        else:
            result.update(F_FLAG=1, SURV=os.sf(t), CUMHAZ=-os.logsf(t),
                          HAZ_E=os.pdf(t)/os.sf(t), Y=os.pdf(t) if row['FLAG'] else os.sf(t))
        yield result


def _m3(tr):
    cl, v, ka, lag = tr.theta[:4]
    volume = v*exp(tr.eta[1])
    ke = cl*exp(tr.eta[0])/volume
    dose = tr.doses[0][1]
    for t, row in tr.records():
        dt = max(0., t-lag)
        depot = dose*exp(-ka*dt) if t >= lag else 0.
        central = dose*ka*(exp(-ke*dt)-exp(-ka*dt))/(ka-ke)
        f = central/volume*1000
        sd = max(.0001, hypot(tr.theta[4], tr.theta[5]*f))
        probability = .5 * erfc((f - 1.) / (sqrt(2.) * sd))
        yield {'A(1)': depot, 'A(2)': central, 'IPRED': f, 'W': sd, 'CUMD': probability,
               'F_FLAG': row['BLQ'], 'Y': probability if row['BLQ'] else f + sd*tr.eps[0]}


def _progression(tr):
    baseline, slope, slowing, offset, onset = tr.theta
    baseline *= exp(tr.eta[0])
    slope *= exp(tr.eta[1])
    for t, row in tr.records():
        before = min(t, {0: t, 1: 0., 2: row['TSW']}[row['TRT']])
        duration = t - before
        active_slope = slope * (1 - slowing * row['PETCL'])
        symptom = -offset * expm1(-onset * duration)
        score = baseline + before*slope + duration*active_slope - symptom
        yield dict(TON=duration, TEFF=duration*row['PETCL'], SYMP=symptom,
                   IPRED=score, Y=score + tr.eps[0])


def _bleeds(tr):
    ka, cl, v, h0, emax, ec50 = tr.theta
    v *= exp(tr.eta[1])
    ke = cl * exp(tr.eta[0]) / v
    h0 *= exp(tr.eta[2])

    def amounts(t):
        # Superpose Bateman curves for instantaneous doses into the SC depot.
        depot = central = 0.
        for time, mg, _ in tr.doses:
            dt = t-time
            if dt >= 0:
                depot += mg*exp(-ka*dt)
                central += mg*ka*(exp(-ke*dt)-exp(-ka*dt))/(ka-ke)
        return depot, central

    def hazard(t):
        return h0 * ((1-emax) + emax*ec50/(ec50 + amounts(t)[1]/v))

    for t, row in tr.records():
        depot, central = amounts(t)
        splits = [d for d, _, _ in tr.doses if 0 < d < t]
        integral = quad(hazard, 0., t, points=splits, epsabs=1e-12)[0]
        yield {'A(1)': depot, 'A(2)': central, 'A(3)': integral,
               'CP_E': central/v, 'HAZ_E': hazard(t), 'SURV': exp(-integral),
               'F_FLAG': 1, 'Y': hazard(t) if row['DV'] else exp(-integral)}


def _myeloma(tr):
    kg, kd, lam, h0, alpha = tr.theta
    m0 = tr.cov['BASEM']*exp(tr.eta[0])
    kg *= exp(tr.eta[1])
    kd *= exp(tr.eta[2])
    lam *= exp(tr.eta[3])

    def marker(t):
        growth = quad(lambda u: kg-kd*exp(-lam*u), 0., t)[0]
        return min(120., m0*exp(growth))

    def hazard(t):
        return h0*exp(alpha*marker(t))

    for t, row in tr.records():
        integral = quad(hazard, 0., t, epsabs=1e-11, epsrel=1e-11)[0]
        result = {'A(1)': integral, 'MT_E': marker(t), 'HAZ_E': hazard(t), 'SURV': exp(-integral)}
        if row['DVID'] == 1:
            result.update(F_FLAG=0, IPRED=marker(t), Y=marker(t)*(1 + tr.eps[0]) + tr.eps[1])
        else:
            result.update(F_FLAG=1, Y=exp(-integral) * (hazard(t) if row['DV'] else 1.))
        yield result


def reference(trial: Trial) -> list[dict[str, float]]:
    evaluate = {'C09': _cart, 'C25': _tgi, 'C49': _m3, 'C58': _progression,
                'C59': _bleeds, 'C63': _myeloma}[trial.case]
    return list(evaluate(trial))
