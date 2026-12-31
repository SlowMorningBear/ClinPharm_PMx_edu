"""C58 only. Separate repeated fits of one cohort from simulated new cohorts."""
import argparse
import csv
from pathlib import Path

import numpy as np

from .benchmark import NAMES, coordinates, natural, in_bounds
from .population import observations, _objective
from .saem import fit_saem

ROOT = Path(__file__).resolve().parents[2]
OLD = ROOT / 'tests/fixtures/nonmem/c58/fits'
TRUTH = np.array([3.2, .13, .30, .05, .09, .25, .36])


def read(path):
    with path.open(encoding='utf8') as f:
        return list(csv.DictReader(f))


def write(path, rows):
    with path.open('w', encoding='utf8', newline='') as f:
        out = csv.DictWriter(f, fieldnames=rows[0], lineterminator='\n')
        out.writeheader()
        out.writerows(rows)


def design():
    rows = [{k: float(v) for k, v in r.items()} for r in read(ROOT / 'public/nonmem/C58_synthetic.csv')]
    return observations(rows, .5)


def reference_grid(data):
    archived = read(OLD / 'methods_C58.csv')
    baseline, = [r for r in archived if r['method']=='quadrature']
    reference = coordinates([baseline[k] for k in NAMES])
    criterion = _objective(*data, reference, 39)
    minimum = criterion(reference)[0]
    if abs(minimum-float(baseline['marginal_nll'])) > 1e-6:
        raise ValueError('Reference data or grid changed')
    return archived, criterion, minimum


def check_live(data, out):
    """Score the three live CI fits on the same scale as the archived estimates."""
    _, criterion, minimum = reference_grid(data)
    for prefix, expected in [('ci-foce', [('foce', 42), ('focei', 42)]),
                             ('ci-smooth', [('saem_smooth', 58)])]:
        rows = read(out / ('nlmixr2_' + prefix + '.csv'))
        if [(r['method'], int(r['seed'])) for r in rows] != expected:
            raise ValueError(f'Missing or unexpected R fits in {prefix}')
        for row in rows:
            p = coordinates([row[k] for k in NAMES])
            gap = criterion(p)[0] - minimum
            # A regression tolerance for this exact synthetic data set and configuration.
            if not in_bounds(p) or not -1e-4 <= gap <= 1.:
                raise ArithmeticError(f'{prefix}: check parameters or marginal NLL gap {gap}')
            print(row['method'], 'marginal NLL gap', f'{gap:.5f}')


def score(data, out):
    """Evaluate every original and additional seed on exactly the old reference grid."""
    archived, criterion, minimum = reference_grid(data)
    anchors = {int(r['seed']): float(r['excess_nll']) for r in archived
               if r['method']=='saem_smooth'}
    results = []
    for folder, prefix, seeds in ((OLD, 'nlmixr2_smooth', range(58, 61)),
                                  (out, 'saem_extended', range(61, 67))):
        rows = read(folder / (prefix+'.csv'))
        trace = read(folder / (prefix+'_trace.csv'))
        if [int(r['seed']) for r in rows] != list(seeds):
            raise ValueError(f'Unexpected or missing {prefix} seeds')
        expected = [(int(r['seed']), i) for r in rows if r.get('status','ok')=='ok'
                    for i in range(50, 501, 50)]
        if ([(int(r['seed']), int(r['iter'])) for r in trace] != expected
                or any(r['method']!='saem_smooth' for r in rows+trace)):
            raise ValueError(f'Unexpected method or incomplete {prefix} trace')
        for r in rows:
            seed = int(r['seed'])
            row = dict(seed=seed, cohort='original' if seed<=60 else 'additional',
                       status=r.get('status','ok'), **{k:r[k] for k in NAMES},
                       marginal_nll='', excess_nll='', in_bounds='',
                       abs_delta_FDM_450_500='', abs_delta_ESYMP_450_500='')
            results.append(row)
            if row['status']!='ok':
                continue
            snapshots = np.array([[float(t[k]) for k in
                                   ('lb','lslope','fdm','esymp','V(eta.b)','V(eta.s)','add.sd')]
                                  for t in trace if int(t['seed'])==seed])
            if not np.isfinite(snapshots).all() or np.any(snapshots[:,4:]<=0):
                raise ValueError(f'Invalid variance or trace for seed {seed}')
            final = snapshots[-1].copy()
            final[:2] = np.exp(final[:2])
            final[-1] **= 2
            p = coordinates([r[k] for k in NAMES])
            np.testing.assert_allclose(natural(p), final, atol=1e-11, rtol=1e-9)
            nll = criterion(p)[0]
            gap = nll-minimum
            if not np.isfinite(gap) or gap < -1e-4:
                raise ArithmeticError(f'Check the numerical reference for seed {seed}')
            if seed<=60 and abs(gap-anchors[seed])>1e-6:
                raise ValueError(f'Archived score changed for seed {seed}')
            change = abs(snapshots[-1]-snapshots[-2])
            row.update(marginal_nll=nll, excess_nll=gap, in_bounds=in_bounds(p),
                       abs_delta_FDM_450_500=change[2], abs_delta_ESYMP_450_500=change[3])
    return results


def simulate(data, seed):
    """Condition on the original covariates and visits, discarding all original DVs."""
    t, _, w, h = data
    rng = np.random.default_rng(seed)
    b, s, f, z, vb, vs, ve = TRUTH
    base = b*np.exp(rng.normal(0, np.sqrt(vb), (len(t), 1)))
    slope = s*np.exp(rng.normal(0, np.sqrt(vs), (len(t), 1)))
    y = base + slope*(t-f*w) - z*h + rng.normal(0, np.sqrt(ve), t.shape)
    return t, y, w, h


def standard_errors(data, p, order):
    # Observed marginal information at the SAEM endpoint with a fixed grid.
    nll = _objective(*data, p, order)
    h = np.array([(nll(p+x)[1]-nll(p-x)[1])/2e-5 for x in 1e-5*np.eye(len(p))])
    h = (h+h.T)/2
    if not np.isfinite(h).all():
        raise ArithmeticError('Nonfinite marginal information')
    np.linalg.cholesky(h)
    return np.sqrt(np.diag(np.linalg.inv(h)))


def repeated(data, out):
    # The interval uses log coordinates for means and variances and the
    # original scale for FDM and ESYMP. Wald intervals are never clipped.
    rows = []
    for i in range(100):
        ds, chain = 580100+i, 581100+i
        row = dict(data_seed=ds, chain_seed=chain, status='ok', acceptance='', drift='',
                   max_rel_se_change='')
        for name in NAMES:
            row.update({name: '', name+'_lo': '', name+'_hi': ''})
        try:
            sample = simulate(data, ds)
            p, row['acceptance'], row['drift'] = fit_saem(
                sample, chain, burn=200, iterations=300, chains=1)
            row.update(zip(NAMES, natural(p), strict=True))
            if not in_bounds(p):
                raise ArithmeticError('Outside control bounds')
            se = standard_errors(sample, p, 11)
            if i < 10:
                fine = standard_errors(sample, p, 21)
                row['max_rel_se_change'] = np.max(abs(se/fine-1))
            for suffix, sign in (('_lo', -1), ('_hi', 1)):
                limits = natural(p+sign*1.959963984540054*se)
                row.update({key+suffix: value for key, value in zip(NAMES, limits, strict=True)})
        except (ArithmeticError, np.linalg.LinAlgError, ValueError) as e:
            row['status'] = str(e)
        rows.append(row)
        if (i+1) % 10 == 0:
            print('completed', i+1, 'failed', sum(r['status'] != 'ok' for r in rows), flush=True)
            write(out / 'saem_replicates.csv', rows)

    write(out / 'saem_coverage.csv', coverage(rows))


def coverage(rows):
    if [(int(r['data_seed']), int(r['chain_seed'])) for r in rows] != [
            (580100+i, 581100+i) for i in range(100)]:
        raise ValueError('Missing or duplicated simulation seed pair')
    summary = []
    valid = [r for r in rows if r['status']=='ok']
    if not valid:
        raise ArithmeticError('No usable intervals. See saem_replicates.csv.')
    for name, target in zip(NAMES, TRUTH, strict=True):
        low, values, high = np.array([[float(r[name+s]) for s in ('_lo','','_hi')]
                                      for r in valid]).T
        if not (np.isfinite([low,values,high]).all() and np.all((low<values) & (values<high))):
            raise ValueError(f'Invalid interval for {name}')
        errors = values-target
        hits = int(np.count_nonzero((low<=target) & (target<=high)))
        rate = hits/len(valid)
        summary.append(dict(parameter=name, truth=target, attempted=len(rows), valid=len(valid),
                            bias=errors.mean(), rmse=np.sqrt(np.mean(errors**2)),
                            covered=hits, coverage=rate,
                            mcse=np.sqrt(rate*(1-rate)/len(valid))))
    return summary


def check(path, rows):
    # Recompute archived summaries without updating the evidence files.
    for stored, computed in zip(read(path), rows, strict=True):
        if stored.keys()!=computed.keys():
            raise ValueError(f'Unexpected columns in {path}')
        for key, value in computed.items():
            if stored[key] == str(value):
                continue
            if isinstance(value, (str, bool)) or not np.isclose(
                    float(stored[key]), value, rtol=1e-10, atol=1e-10):
                raise ValueError(f'Inconsistent {key} in {path}')
    print('verified', path)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['score', 'repeat', 'check', 'live'])
    parser.add_argument('--out', type=Path, default=Path.cwd())
    args = parser.parse_args()
    if args.action in ('score', 'repeat'):
        args.out.mkdir(parents=True, exist_ok=True)
    if args.action == 'live':
        check_live(design(), args.out)
    elif args.action == 'repeat':
        repeated(design(), args.out)
    elif args.action == 'score':
        write(args.out / 'saem_scores.csv', score(design(), args.out))
    else:
        check(args.out / 'saem_scores.csv', score(design(), args.out))
        check(args.out / 'saem_coverage.csv', coverage(read(args.out / 'saem_replicates.csv')))
