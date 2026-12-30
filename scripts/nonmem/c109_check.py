"""Check full C109 recovery, integration stability and external fits on synthetic data."""
import argparse
import csv
import os
from pathlib import Path

if __name__ == '__main__':
    for key in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS', 'MKL_NUM_THREADS'):
        os.environ[key] = '1'

import numpy as np
from scipy.special import logsumexp, ndtr, ndtri, roots_hermitenorm
from scipy.stats import chi2, qmc

from .c109_data import DESIGN, OUTPUT, SEED, TIMES, course, generate, write
from .c109_fit import NAMES, START, fit_population, grid, internal, location, natural, objective, observations, profile, proposal
from .design import Trial
from .replay import predict


def replicates(count):
    """Independent datasets with smaller final grids. This is a sensitivity check."""
    rows = []
    for seed in range(SEED+1, SEED+1+count):
        records, _, _ = generate(seed)
        p, trace = fit_population(observations(records), last_order=9, seed=100*seed)
        rows.append(dict(data_seed=seed, **trace[-1]))
        print(f'C109 seed {seed} estimates: {natural(p)}', flush=True)
    return rows


def read(path):
    with path.open(newline='', encoding='ascii') as stream:
        return list(csv.DictReader(stream))


def scaled_check(label, actual, expected, limit=1.e-8):
    error = np.max(abs(actual-expected)/(1+abs(expected)))
    if not error < limit:
        raise ArithmeticError(f'C109 {label} mismatch: {error}')
    print(f'C109 {label} max scaled difference {error:.3g}')


def check_simulation(records, rx_path):
    generated, effects, ref = generate()
    for filename, source, expected in [('data', records, generated),
                                        ('truth', read(OUTPUT/'c109_truth.csv'), effects)]:
        if len(source) != len(expected) or source[0].keys() != expected[0].keys():
            raise ValueError(f'C109 {filename} shape or header changed')
        actual, target = [np.array([[row[k] for k in expected[0]] for row in rows], dtype=float)
                          for rows in (source, expected)]
        scaled_check(filename, actual, target, 1.e-10)

    model = course()
    truth = np.array([*model.theta, *model.variances['OMEGA']])
    p = internal(truth)
    data = observations(records)
    eta = np.array([[r[f'ETA{j}'] for j in range(1, 5)] for r in effects])
    nodes = location(p, data[1], data[2])+eta
    f = profile(data, nodes)/truth[2]
    scaled_check('convolution vs matrix', f, ref[:, :, 0])
    scaled_check('conditional SD', np.hypot(f*truth[7], truth[8]), ref[:, :, 1])
    if rx_path:
        rx = read(rx_path)
        times = np.array([[float(r['ID']), float(r['TIME'])] for r in rx])
        expected = np.array([(i+1, t) for i in range(len(DESIGN)) for t in TIMES])
        if not np.array_equal(times, expected):
            raise ValueError('C109 rxode2 timing/order')
        scaled_check('rxode2 vs matrix', np.array([float(r['IPRED']) for r in rx]), ref[:, :, 0].ravel())

    # Use distinct WT/AGE/SEX/dose combinations and the largest absolute ETA per column.
    indices = np.unique([0, 19, 28, 31, 40, 59, *abs(eta).argmax(0)])
    for i in indices:
        wt, age, sex, mg = DESIGN[i]
        trial = Trial('C109', 'full', model.theta, dict(WT=wt, AGE=age, SEX=sex, MDV=0, DV=0),
                      TIMES, ((0, mg, 0),), eta=tuple(eta[i]))
        values = np.array([r['IPRED'] for r in predict(model, trial)])
        if not np.max(abs(values-f[i])/(1+abs(values))) < 1.e-8:
            raise ArithmeticError(f'C109 ODE replay subject {i+1}')
    return truth, eta


def information(data, p):
    fn = objective(data, grid(data, p, 9, seed=7109))
    probe = p+.003
    step = 1.e-5
    steps = step*np.eye(len(p))
    numeric = np.array([(fn(probe+h)[0]-fn(probe-h)[0])/(2*step) for h in steps])
    scaled_check('gradient', numeric, fn(probe)[1], 2.e-5)
    hessian = np.array([(fn(p+h)[1]-fn(p-h)[1])/(2*step) for h in steps])
    scaled_check('Hessian symmetry', hessian, hessian.T, 1.e-4)
    np.linalg.cholesky(hessian)
    return np.linalg.inv(.5*(hessian+hessian.T))


def hermite(data, p, order):
    """Independent normal-weight product quadrature on one copy of all 60 strata."""
    wt, age, sex, mg, dv = data
    center, scale = proposal(data, p)
    mu = location(p, age, sex)
    x, w = roots_hermitenorm(order)
    z = np.array(np.meshgrid(*([x]*4))).reshape(4, -1).T
    correction = np.array(np.meshgrid(*([np.log(w)]*4))).reshape(4, -1).sum(0)+.5*(z*z).sum(1)
    points = center[:, None, :] + z @ scale.transpose(0, 2, 1)
    f = profile(data, points)*np.exp(-p[2])
    sd = np.hypot(f*np.exp(p[7]), np.exp(p[8]))
    log_lik = (-.5*((dv[:, None, :]-f)/sd)**2 - np.log(sd*np.sqrt(2*np.pi))).sum(2)
    log_prior = -.5*(((points-mu[:, None, :])**2*np.exp(-p[9:])).sum(2)
                     + p[9:].sum()+4*np.log(2*np.pi))
    return logsumexp(log_prior+log_lik+correction, axis=1) + np.linalg.slogdet(scale)[1]


def read_fit(path):
    params = read(path)
    values = {r['parameter']: float(r['estimate']) for r in params}
    if set(values) != set(NAMES) or len(params) != len(NAMES):
        raise ValueError('Expected 9 THETAs and 4 diagonal variances')
    p = internal([values[k] for k in NAMES])
    if not (np.isfinite(p).all() and abs(p[5]) < 1 and abs(p[6]) < .5):
        raise ValueError('Invalid C109 parameters')
    return p


def scores(data, p, r_fit, covariance, alternate):
    """Independent scrambles. Compare estimators on identical integration draws."""
    rows = []
    se = np.sqrt(covariance.diagonal())
    loglik = []
    for seed in range(1101, 1105):
        fn = objective(data, grid(data, p, 10, seed))
        nll, score = fn(p)
        r_nll, _ = fn(r_fit)
        alternate_nll, _ = fn(alternate)
        ll, weights, delta = fn(p, details=True)
        loglik.append(ll[:60])
        mean_eta = np.einsum('nk,nkd->nd', weights, delta)
        shift = np.max(abs(covariance @ score)/se)
        ess = 1/(weights**2).sum(1)
        rows.append(dict(seed=seed, nll=nll, r_nll=r_nll, r_delta=r_nll-nll,
                         alternate_delta=alternate_nll-nll,
                         max_shift_se=shift, min_ess=ess.min(), median_ess=np.median(ess)))
        if not (shift < .25 and ess.min() > 15 and -.25 < r_nll-nll < 5
                and -.25 < alternate_nll-nll < 5):
            raise ArithmeticError(f'C109 independent score check: {rows[-1]}')
    subset = tuple(v[:60] for v in data)
    coarse, fine = (hermite(subset, p, k) for k in (7, 9))
    err = abs(np.mean(loglik, axis=0)-fine)
    print(f'C109 60 strata max log-likelihood change: GH 7 to 9 {max(abs(fine-coarse)):.5g}, '
          f'GH 9 vs importance {max(err):.5g}')
    if not (np.max(abs(fine-coarse)) < .1 and np.max(err) < .1):
        raise ArithmeticError('C109 normal quadrature consistency')
    return rows, mean_eta


def predictive_check(data, p):
    """Marginal probability integral transforms, without fitting any individual ETAs."""
    _, age, sex, dose, dv = data
    z = ndtri(qmc.Sobol(4, scramble=True, seed=901).random_base2(12))
    u = location(p, age, sex)
    cdf = np.empty_like(dv)
    for start in range(0, len(dv), 20):
        group = slice(start, start+20)
        nodes = u[group, None, :]+z*np.exp(p[9:]/2)
        f = profile(tuple(v[group] for v in data), nodes)*np.exp(-p[2])
        sd = np.hypot(f*np.exp(p[7]), np.exp(p[8]))
        cdf[group] = ndtr((dv[group, None, :]-f)/sd).mean(1)
    result = []
    for mg in (5, 50):
        for t, values in zip(TIMES, cdf[dose == mg].T, strict=True):
            errors = ndtri(values)
            result.append(dict(mg=mg, hour=t, mean_z=errors.mean(), sd_z=errors.std(ddof=1),
                               inside90=np.mean((values >= .05) & (values <= .95))))
    z = ndtri(cdf)
    coverage = np.mean((cdf >= .05) & (cdf <= .95))
    print(f'C109 prediction z: mean {z.mean():.5g}, SD {z.std(ddof=1):.5g}, inside 90% {coverage:.2%}')
    if not (abs(z.mean()) < .15 and .8 < z.std() < 1.2 and .83 < coverage < .97):
        raise ArithmeticError('C109 predictive check')
    return result


def eta_summary(eta, mean_eta):
    # Known effects used only after estimation. The chi-square bounds answer a
    # different question: what if the true individual effects could be observed?
    df = len(eta)-1
    multipliers = df/chi2.ppf([.975, .025], df)
    rows = []
    for j, (a, b) in enumerate(zip(eta.T, mean_eta.T, strict=True), 9):
        variance = a.var(ddof=1)
        low, high = variance*multipliers
        rows.append(dict(effect=NAMES[j], correlation=np.corrcoef(a, b)[0, 1],
                         rmse=np.sqrt(np.mean((a-b)**2)), simulated_variance=variance,
                         oracle_low=low, oracle_high=high))
    return rows


def check_archive(tables):
    """Check the numerical evidence. Ignore solver-specific iteration counts."""
    for name in ('fit', 'eta', 'integration', 'predictive', 'trace'):
        for saved, current in zip(read(OUTPUT/f'c109_{name}.csv'), tables[name], strict=True):
            if saved.keys() != current.keys():
                raise ValueError(f'C109 unexpected {name} columns')
            for field, value in current.items():
                if field in ('iterations', 'max_scaled_score'):
                    continue
                if field in ('parameter', 'effect', 'points', 'seed', 'mg', 'hour'):
                    if saved[field] != str(value):
                        raise ValueError(f'C109 unexpected {name} {field}')
                elif not np.isclose(float(saved[field]), value, rtol=5e-4, atol=2e-4):
                    raise ValueError(f'C109 {name} {field} changed: {saved[field]} vs {value}')
    extra = read(OUTPUT/'c109_replicates.csv')
    if [int(row['data_seed']) for row in extra] != list(range(110, 115)):
        raise ValueError('C109 expected five distinct validation cohorts')
    for row in extra:
        seed = int(row['data_seed'])
        if not (int(row['points']) == 512 and int(row['seed']) == seed*100+9
                and float(row['min_ess']) > 10 and float(row['change']) < .05
                and np.isfinite(internal([row[key] for key in NAMES])).all()):
            raise ValueError(f'C109 invalid validation cohort {seed}')
    print('C109 archived estimates, integration, predictions and replicate metadata checked')


def run(args):
    records = read(OUTPUT/'c109_data.csv')
    data = observations(records)
    p, trace = fit_population(data)
    print(f'C109 estimates: {natural(p)}', flush=True)
    # Only the validation steps below access simulation truth or external estimates.
    truth, eta = check_simulation(records, args.rx_pred)
    r_fit = read_fit(args.r_fit)
    alternate = read_fit(OUTPUT/'R_C109_alternate.csv')
    covariance = information(data, p)
    se = np.sqrt(covariance.diagonal())
    z = (p-internal(truth))/se
    delta = (r_fit-p)/se
    print(f'C109 max absolute errors on fit scale: {max(abs(z)):.4g} SE vs truth, '
          f'{max(abs(delta)):.4g} SE vs R')
    if not (np.max(abs(z)) < 4 and np.max(abs(delta)) < 2
            and np.max(abs((alternate-r_fit)/se)) < .5):
        raise ArithmeticError('C109 population recovery')
    estimates = [dict(parameter=name, estimate=natural(p)[j], truth=truth[j], initial=START[j],
                      se_internal=se[j], lower95=natural(p-1.96*se)[j], upper95=natural(p+1.96*se)[j],
                      z_truth=z[j], r_estimate=natural(r_fit)[j], r_difference_se=delta[j])
                 for j, name in enumerate(NAMES)]
    comparisons, mean_eta = scores(data, p, r_fit, covariance, alternate)
    eta_checks = eta_summary(eta, mean_eta)
    print(f"C109 alternate minus Python mean NLL: {np.mean([r['alternate_delta'] for r in comparisons]):.6g}")
    print(f"C109 R minus Python mean NLL: {np.mean([r['r_delta'] for r in comparisons]):.6g}")
    tables = dict(fit=estimates, integration=comparisons, trace=trace, eta=eta_checks,
                  predictive=predictive_check(data, p))
    if not args.export and args.r_fit == OUTPUT/'R_C109_fit.csv':
        check_archive(tables)
    if args.replicates:
        tables['replicates'] = replicates(args.replicates)
    if args.export:
        args.export.mkdir(parents=True, exist_ok=True)
        for name, table in tables.items():
            write(args.export/f'c109_{name}.csv', table)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--r-fit', type=Path, default=OUTPUT/'R_C109_fit.csv')
    parser.add_argument('--rx-pred', type=Path, help='optional rxode2 ID,TIME,IPRED table')
    parser.add_argument('--export', type=Path, help='directory for diagnostic CSVs')
    parser.add_argument('--replicates', type=int, default=0, help='additional independent datasets')
    run(parser.parse_args())
