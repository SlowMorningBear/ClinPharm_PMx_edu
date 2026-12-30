#!/usr/bin/env python3
"""C109: simulate noisy oral PK, then recover three population parameters by marginal ML."""
import argparse
import os
from itertools import product
from pathlib import Path

if __name__ == '__main__':
    for variable in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS', 'MKL_NUM_THREADS'):
        os.environ[variable] = '1'

import numpy as np
from scipy.linalg import expm
from scipy.optimize import minimize
from scipy.special import exprel, roots_legendre
from scipy.stats import norm

from check_course_nonmem import lessons, table
from nonmem.design import Trial
from nonmem.equations import read_model
from nonmem.replay import predict


SEEDS = range(10900, 11000)
SUBJECTS = list(product((50, 70, 90), (20, 30, 45, 60, 75), (0, 1))) * 4
TIMES = (1, 2, 4, 8, 12, 24, 26, 36, 48)
DOSES = ((0, 50, 0), (24, 50, 0))
PARAMETERS = ('CL_ref', 'AGE_power', 'OMEGA_CL')
LOG_SCALE = np.array([True, False, True])
START = np.array([np.log(6.), 0., np.log(.15)])
ALTERNATE = np.array([np.log(12.), .2, np.log(.04)])


def draws(model, seed):
    rng = np.random.default_rng(seed)
    n = len(SUBJECTS)
    eta = rng.normal(0, np.sqrt(model.variances['OMEGA'][0]), n)
    eps = rng.normal(size=(n, len(TIMES)))
    return eta, eps


def simulate(model, seed):
    """Use lesson PK and ERROR with an independent hourly matrix-exponential propagator."""
    eta, eps = draws(model, seed)
    effects = {f'THETA({k})': v for k, v in enumerate(model.theta, 1)}
    generators = []
    environments = []
    for (wt, age, sex), effect in zip(SUBJECTS, eta, strict=True):
        env = dict(effects, WT=wt, AGE=age, SEX=sex, MDV=0, DV=0)
        env.update({'ETA(1)': effect, 'ETA(2)': 0., 'ETA(3)': 0., 'ETA(4)': 0.})
        model.run('PK', env)
        environments.append(env)
        ka = env['KA']
        ke, out, back = env['CL']/env['V2'], env['Q']/env['V2'], env['Q']/env['V3']
        generators.append([[-ka, 0, 0], [ka, -ke-out, back], [0, out, -back]])
    transition = expm(np.array(generators))
    state = np.zeros((len(SUBJECTS), 3))
    dv = np.empty_like(eps)
    bolus = {t: amt for t, amt, _ in DOSES}
    for hour in range(TIMES[-1] + 1):
        state[:, 0] += bolus.get(hour, 0)
        if hour in TIMES:
            j = TIMES.index(hour)
            for i, env in enumerate(environments):
                env.update({'TIME': hour, 'F': state[i, 1]/env['S2'], 'EPS(1)': eps[i, j]})
                model.run('ERROR', env)
                dv[i, j] = env['Y']
        state = np.einsum('ijk,ik->ij', transition, state)
    return dv  # No individual effects, exposure predictions or residuals passed to the fit.


def profile(fixed, wt, sex, nodes):
    """Analytic convolution of absorption and two disposition exponentials.

    The integration variable is log individual CL before weight and sex scaling.
    Its normal mean includes age, so these predictions do not use the fit parameters.
    """
    vc, q, vp, ka, sex_effect, prop, add = fixed
    ratio = wt/70
    vc, q, vp = vc*ratio, q*ratio**.75, vp*ratio
    cl = np.exp(nodes) * ratio**.75 * (1 + sex*sex_effect)
    ke, out, back = cl[:, None]/vc, q/vc, q/vp
    total = ke + out + back
    alpha = .5*(total + np.sqrt(total**2 - 4*ke*back))
    beta = ke*back/alpha
    weight = (alpha-back)/(alpha-beta)
    mean = 0.
    for start, mg, _ in DOSES:
        dt = np.maximum(np.array(TIMES)-start, 0)

        def absorbed(rate):
            # exprel(0) = 1 also handles coincident absorption and disposition rates.
            return ka*dt*np.exp(-np.minimum(rate, ka)*dt)*exprel(-abs(rate-ka)*dt)

        mean += mg*1000/vc * (weight*absorbed(alpha) + (1-weight)*absorbed(beta))
    return mean, np.hypot(mean*prop, add)


def check_profiles(model, fixed):
    """Check both simulation paths against the published equations and ODE replay."""
    dv = simulate(model, SEEDS[0])
    eta, eps = draws(model, SEEDS[0])
    worst = 0.
    for i in (0, 9, 14, 15, 20, 29):
        wt, age, sex = SUBJECTS[i]
        trial = Trial('C109', 'audit', model.theta, dict(WT=wt, AGE=age, SEX=sex, MDV=0, DV=0),
                      TIMES, DOSES, eta=(eta[i],), rows=tuple({'EPS(1)': e} for e in eps[i]))
        ref = np.array([[r['IPRED'], r['W'], r['Y']] for r in predict(model, trial)])
        node = np.log(model.theta[0]) + model.theta[5]*np.log(age/45) + eta[i]
        mean, sd = profile(fixed, wt, sex, np.array([node]))
        actual = np.column_stack((mean[0], sd[0], dv[i]))
        error = np.max(abs(actual-ref)/(1+abs(ref)))
        if not error < 1.e-8:
            raise ArithmeticError(f'C109 PK/error mismatch: {error}')
        worst = max(worst, error)
    return worst


def quadrature(fixed, lo, hi, count):
    """Cache conditional means and errors for each weight/sex stratum."""
    step = (hi-lo)/count
    nodes = lo + (np.arange(count)+.5)*step
    wt, age, sex = np.array(SUBJECTS).T
    strata = []
    for w, s in sorted(set(zip(wt, sex))):
        mean, sd = profile(fixed, w, s, nodes)
        strata.append(((wt == w) & (sex == s), mean, sd))
    log_age = np.log(age/45)

    def objective(dv):
        # Product over a person's observations inside the one-dimensional integral.
        conditional = np.empty((len(SUBJECTS), count))
        for mask, mean, sd in strata:
            z = (dv[mask, None, :]-mean)/sd
            conditional[mask] = -.5*(z*z).sum(2) - np.log(sd*np.sqrt(2*np.pi)).sum(1)

        def nll(params):
            intercept, slope, log_var = params
            residual = nodes - (intercept + slope*log_age[:, None])
            precision = np.exp(-log_var)
            squared = residual**2*precision
            terms = conditional - .5*squared
            # Reuse the shifted exponentials for log-sum-exp and normalized posterior weights.
            peak = terms.max(axis=1)
            weights = np.exp(terms-peak[:, None])
            total = weights.sum(axis=1)
            ll = peak + np.log(step*total) - .5*(log_var + np.log(2*np.pi))
            weights /= total[:, None]
            location = np.einsum('ij,ij->i', weights, residual)*precision
            spread = .5*(np.einsum('ij,ij->', weights, squared)-len(dv))
            score = [location.sum(), location @ log_age, spread]
            return -ll.sum(), -np.array(score)
        return nll
    return objective


def check_likelihood(fixed, dv, fitted):
    """Reintegrate the first fit over standard normal effects using direct density products."""
    intercept, slope, log_var = fitted.x
    nodes, weights = roots_legendre(512)
    z = 10*nodes
    mass = 10*weights*norm.pdf(z)
    nll = 0.
    for (wt, age, sex), observed in zip(SUBJECTS, dv, strict=True):
        x = intercept + slope*np.log(age/45) + np.exp(.5*log_var)*z
        mean, sd = profile(fixed, wt, sex, x)
        likelihood = norm.pdf(observed, mean, sd).prod(axis=1)
        nll -= np.log(likelihood @ mass)
    difference = abs(nll-fitted.fun)
    if not difference < 1.e-7:
        raise ArithmeticError(f'C109 Legendre likelihood mismatch: {difference}')
    print(f'C109 first population NLL difference vs Gauss-Legendre: {difference:.3g}')


def fit(objective, start):
    result = minimize(objective, start, method='L-BFGS-B', jac=True,
                      bounds=[(np.log(2), np.log(30)), (-1, 1), (np.log(.01), np.log(.6))],
                      options=dict(ftol=1.e-14, gtol=1.e-4))
    if not result.success or not np.max(abs(result.jac)) < .001:
        raise ArithmeticError(f'C109 fit failed: {result.message}, score={result.jac}')
    return result


def uncertainty(objective, params):
    h = 1.e-5
    hessian = np.array([(objective(params+d)[1]-objective(params-d)[1])/(2*h)
                        for d in h*np.eye(3)])
    if not np.allclose(hessian, hessian.T, rtol=1.e-6, atol=1.e-6):
        raise ArithmeticError('Asymmetric C109 Hessian')
    np.linalg.cholesky(hessian)
    return np.sqrt(np.diag(np.linalg.inv(hessian)))


def run():
    model = read_model(lessons()['C109'])
    if model.advan != 4 or model.variances['SIGMA'] != (1.,):
        raise ValueError('Expected C109 ADVAN4 with unit residual variance')
    theta = model.theta
    fixed = (*theta[1:5], *theta[6:])
    truth = np.array([theta[0], theta[5], model.variances['OMEGA'][0]])
    print(f'C109 ODE replay max scaled difference: {check_profiles(model, fixed):.3g}')
    coarse = quadrature(fixed, 0, 4.8, 240)
    fine = quadrature(fixed, -.6, 5.4, 600)
    results = []
    for seed in SEEDS:
        dv = simulate(model, seed)
        first = fit(coarse(dv), START)
        objective = fine(dv)
        fitted = fit(objective, ALTERNATE)
        if seed == SEEDS[0]:
            check_likelihood(fixed, dv, fitted)
            probe = START + .03
            grad = [(objective(probe+d)[0]-objective(probe-d)[0])/2.e-5 for d in 1.e-5*np.eye(3)]
            if not np.allclose(grad, objective(probe)[1], atol=1.e-5, rtol=1.e-7):
                raise ArithmeticError('C109 score differs from central differences')
        change = np.max(abs(fitted.x-first.x))
        delta = abs(fitted.fun-first.fun)
        if not (change < 1.e-5 and delta < 1.e-5):
            raise ArithmeticError(f'Seed {seed}: unstable integration grid: {change}, {delta}')
        se = uncertainty(objective, fitted.x)
        values = fitted.x + np.array([0., -1., 1.])[:, None]*norm.ppf(.975)*se
        estimate, lower, upper = np.where(LOG_SCALE, np.exp(values), values)
        for j, name in enumerate(PARAMETERS):
            results.append(dict(seed=seed, parameter=name, truth=truth[j], estimate=estimate[j],
                                lower95=lower[j], upper95=upper[j], covered=int(lower[j] <= truth[j] <= upper[j]),
                                nll=fitted.fun, grid_delta=change, nll_delta=delta))
    return results


def summarize(results):
    print(f"{len(SEEDS)} populations x {len(SUBJECTS)} subjects x {len(TIMES)} samples. "
          f"Max parameter change {max(row['grid_delta'] for row in results):.3g}, "
          f"max NLL change {max(row['nll_delta'] for row in results):.3g}")
    summary = []
    for name in PARAMETERS:
        rows = [r for r in results if r['parameter'] == name]
        truth = rows[0]['truth']
        estimates = np.array([r['estimate'] for r in rows])
        bias = estimates.mean()-truth
        mcse = estimates.std(ddof=1)/np.sqrt(len(rows))
        coverage = np.mean([r['covered'] for r in rows])
        rmse = np.sqrt(np.mean((estimates-truth)**2))
        print(f'{name} bias={bias:.6g} MCSE={mcse:.6g} RMSE={rmse:.6g} coverage={coverage:.1%}')
        if not (abs(bias) < 4*mcse and coverage >= .85):
            raise ArithmeticError(f'C109 {name}: unexpected bias or coverage')
        summary.append(dict(parameter=name, replicates=len(rows), truth=truth, mean=estimates.mean(),
                            bias=bias, bias_mcse=mcse, rmse=rmse, coverage95=coverage))
    return summary


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--export', type=Path, help='output directory for replicate results and summary')
    args = parser.parse_args()
    results = run()
    summary = summarize(results)
    if args.export:
        args.export.mkdir(parents=True, exist_ok=True)
        table(args.export/'secondary_C109.csv', results)
        table(args.export/'secondary_summary.csv', summary)
