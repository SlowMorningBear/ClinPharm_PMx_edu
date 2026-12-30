"""C109 profile likelihood and a four-dimensional random-effect moment diagnostic."""
import argparse
from pathlib import Path

import numpy as np
from scipy.stats import chi2

from .c109_check import OUTPUT, information, read, read_fit
from .c109_data import course, write
from .c109_fit import NAMES, grid, natural, objective, observations, optimize

FOCUS = (6, 10)  # SEX, log OMEGA_V2
LIMIT = chi2.ppf(.95, 1)
GRIDS = [(10, 15001), (11, 15002)]


def moments(fn, p):
    """For an interior normal-prior optimum, E[eta^2|y] averages to Omega."""
    _, weights, delta = fn(p, details=True)
    effective = 1./np.sum(weights**2, axis=1)
    means = np.einsum('nk,nkd->nd', weights, delta)
    seconds = np.einsum('nk,nkd->nd', weights, delta**2)
    rows = []
    for j, omega in enumerate(natural(p)[9:]):
        avg = np.mean(means[:, j])
        variance = np.var(means[:, j], ddof=0)
        uncertainty = np.mean(seconds[:, j]-means[:, j]**2)
        total = variance+avg**2+uncertainty
        if not (uncertainty > 0 and abs(omega-total) < 1e-5 and effective.min() > 10):
            raise ArithmeticError(f'Inconsistent C109 moments for {NAMES[j+9]}')
        rows.append(dict(parameter=NAMES[j+9], omega=omega, mean_eta=avg,
                         variance_of_means=variance, mean_variance=uncertainty,
                         mean_second_moment=total, min_ess=effective.min()))
    return rows


def restricted(fn, p, cov, index, x):
    if index not in FOCUS:
        raise ValueError('Only SEX and OMEGA_V2 are profiled')
    start = p + cov[:, index]*(x-p[index])/cov[index, index]
    start[index] = x
    fitted, result = optimize(fn, start, fixed=index)
    if fitted[index] != x:
        raise ArithmeticError('Profile target moved')
    return fitted, result.fun


def solve(data, anchor, cov, order, seed):
    """Fixed common nodes for each unrestricted fit and all its constrained fits."""
    fn = objective(data, grid(data, anchor, order, seed))
    p, fit = optimize(fn, anchor)
    m = moments(fn, p)
    rows = []
    tv = course()
    for k in FOCUS:
        def record(x, label):
            candidate, nll = restricted(fn, p, cov, k, x)
            lr = 2*(nll-fit.fun)
            if not np.isfinite(lr) or lr < -1e-6:
                raise ArithmeticError('C109 restricted fit improved the reference')
            _, w, _ = fn(candidate, details=True)
            ess = min(1/np.sum(w*w, axis=1))
            if ess < 10:
                raise ArithmeticError('Insufficient effective sample size in C109 profile')
            item = dict(points=2**order, seed=seed, parameter=NAMES[k], test=label,
                        estimate=natural(p)[k], optimum=fit.fun, nll=nll, lr=lr, min_ess=ess,
                        **dict(zip(NAMES, natural(candidate), strict=True)))
            return item, candidate

        target = tv.theta[6] if k == 6 else np.log(tv.variances['OMEGA'][1])
        rows.append(record(target, 'generating')[0])
        if k == 6:
            rows.append(record(0., 'null')[0])
        print('C109 profile', seed, NAMES[k], 'LR', [(r['test'], r['lr']) for r in rows
                                                    if r['parameter'] == NAMES[k]], flush=True)
        for sign, label in ((-1, 'lower95'), (1, 'upper95')):
            x = p[k]+sign*np.sqrt(cov[k, k]*LIMIT)
            for _ in range(6):
                item, fitted = record(x, label)
                error = item['lr']-LIMIT
                if abs(error) < 1e-5:
                    if sign*(x-p[k]) <= 0:
                        raise ArithmeticError('Wrong side of optimum')
                    rows.append(item)
                    break
                # At the nuisance optimum the profile derivative is the partial score.
                slope = 2*fn(fitted)[1][k]
                if not sign*slope > 0:
                    raise ArithmeticError('Unexpected profile derivative')
                x -= error/slope
            else:
                raise ArithmeticError('Profile did not converge')
    return rows, [dict(points=2**order, seed=seed, **row) for row in m]


def run(out):
    out.mkdir(parents=True, exist_ok=True)
    data = observations(read(OUTPUT/'c109_data.csv'))
    p = read_fit(OUTPUT/'c109_fit.csv')
    cov = information(data, p)
    rows, checks = [], []
    for order, seed in GRIDS:
        prof, moments_table = solve(data, p, cov, order, seed)
        rows.extend(prof)
        checks.extend(moments_table)
        write(out/'profiles.csv', rows)
        write(out/'moments.csv', checks)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    run(parser.parse_args().out)
