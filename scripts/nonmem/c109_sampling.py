"""Independent C109 cohorts and paired exchanges of the standardized residuals.

Only simulation and the post-fit oracle summaries have access to latent variables.
"""
import argparse
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path

import numpy as np

from .c109_data import DESIGN, OUTPUT, SEED, TIMES, course, write
from .c109_fit import NAMES, START, grid, internal, location, natural, objective, optimize, profile

HERE = OUTPUT.parent/'4204924'
FRESH = range(109000, 109256)
CROSSED = FRESH[:48]
FINE = FRESH[::16]
PAIRS = ([(i, i) for i in FRESH] + [(SEED, i) for i in CROSSED]
         + [(i, SEED) for i in CROSSED])


@lru_cache(maxsize=1)
def design():
    model = course()
    truth = np.array([*model.theta, *model.variances['OMEGA']])
    wt, age, sex, dose = np.array(DESIGN, dtype=float).T
    return truth, (wt/70, np.log(age/45), sex, dose)


def latents(seed):
    truth, _ = design()
    rng = np.random.default_rng(seed)
    eta = rng.normal(size=(len(DESIGN), 4))*np.sqrt(truth[9:])
    return eta, rng.normal(size=(len(DESIGN), len(TIMES)))


def sample(subjects, errors):
    truth, cov = design()
    eta, _ = latents(subjects)
    _, eps = latents(errors)
    u = location(internal(truth), cov[1], cov[2])+eta
    f = profile((*cov, None), u)/truth[2]
    # Swap standard normal draws, never the dose-dependent absolute errors.
    y = f+eps*np.hypot(f*truth[7], truth[8])
    return (*cov, y)


def oracle(subjects):
    truth, (_, _, sex, _) = design()
    eta, _ = latents(subjects)
    # Because age, weight and dose are perfectly balanced across both groups,
    # this is also the OLS log-CL contrast with age and size adjusted.
    diff = eta[sex == 1, 0].mean()-eta[sex == 0, 0].mean()
    return dict(true_sample_variance=eta[:, 1].var(ddof=1), log_cl_imbalance=diff,
                oracle_sex=np.expm1(np.log1p(truth[6])+diff))


def estimate(data, seed, fine):
    """All 13 coefficients are free. Re-locate the grid after each fit."""
    p = internal(START)
    result = {}
    for order in range(6, 11):
        fn = objective(data, grid(data, p, order, seed+order))
        new, opt = optimize(fn, p)
        change = np.max(abs(new-p))
        p = new
        if order < 8:
            continue
        _, w, _ = fn(p, details=True)
        ess = 1/(w*w).sum(1)
        if change >= .05 or ess.min()/2**order <= .02:
            continue
        if not result:
            result.update(points=2**order, change=change, min_ess=ess.min(),
                          max_score=np.max(abs(opt.jac)), **dict(zip(NAMES, natural(p), strict=True)))
        if fine and order < 10:
            continue
        if fine:
            result.update(fine_sex=p[6], fine_variance=np.exp(p[10]))
        return result
    raise ArithmeticError('C109 failed the change or minimum ESS check at 1,024 points')


def measure(pair):
    i, j = pair
    seed = 2000000+10*PAIRS.index(pair)
    row = dict(subjects=i, errors=j, grid_seed=seed, status='ok',
               **dict.fromkeys(('points', 'change', 'min_ess', 'max_score',
                                 *NAMES, 'fine_sex', 'fine_variance'), ''))
    try:
        row.update(estimate(sample(i, j), seed, i == j and i in FINE))
    except (ValueError, ArithmeticError, np.linalg.LinAlgError) as error:
        row['status'] = str(error)
    row.update(oracle(i))
    return row


def run(out, workers):
    out.mkdir(parents=True, exist_ok=True)
    rows = []
    with ProcessPoolExecutor(max_workers=workers) as pool:
        for row in pool.map(measure, PAIRS):
            rows.append(row)
            if len(rows) % 8 == 0:
                write(out/'sampling.csv', rows)
                print('C109 cohorts', len(rows), 'errors', sum(r['status'] != 'ok' for r in rows),
                      flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--workers', type=int, default=1)
    args = parser.parse_args()
    run(args.out, args.workers)
