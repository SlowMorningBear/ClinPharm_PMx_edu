"""Diagnostic only. Exchange the observation noise between paired C58 cohorts."""
import argparse
from pathlib import Path

import numpy as np
from scipy.stats import chi2

from .c58_study import FOCUS, NAMES, ORDER, ORIGINAL, VALIDATION, Marginal, parameters
from .saem_stability import OLD, TRUTH, design, read, simulate, write


def components(data, seed):
    t, _, w, h = data
    b, s, f, z, vb, vs, ve = TRUTH
    rng = np.random.default_rng(seed)
    base = b*np.exp(rng.normal(0, np.sqrt(vb), (len(t), 1)))
    eta = rng.normal(0, np.sqrt(vs), (len(t), 1))
    mean = base + s*np.exp(eta)*(t-f*w) - z*h
    noise = rng.normal(0, np.sqrt(ve), t.shape)
    np.testing.assert_array_equal(mean+noise, simulate(data, seed)[1])
    # Oracle diagnostic. If all true individual log slopes had been observed,
    # the variance ratio with an estimated mean would have an exact chi-square pivot.
    df = len(eta)-1
    pivot = df*eta.var(ddof=1)/vs
    lo, hi = chi2.ppf([.025, .975], df)
    return mean, noise, pivot, int(lo <= pivot <= hi)


def estimate(data, start):
    # Fixed independent warm start from the course dataset, never latent variables.
    for order in (11, ORDER):
        model = Marginal(data, start, order)
        fit = model.optimize(model.evaluate(start))
        start = fit.p
    return model, fit


def cross(data, start, i):
    old, new = ORIGINAL[i][0], VALIDATION[i][0]
    parts = {seed: components(data, seed) for seed in [old, new]}
    t, _, w, h = data
    for a, b in [(old, new), (new, old)]:
        mean, _, pivot, hit = parts[a]
        result = dict(individuals=a, noise=b, oracle_pivot=pivot, oracle_hit=hit, status='ok',
                      fit_FDM='', se_FDM='', fit_IIV_ALPHA='', se_IIV_ALPHA='', remaining_step='')
        try:
            _, fit = estimate((t, mean+parts[b][1], w, h), start)
            result['remaining_step'] = fit.residual
            for j in FOCUS:
                result['fit_'+NAMES[j]] = fit.p[j]
                result['se_'+NAMES[j]] = fit.se[j]
        except (ArithmeticError, ValueError, np.linalg.LinAlgError) as exc:
            result['status'] = str(exc)
        yield result


def warm_start():
    reference, = [r for r in read(OLD/'methods_C58.csv') if r['method']=='quadrature']
    return parameters(reference)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    out = parser.parse_args().out
    out.mkdir(parents=True, exist_ok=True)
    data, start = design(), warm_start()
    rows = []
    for i in range(100):
        rows.extend(cross(data, start, i))
        if (i+1) % 10 == 0:
            print('exchanged', len(rows), 'failed', sum(x['status'] != 'ok' for x in rows), flush=True)
            write(out/'c58_crossed.csv', rows)
