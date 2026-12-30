"""Compare C58 estimators on the same ordered subjects and marginal likelihood."""
import csv
import numpy as np

from .foce import fit_foce
from .population import observations, _objective
from .saem import fit_saem

NAMES = ('S0', 'ALPHA', 'FDM', 'ESYMP', 'IIV_S0', 'IIV_ALPHA', 'RESIDUAL')
LOG = [0, 1, 4, 5, 6]


def natural(p):
    result = p.copy()
    result[LOG] = np.exp(result[LOG])
    return result


def coordinates(values):
    p = np.array(values, dtype=float)
    if not np.isfinite(p).all() or np.any(p[LOG] <= 0):
        raise ValueError('C58 expects finite coefficients and positive scales')
    p[LOG] = np.log(p[LOG])
    return p


def in_bounds(p):
    s0, alpha, f, z = natural(p)[:4]
    return bool(.5 <= s0 <= 10 and .01 <= alpha <= 1 and 0 <= f <= .95 and -2 <= z <= 5)


def benchmark(rows, kon, quadrature, nlme=None, r_results=None):
    data = observations(rows, kon)
    reference = coordinates(quadrature)
    # Re-score every method on exactly the same nodes, including the same
    # normalizing constants. Native objective functions are not interchangeable.
    criterion = _objective(*data, reference, 39)
    baseline = criterion(reference)[0]
    results = []

    def record(engine, method, p, seed='', acceptance='', drift=''):
        nll = criterion(p)[0]
        delta = nll-baseline
        if not np.isfinite(delta) or delta < -1.e-4:
            raise ArithmeticError(f'{method}: inconsistent marginal objective')
        # Regression tolerance for the fixed teaching dataset, not a test of significance.
        if engine == 'SciPy' and (delta > 1. or not in_bounds(p)):
            raise ArithmeticError(f'{method}: recheck the fit (NLL gap {delta:.4g})')
        # SAEM in some releases ignores bounds. Retain and flag the raw estimate.
        flag = '' if in_bounds(p) else ' [outside control bounds]'
        result = dict(engine=engine, method=method, seed=seed, **dict(zip(NAMES, natural(p), strict=True)),
                      marginal_nll=nll, excess_nll=delta, acceptance=acceptance, tail_drift=drift,
                      in_bounds=in_bounds(p))
        results.append(result)
        print(f'  {engine} {method} {seed} FDM={p[2]:.6f} ESYMP={p[3]:.6f} NLL gap={delta:.5f}{flag}')

    record('SciPy', 'quadrature', reference)
    if nlme is not None:
        record('R', 'nlme', coordinates(nlme))
    foce, _ = fit_foce(data)
    record('SciPy', 'foce', foce)
    laplace, _ = fit_foce(data, second_order=True)
    record('SciPy', 'laplace', laplace)
    for seed in (58, 59, 60):
        p, rate, drift = fit_saem(data, seed)
        record('SciPy', 'saem', p, seed, rate, drift)

    if r_results:
        seen = set()
        for path in r_results:
            with path.open(encoding='utf8') as fp:
                for row in csv.DictReader(fp):
                    key = row['method'], int(row['seed'])
                    if key in seen:
                        raise ValueError(f'Duplicate R fit {key}')
                    seen.add(key)
                    p = coordinates([row[k] for k in NAMES])
                    record('nlmixr2est', key[0], p, key[1])
                    if key[0] in ('foce', 'focei') and (not in_bounds(p) or abs(p-foce).max() > .02):
                        raise ArithmeticError(f'Disagreement with independent FOCE: {key}')
        if not {('foce', 42), ('focei', 42), *(('saem', i) for i in range(58, 61))} <= seen:
            raise ValueError('Expected FOCE, FOCEI and three SAEM seeds')
        for method in {m for m, seed in seen if m.startswith('saem')}:
            if {seed for m, seed in seen if m == method} != {58, 59, 60}:
                raise ValueError(f'Expected all three SAEM seeds for {method}')
    return results
