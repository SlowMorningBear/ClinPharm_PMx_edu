"""Independent C58 check after the 500-run experiment. No stochastic optimization."""
import argparse
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path

import numpy as np

from .benchmark import NAMES, coordinates
from .c58_crossed import estimate, warm_start
from .c58_inference import FOCUS
from .saem_stability import TRUTH, design, simulate, write

SEEDS = range(585000, 586000)
PROFILE = (1, *FOCUS)  # also check the typical slope, distinct from slope variance


@lru_cache(maxsize=1)
def inputs():
    return design(), warm_start()


def confirm(seed):
    record = dict(data_seed=seed, status='ok', remaining_step='')
    for prefix in ('fit_', 'se_'):
        record.update(dict.fromkeys((prefix+k for k in NAMES), ''))
    record.update(dict.fromkeys(('lr_'+NAMES[k] for k in PROFILE), ''))
    data, start = inputs()
    sample = simulate(data, seed)
    try:
        # Warm start and re-centering depend only on the observed data.
        model, fit = estimate(sample, start)
        record['remaining_step'] = fit.residual
        for prefix, values in [('fit_', fit.p), ('se_', fit.se)]:
            record.update(zip((prefix+k for k in NAMES), values, strict=True))
        target = coordinates(TRUTH)
        for k in PROFILE:
            record['lr_'+NAMES[k]] = model.lr(fit, k, target[k])
    except (ArithmeticError, ValueError, np.linalg.LinAlgError) as error:
        record['status'] = str(error)
    return record


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--workers', type=int, default=1)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    rows = []
    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        for row in pool.map(confirm, SEEDS, chunksize=5):
            rows.append(row)
            if len(rows) % 50 == 0:
                print('C58 confirmation', len(rows), 'failed', sum(r['status'] != 'ok' for r in rows), flush=True)
                write(args.out/'c58_confirmation.csv', rows)
