"""Audit the complete paired C58 evidence and recompute tables without redoing the chains."""
import argparse
from pathlib import Path

import numpy as np
from scipy.stats import binomtest, chi2

from .benchmark import LOG, NAMES, coordinates, in_bounds
from .c58_chains import ARCHIVE, ORIGINAL, REPEATS, VALIDATION, keys
from .c58_confirmation import SEEDS, PROFILE
from .c58_inference import Z95, FOCUS
from .c58_study import FINE, parameters
from .saem_stability import ROOT, TRUTH, check, read, write

OUTPUT = ROOT/'tests/fixtures/nonmem/c58'
TARGET = coordinates(TRUTH)


def column(rows, field):
    x = np.array([float(r[field]) for r in rows])
    if not np.all(np.isfinite(x)):
        raise ValueError(f'Nonfinite {field}')
    return x


def complete(rows, expected):
    if keys(rows) != expected:
        raise ValueError('Incomplete or reordered C58 cohorts')
    for r in rows:
        if r['status'] != 'ok':
            raise ValueError(f"Unresolved fit for {r['data_seed']}: {r['status']}")
    if np.any(abs(column(rows, 'acceptance')-.5) >= .5) or min(column(rows, 'drift')) < 0:
        raise ValueError('Invalid chain diagnostics')


def check_fits(chains, pairs):
    complete(chains, ORIGINAL+VALIDATION)
    complete(pairs, ORIGINAL+VALIDATION)
    for field in ('acceptance', 'drift'):
        np.testing.assert_array_equal(column(pairs, field), column(chains, field))
    for r, chain in zip(pairs, chains, strict=True):
        raw = parameters(chain)
        np.testing.assert_allclose([float(r['raw_'+k]) for k in NAMES], raw, atol=1e-10, rtol=1e-10)
        if not (in_bounds(raw) and in_bounds(np.array([float(r['fit_'+k]) for k in NAMES]))):
            raise ValueError('C58 out of bounds')
        for field in ('grid_se', 'grid_shift', 'grid_lr'):
            if (int(r['data_seed']) in FINE) != bool(r[field]):
                raise ValueError('Unexpected C58 sensitivity subset')
        # Reconstruct both historical endpoints, not just the old hit counts.
        if 'S0_lo' in chain:
            width = Z95*np.array([float(r['se11_'+k]) for k in NAMES])
            for suffix, endpoint in [('_lo', raw-width), ('_hi', raw+width)]:
                np.testing.assert_allclose(coordinates([chain[k+suffix] for k in NAMES]),
                                           endpoint, atol=1e-8, rtol=1e-8)
    fine = [r for r in pairs if r['grid_se']]
    for rows, field, limit in [(pairs, 'remaining_step', 1e-4), (fine, 'grid_se', .005),
                               (fine, 'grid_shift', .01), (fine, 'grid_lr', .05)]:
        if np.max(abs(column(rows, field))) > limit:
            raise ValueError(f'C58 refinement or grid sensitivity: {field}')
    for field in ('delta_nll', 'lr_FDM', 'lr_IIV_ALPHA'):
        if min(column(pairs, field)) < 0:
            raise ValueError(f'Invalid likelihood difference: {field}')


def wald(rows, j, prefix, se_prefix):
    errors = column(rows, prefix+NAMES[j])-TARGET[j]
    se = column(rows, se_prefix+NAMES[j])
    if min(se) <= 0:
        raise ValueError('Nonpositive standard error')
    return errors, se, abs(errors) <= Z95*se


def summary(rows, group):
    result = []
    methods = [('SAEM11', 'raw_', 'se11_'), ('SAEM17', 'raw_', 'se17_'),
               ('ML17', 'fit_', 'se_'), ('profile17', 'fit_', 'se_')]
    profile = FOCUS
    if group == 'confirmation':
        methods = methods[2:]  # compare against ML Wald since no SAEM chains were used
        profile = PROFILE
        if [int(r['data_seed']) for r in rows] != list(SEEDS):
            raise ValueError('Unexpected confirmation seeds')
        if any(r['status'] != 'ok' for r in rows) or max(abs(column(rows, 'remaining_step'))) > 1e-4:
            raise ValueError('Failed C58 confirmation fit')
        if any(not in_bounds(np.array([float(r['fit_'+k]) for k in NAMES])) for r in rows):
            raise ValueError('C58 confirmation out of bounds')
        for j in profile:
            if min(column(rows, 'lr_'+NAMES[j])) < 0:
                raise ValueError('Negative profile statistic')
    for j, name in enumerate(NAMES):
        raw, _, baseline = wald(rows, j, *methods[0][1:])
        for label, center, width in methods:
            if label == 'profile17' and j not in profile:
                continue
            error, se, hit = wald(rows, j, center, width)
            if label == 'profile17':
                hit = column(rows, 'lr_'+name) <= Z95**2
            n, hits = len(rows), int(hit.sum())
            p = hits/n
            ci = binomtest(hits, n).proportion_ci(method='wilson')
            gains, losses = int(sum(hit & ~baseline)), int(sum(baseline & ~hit))
            result.append(dict(
                group=group, parameter=name, scale='log' if j in LOG else 'identity', method=label,
                n=n, hits=hits, coverage=p, mcse=np.sqrt(p*(1-p)/n), wilson_lo=ci.low,
                wilson_hi=ci.high, estimate_below_on_miss=sum(~hit & (error < 0)),
                estimate_above_on_miss=sum(~hit & (error > 0)), gained=gains, lost=losses,
                paired_p=binomtest(gains, gains+losses).pvalue if gains+losses else 1.,
                bias=error.mean(), rmse=np.sqrt(np.mean(error**2)), empirical_sd=error.std(ddof=1),
                mean_wald_se=se.mean(), sd_change_from_baseline=(error-raw).std(ddof=1)))
    return result


def within(chains, repeats, pairs):
    complete(repeats, REPEATS)
    grouped = np.array([[parameters(chains[i]), *map(parameters, repeats[3*i:3*i+3])]
                        for i in range(25)])
    sd = np.sqrt(np.mean(grouped.var(axis=1, ddof=1), axis=0))
    result = []
    for j, name in enumerate(NAMES):
        mean_se = column(pairs[:25], 'se11_'+name).mean()
        result.append(dict(parameter=name, cohorts=25, chains=4, within_sd=sd[j],
                           mean_wald_se=mean_se, ratio=sd[j]/mean_se))
    return result


def exchange(pairs, swapped):
    expected = [(a, b) for (i, _), (j, _) in zip(ORIGINAL, VALIDATION[:100], strict=True)
                for a, b in ((i, j), (j, i))]
    if [(int(x['individuals']), int(x['noise'])) for x in swapped] != expected:
        raise ValueError('Unexpected C58 noise exchange')
    if any(x['status'] != 'ok' for x in swapped) or max(abs(column(swapped, 'remaining_step'))) > 1e-4:
        raise ValueError('C58 noise exchange did not converge')
    lo, hi = chi2.ppf([.025, .975], 449)
    pivot = column(swapped, 'oracle_pivot')
    np.testing.assert_array_equal(column(swapped, 'oracle_hit'), (lo <= pivot) & (pivot <= hi))
    result = []
    for i in range(2):
        for j in range(2):
            rows = pairs[100*i:100*i+100] if i == j else swapped[i::2]
            oracle = swapped[i::2]
            for k in FOCUS:
                e, se, hit = wald(rows, k, 'fit_', 'se_')
                result.append(dict(individuals=['old', 'new'][i], noise=['old', 'new'][j],
                                   parameter=NAMES[k], n=len(rows), hits=int(hit.sum()),
                                   bias=e.mean(), empirical_sd=e.std(ddof=1), mean_se=se.mean(),
                                   oracle_slope_hits=int(column(oracle, 'oracle_hit').sum()) if k == 5 else ''))
    return result


def review(out, export):
    chains = read(ARCHIVE) + read(out/'c58_validation.csv')
    pairs = read(out/'c58_pairs.csv')
    check_fits(chains, pairs)
    tables = dict(summary=summary(pairs[:100], 'original')+summary(pairs[100:], 'validation'),
                  confirmation_summary=summary(read(out/'c58_confirmation.csv'), 'confirmation'),
                  within=within(chains, read(out/'c58_repeats.csv'), pairs),
                  exchange=exchange(pairs, read(out/'c58_crossed.csv')))
    for name, rows in tables.items():
        (write if export else check)(out/f'c58_{name}.csv', rows)
    for row in tables['summary']+tables['confirmation_summary']:
        if row['parameter'] in ('FDM', 'IIV_ALPHA', 'ALPHA'):
            print('{group} {parameter} {method}: {hits}/{n} ({gained} gained, {lost} lost)'.format(**row))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=OUTPUT)
    parser.add_argument('--export', action='store_true', help='write the three summary tables')
    args = parser.parse_args()
    review(args.out, args.export)
