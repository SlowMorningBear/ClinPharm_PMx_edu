"""Recompute C109 evidence tables and check all archived profile targets."""
import argparse
from pathlib import Path

import numpy as np
from scipy.stats import binomtest, chi2, norm

from .c109_check import OUTPUT, read, read_fit
from .c109_data import DESIGN, SEED, write
from .c109_fit import LOG, NAMES, grid, internal, natural, objective, observations, optimize
from .c109_profiles import FOCUS, GRIDS, LIMIT, moments
from .c109_sampling import CROSSED, FINE, FRESH, HERE, PAIRS, design, oracle, sample


def column(rows, key):
    values = np.array([float(r[key]) for r in rows])
    if not np.isfinite(values).all():
        raise ValueError(f'C109 nonfinite {key}')
    return values


def parameters(row):
    values = np.array([float(row[k]) for k in NAMES])
    if not (np.all(np.isfinite(values)) and np.all(values[LOG] > 0)
            and abs(values[5]) < 1 and abs(values[6]) < .5):
        raise ValueError('C109 invalid parameter vector')
    return internal(values)


def check_table(saved, fresh, atol=1e-8, rtol=1e-8):
    for row, new in zip(saved, fresh, strict=True):
        if row.keys() != new.keys():
            raise ValueError('C109 columns changed')
        for k, value in new.items():
            if str(value) == row[k]:
                continue
            if isinstance(value, str) or not np.isclose(float(row[k]), value, atol=atol, rtol=rtol):
                raise ValueError(f'C109 {k}: {row[k]} vs {value}')


def check_sampling(rows):
    if [(int(r['subjects']), int(r['errors'])) for r in rows] != PAIRS:
        raise ValueError('C109 incomplete, duplicated or reordered sampling archive')
    for pos, (r, (a, b)) in enumerate(zip(rows, PAIRS, strict=True)):
        if r['status'] != 'ok' or int(r['grid_seed']) != 2000000+10*pos:
            raise ValueError(f'C109 unresolved cohort {a}/{b}')
        parameters(r)
        count = int(r['points'])
        if not (count in (256, 512, 1024) and 0 <= float(r['change']) < .05
                and .02*count < float(r['min_ess']) <= count
                and 0 <= float(r['max_score']) < .001):
            raise ValueError(f'C109 invalid convergence record {a}/{b}')
        for k, value in oracle(a).items():
            if not np.isclose(value, float(r[k]), atol=1e-12, rtol=1e-10):
                raise ValueError(f'C109 mismatched simulated effects {a}/{b}')
        for field in ('fine_sex', 'fine_variance'):
            if (a == b and a in FINE) != bool(r[field]):
                raise ValueError('Unexpected fine-grid cohort')
    fine = [r for r in rows if r['fine_sex']]
    for k, other in [('SEX', 'fine_sex'), ('OMEGA_V2', 'fine_variance')]:
        if max(abs(column(fine, k)-column(fine, other))) > .003:
            raise ValueError(f'C109 check integration sensitivity of {k}')


def describe(group, rows, key, ref, target):
    x, known = column(rows, key), column(rows, ref)
    n = len(x)
    diff = x-known
    sd = x.std(ddof=1)
    event = x > 0 if key == 'SEX' else x < target
    oracle_event = known > 0 if key == 'SEX' else known < target
    count = int(event.sum())
    interval = binomtest(count, n).proportion_ci(method='wilson')
    correlation = '' if np.ptp(known) == 0 else np.corrcoef(x, known)[0, 1]
    return dict(group=group, parameter=key, n=n, target=target, mean=x.mean(), sd=sd,
                mcse=sd/np.sqrt(n), median=np.median(x), q025=np.quantile(x, .025),
                q975=np.quantile(x, .975), oracle_mean=known.mean(),
                mean_difference=diff.mean(), sd_difference=diff.std(ddof=1),
                oracle_correlation=correlation, event='positive' if key == 'SEX' else 'below_target',
                count=count, proportion=count/n, wilson_lo=interval.low, wilson_hi=interval.high,
                oracle_count=int(oracle_event.sum()), discordant=int(sum(event != oracle_event)))


def summaries(rows):
    check_sampling(rows)
    n = len(FRESH)
    truth, _ = design()
    groups = [('fresh', rows[:n]), ('same_people', rows[n:n+len(CROSSED)]),
              ('same_noise', rows[n+len(CROSSED):])]
    return [describe(group, part, key, ref, target) for group, part in groups
            for key, ref, target in [('SEX', 'oracle_sex', truth[6]),
                                     ('OMEGA_V2', 'true_sample_variance', truth[10])]]


def analytic():
    truth, (_, _, sex, _) = design()
    n0, n1 = (sum(sex == k) for k in (0, 1))
    if n0 != n1 or len(DESIGN) != 300:
        raise ValueError('C109 balanced reference design expected')
    se = np.sqrt(truth[9]*(1/n0+1/n1))
    beta = np.log1p(truth[6])
    ref = oracle(SEED)
    pivot = (len(sex)-1)*ref['true_sample_variance']/truth[10]
    return dict(n0=n0, n1=n1, beta=beta, se_log_ratio=se, sign_error=norm.cdf(beta/se),
                sample_variance_cdf=chi2.cdf(pivot, len(sex)-1), **ref)


def first_cohorts():
    # Decompose the original six fitted contrasts on the log-ratio scale.
    truth, _ = design()
    first = read_fit(OUTPUT/'c109_fit.csv')
    extra = read(OUTPUT/'c109_replicates.csv')
    if [int(r['data_seed']) for r in extra] != list(range(SEED+1, SEED+6)):
        raise ValueError('Cannot match C109 historical fit seeds')
    rows = []
    for seed, fit in enumerate([first, *map(parameters, extra)], SEED):
        reference = oracle(seed)
        sex, v = fit[6], np.exp(fit[10])
        remainder = np.log1p(sex)-np.log1p(reference['oracle_sex'])
        rows.append(dict(seed=seed, **reference, estimated_sex=sex,
                         log_sex_residual=remainder, estimated_variance=v,
                         variance_residual=v-reference['true_sample_variance'],
                         log_sex_truth=np.log1p(truth[6])))
    return rows


def check_profiles(out):
    data = observations(read(OUTPUT/'c109_data.csv'))
    for actual, expected in zip(sample(SEED, SEED), data, strict=True):
        np.testing.assert_allclose(actual, expected, rtol=1e-10, atol=1e-10)
    anchor = read_fit(OUTPUT/'c109_fit.csv')
    rows = read(out/'profiles.csv')
    if len(rows) != 7*len(GRIDS):
        raise ValueError('C109 missing profile records')
    checks = []
    truth, _ = design()
    for order, seed in GRIDS:
        subset = [r for r in rows if int(r['seed']) == seed]
        fn = objective(data, grid(data, anchor, order, seed))
        p, fit = optimize(fn, anchor)
        checks.extend(dict(points=2**order, seed=seed, **row) for row in moments(fn, p))
        for k in FOCUS:
            keys = ['generating']+(['null'] if k == 6 else [])+['lower95', 'upper95']
            tests = [r for r in subset if r['parameter'] == NAMES[k]]
            if [r['test'] for r in tests] != keys:
                raise ValueError('C109 profile sequence changed')
            for r in tests:
                x = parameters(r)
                v, score = fn(x)
                _, weights, _ = fn(x, details=True)
                minimum_ess = np.min(1/(weights**2).sum(1))
                statistic = 2*(v-fit.fun)
                if not (int(r['points']) == 2**order and abs(v-float(r['nll'])) < 1e-4
                        and abs(fit.fun-float(r['optimum'])) < 1e-4
                        and abs(natural(p)[k]-float(r['estimate'])) < 1e-5
                        and abs(statistic-float(r['lr'])) < 1e-4 and minimum_ess > 10
                        and np.isclose(minimum_ess, float(r['min_ess']), rtol=1e-5)
                        and np.max(abs(np.delete(score, k))) < .2):
                    raise ValueError(f'C109 invalid profile fit {seed}/{k}')
                test = r['test']
                if test in ('lower95', 'upper95'):
                    if abs(statistic-LIMIT) > 1e-4 or (x[k] < p[k]) != (test == 'lower95'):
                        raise ValueError('C109 inconsistent profile endpoint')
                elif not np.isclose(x[k], internal(truth)[k] if test == 'generating' else 0., atol=1e-12, rtol=0):
                    raise ValueError('C109 incorrect profile restriction')
    check_table(read(out/'moments.csv'), checks, rtol=.001, atol=2e-5)


def review(out, export):
    stats = summaries(read(out/'sampling.csv'))
    for name, rows in [('sampling_summary', stats), ('oracle', [analytic()]),
                       ('first_cohorts', first_cohorts())]:
        path = out/f'{name}.csv'
        if export:
            write(path, rows)
        else:
            check_table(read(path), rows)
    for r in stats:
        print('{group} {parameter} mean={mean:.6f} SD={sd:.6f} {event} {count}/{n}'.format(**r))
    check_profiles(out)
    print('C109 profile targets, sampling and moments checked')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=HERE)
    parser.add_argument('--export', action='store_true', help='write derived summary CSVs')
    args = parser.parse_args()
    review(args.out, args.export)
