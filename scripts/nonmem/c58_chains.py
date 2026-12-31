"""Fixed-seed C58 experiment. Only this module needs to run the expensive SAEM chains."""
import argparse
from pathlib import Path

import numpy as np

from .benchmark import NAMES, natural, in_bounds
from .saem import fit_saem
from .saem_stability import design, read, simulate, write

ARCHIVE = Path(__file__).resolve().parents[2] / 'tests/fixtures/nonmem/c58/saem/saem_replicates.csv'
VALIDATION = [(582000+i, 583000+i) for i in range(500)]
# First 25 original cohorts, with three additional streams each, regardless of old results.
REPEATS = [(580100+i, 584000+3*i+j) for i in range(25) for j in range(3)]
ORIGINAL = [(580100+i, 581100+i) for i in range(100)]


def endpoint(data, ds, cs):
    row = dict(data_seed=ds, chain_seed=cs, status='ok', acceptance='', drift='',
               **dict.fromkeys(NAMES, ''))
    try:
        p, row['acceptance'], row['drift'] = fit_saem(
            simulate(data, ds), cs, burn=200, iterations=300, chains=1)
        row.update(zip(NAMES, natural(p), strict=True))
        if not in_bounds(p):
            raise ArithmeticError('Outside control bounds')
    except (ArithmeticError, ValueError, np.linalg.LinAlgError) as error:
        row['status'] = str(error)
    return row


def keys(rows):
    return [(int(r['data_seed']), int(r['chain_seed'])) for r in rows]


def verify_replay(rows):
    prior = read(ARCHIVE)
    if keys(rows) != ORIGINAL or keys(prior) != ORIGINAL:
        raise ValueError('Missing or unexpected C58 seed pair')
    for saved, fit in zip(prior, rows, strict=True):
        if saved['status'] != fit['status']:
            raise ValueError('Different fit status')
        if fit['status'] == 'ok':
            fields = (*NAMES, 'drift', 'acceptance')
            np.testing.assert_allclose([float(saved[k]) for k in fields],
                                       [float(fit[k]) for k in fields], rtol=1e-8, atol=1e-10)


def run(pairs, filename):
    data = design()
    rows = []
    for ds, cs in pairs:
        rows.append(endpoint(data, ds, cs))
        if len(rows) % 25 == 0:
            print(filename.name, len(rows), 'failed', sum(r['status'] != 'ok' for r in rows), flush=True)
            write(filename, rows)
    return rows


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('group', choices=['validation', 'repeats', 'replay'])
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    pairs = dict(validation=VALIDATION, repeats=REPEATS, replay=ORIGINAL)[args.group]
    rows = run(pairs, args.out / ('c58_' + args.group + '.csv'))
    if args.group == 'replay':
        verify_replay(rows)
