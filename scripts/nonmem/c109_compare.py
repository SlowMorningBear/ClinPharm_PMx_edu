"""Score C109 estimators on common independent nodes, without mixing native OFVs."""
import argparse
from pathlib import Path

import numpy as np

from .c109_check import OUTPUT, read, read_fit
from .c109_data import write
from .c109_fit import NAMES, grid, natural, objective, observations, optimize
from .c109_review import HERE, check_table, column, parameters

SCRAMBLES = range(1101, 1105)


def read_saem(folder, long=False, live=False):
    prefix = 'saem_long' if long else 'saem'
    estimates, trace, checks = [read(folder/f'{prefix}{suffix}.csv')
                                for suffix in ('', '_trace', '_diag')]
    seeds = [109] if live or long else [109, 110, 111]
    burn, em = (400, 300) if long else (200, 200)
    for rows in (estimates, checks):
        if [int(r['seed']) for r in rows] != seeds:
            raise ValueError(f'Unexpected {prefix} seeds')
    expected = [(seed, step) for seed in seeds for step in range(50, burn+em+1, 50)]
    if [(int(r['seed']), int(r['iter'])) for r in trace] != expected:
        raise ValueError('Incomplete SAEM trace')
    for step in trace:
        parameters(step)
    fits = {}
    for seed, row, diag in zip(seeds, estimates, checks, strict=True):
        if row['status'] != 'ok' or [int(diag[k]) for k in
                ('nBurn', 'nEm', 'nmc', 'doses', 'observations', 'negative_dv')] != [
                    burn, em, 1, 300, 3900, 163]:
            raise ValueError(f'Failed or incomplete {prefix} fit, seed {seed}')
        for field in ('max_abs_pred', 'max_abs_ipred', 'max_abs_iwres'):
            if not 0 <= float(diag[field]) < 1e-6:
                raise ValueError(f'Check SAEM units or residuals for {seed}')
        endpoint = parameters(row)
        steps = [parameters(r) for r in trace if int(r['seed']) == seed]
        np.testing.assert_allclose(steps[-1], endpoint, rtol=1e-8, atol=1e-9)
        fits[f'{prefix}_{seed}'] = endpoint
    return fits


def check_history(history, name, diag):
    row, = read(history/f'R_C109_{name}_history.csv')
    if (row['run'] != name or row['last_iter'] != diag['iterations']
            or row['run_info'] != diag['run_info'] or row['message'] != diag['message']
            or int(row['feval']) >= int(row['maxfun'])
            or row['restarts'] != ('2' if name == 'alternate' else '0')):
        raise ValueError(f'Inconsistent C109 optimizer history for {name}')
    best = float(diag['lowest_objf'])
    last_gap = float(row['last_objf']) - best
    if not (np.isclose(float(row['lowest_objf']), best, atol=1e-8, rtol=0)
            and np.isclose(float(row['reported_objf']), float(diag['reported_objf']), atol=1e-8, rtol=0)
            and np.isclose(float(row['reported_minus_lowest']), float(diag['gap']), atol=1e-8)
            and np.isclose(float(row['last_minus_lowest']), last_gap, atol=1e-8)
            and 0 <= last_gap < .001):
        raise ValueError(f'Inconsistent C109 objectives for {name}')
    if name == 'polish':
        if last_gap > 1e-8 or abs(float(row['search_last_minus_lowest'])) > 1e-8:
            raise ValueError('C109 state-restored endpoint mismatch')
    elif not (last_gap > 0 and 'last objective' in row['run_info']):
        raise ValueError('Missing C109 legacy exit warning')
    if name != 'alternate' and not (row['same_as_best'] == 'TRUE'
                                     and float(row['max_abs_final_vs_last']) < 1e-10):
        raise ValueError(f'Unmatched C109 final parameters for {name}')


def read_foce(folder, name, live=False, history=None):
    diag, = read(folder/f'R_C109_{name}_diag.csv')
    gap = float(diag['reported_objf'])-float(diag['lowest_objf'])
    if (diag['method'] != 'focei' or int(diag['doses']) != 300
            or int(diag['observations']) != 3900
            or int(diag['negative_dv']) != 163 or 'Normal exit' not in diag['message']
            or not np.isclose(float(diag['gap']), gap, atol=1e-8) or abs(gap) >= .01):
        raise ValueError(f'C109 invalid {name} FOCEI diagnostics')
    if name == 'polish':
        bound = 1e-5 if live else 1e-8
        if abs(gap) > bound or (not live and diag['run_info']):
            raise ValueError('Check C109 state-restored fit')
        if live:
            print('C109 live polish gap', gap, 'run_info', diag['run_info'] or '(empty)')
    if history:
        check_history(history, name, diag)
    return read_fit(folder/f'R_C109_{name}.csv')


def score(data, anchor, params, se):
    results = []
    for seed in SCRAMBLES:
        fn = objective(data, grid(data, anchor, 10, seed))
        baseline = fn(anchor)[0]
        for method, p in params.items():
            ll, weights, _ = fn(p, details=True)
            nll = -ll.sum()
            delta = nll-baseline
            min_ess = np.min(1/(weights**2).sum(1))
            z = (p-anchor)/se
            # Gross regression checks only. Report differences much smaller than these.
            if not (-.1 < delta < 8 and max(abs(z)) < 3 and min_ess > 10):
                raise ArithmeticError(f'Check {method} on {seed}: {delta=}, {min_ess=}, {z=}')
            results.append(dict(method=method, scramble=seed, nll=nll, reference=baseline,
                                delta=delta, min_ess=min_ess, max_abs_se=max(abs(z)),
                                largest=NAMES[np.argmax(abs(z))], sex_se=z[6],
                                variance_se=z[10], q_se=z[2]))
    return results


def compare(folder, live=None, export=False):
    data = observations(read(OUTPUT/'c109_data.csv'))
    anchor = read_fit(OUTPUT/'c109_fit.csv')
    se = column(read(OUTPUT/'c109_fit.csv'), 'se_internal')
    if live:
        methods = {name: read_foce(live, name, live=True) for name in ('fit', 'polish')}
        saem = read_saem(live, live=True)
    else:
        history = folder/'foce'
        methods = {name: read_foce(OUTPUT, name, history=history) for name in ('fit', 'alternate')}
        methods.update({name: read_foce(history, name, history=history) for name in ('refine', 'polish')})
        saem = {**read_saem(folder), **read_saem(folder, long=True)}
    methods.update(saem)

    # Keep the raw fits. Re-optimize separately using each SAEM endpoint to
    # locate its own nodes. No simulation truths or reference parameters are inputs.
    refined = []
    for i, (name, p) in enumerate(saem.items()):
        seed = 31090+i
        fn = objective(data, grid(data, p, 9, seed))
        fitted, opt = optimize(fn, p)
        gain = fn(p)[0]-opt.fun
        if not (gain >= -1e-7 and max(abs((fitted-anchor)/se)) < .25):
            raise ArithmeticError(f'C109 unstable marginal refinement from {name}')
        methods[name+'_ml'] = fitted
        refined.append(dict(start=name, grid_seed=seed, nll_drop=gain,
                            **dict(zip(NAMES, natural(fitted), strict=True))))

    scores = score(data, anchor, methods, se)
    for method in methods:
        delta = column([r for r in scores if r['method'] == method], 'delta')
        print(f'{method} mean NLL difference {delta.mean():.6f}, range [{delta.min():.6f}, {delta.max():.6f}]')
    if not live:
        for name, rows in [('refined', refined), ('scores', scores)]:
            path = folder/f'{name}.csv'
            if export:
                write(path, rows)
            else:
                check_table(read(path), rows, atol=2e-4, rtol=2e-5)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=HERE)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--live', type=Path, help='new R fit, polish and single seed 109 outputs')
    mode.add_argument('--export', action='store_true', help='write score and refinement tables')
    args = parser.parse_args()
    compare(args.out, args.live, args.export)
