"""Paired C58 experiment: change one part of the estimation pipeline at a time."""
import argparse
from pathlib import Path

import numpy as np

from .benchmark import NAMES, coordinates
from .c58_chains import ARCHIVE, ORIGINAL, VALIDATION, keys
from .c58_inference import FOCUS, Marginal
from .saem_stability import TRUTH, design, read, simulate, write

ORDER = 17
# Recenter and increase order for these predetermined cohorts, including both splits.
FINE = {ds for ds, _ in ORIGINAL[:10] + VALIDATION[::25]}


def parameters(row):
    return coordinates([row[k] for k in NAMES])


def measure(data, row):
    """Fit on DV alone. Only interval assessment uses the generating coefficients."""
    ds = int(row['data_seed'])
    result = dict(data_seed=ds, chain_seed=int(row['chain_seed']), status=row['status'],
                  acceptance=row['acceptance'], drift=row['drift'])
    for prefix in ('raw_', 'se11_', 'se17_', 'fit_', 'se_'):
        result.update(dict.fromkeys((prefix+k for k in NAMES), ''))
    result.update(delta_nll='', remaining_step='', lr_FDM='', lr_IIV_ALPHA='',
                  grid_se='', grid_shift='', grid_lr='')
    if result['status'] != 'ok':
        return result
    try:
        sample = simulate(data, ds)
        start = parameters(row)
        # Raw and refined coordinates: logs for both location and variance terms.
        coarse = Marginal(sample, start, 11).evaluate(start)
        objective = Marginal(sample, start, ORDER)
        initial = objective.evaluate(start)
        estimate = objective.optimize(initial)
        for prefix, values in [('raw_', start), ('se11_', coarse.se), ('se17_', initial.se),
                               ('fit_', estimate.p), ('se_', estimate.se)]:
            result.update(zip((prefix+k for k in NAMES), values, strict=True))
        result.update(delta_nll=initial.nll-estimate.nll, remaining_step=estimate.residual)
        # Test at truth = whether the 95% profile likelihood set covers truth.
        # This avoids solving for both endpoints in every replicate.
        target = coordinates(TRUTH)
        lr = [objective.lr(estimate, k, target[k]) for k in FOCUS]
        result.update(lr_FDM=lr[0], lr_IIV_ALPHA=lr[1])
        if ds in FINE:
            fine = Marginal(sample, estimate.p, 27)
            refit = fine.optimize(fine.evaluate(estimate.p))
            fine_lr = [fine.lr(refit, k, target[k]) for k in FOCUS]
            result.update(grid_se=max(abs(estimate.se/refit.se-1)),
                          grid_shift=max(abs((refit.p-estimate.p)/refit.se)),
                          grid_lr=max(abs(np.subtract(fine_lr, lr))))
    except (ArithmeticError, ValueError, np.linalg.LinAlgError) as exc:
        result['status'] = str(exc)
    return result


def measure_all(out):
    original = read(ARCHIVE)
    validation = read(out/'c58_validation.csv')
    if keys(original) != ORIGINAL or keys(validation) != VALIDATION:
        raise ValueError('Missing, reordered or duplicate pairs')
    data = design()
    rows = []
    for i, row in enumerate(original + validation, 1):
        rows.append(measure(data, row))
        if i % 25 == 0:
            print('paired estimates', i, 'failed', sum(r['status'] != 'ok' for r in rows), flush=True)
            write(out/'c58_pairs.csv', rows)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    measure_all(parser.parse_args().out)
