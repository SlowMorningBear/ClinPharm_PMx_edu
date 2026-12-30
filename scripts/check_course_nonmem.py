#!/usr/bin/env python3
"""Compare the published NONMEM teaching equations against open-source references."""
import argparse
import csv
import json
import math
import subprocess
import sys
from collections import defaultdict
from dataclasses import asdict
from pathlib import Path
from tempfile import TemporaryDirectory

sys.dont_write_bytecode = True

from nonmem import likelihood, linear, nonlinear
from nonmem.diagnostics import check_mixture, recover, progression_population
from nonmem.equations import read_model
from nonmem.population import fit_population
from nonmem.replay import predict

ROOT = Path(__file__).resolve().parents[1]
LIMIT = 1.e-8  # |replay-reference| / (1+|reference|)


def lessons():
    codes = {}
    for path in sorted((ROOT / 'library/cases').glob('*.json')):
        lesson = json.loads(path.read_text(encoding='utf8'))
        for snippet in lesson['act3Quantitative']['codeSnippets']:
            if snippet['language'] == 'NONMEM':
                case = lesson['id']
                if case in codes:
                    raise ValueError(f'Duplicate {case} lesson')
                codes[case] = snippet['code']
    return codes


def scenarios():
    groups = defaultdict(list)
    for module in (linear, nonlinear, likelihood):
        for trial in module.trials():
            if any(old.name == trial.name for old, _ in groups[trial.case]):
                raise ValueError(f'Duplicate {trial.name} in {trial.case}')
            groups[trial.case].append((trial, module.reference))
    return groups


def compare(model, trial, reference):
    if model.inputs:
        fields = set().union(trial.cov, *trial.rows)
        if fields.difference(model.inputs):
            raise ValueError(f'{trial.case}: scenario uses fields outside INPUT')
    if model.theta and trial.theta != model.theta:
        raise ValueError(f'{trial.case}: starting values differ from the control stream')
    actual = list(predict(model, trial))
    checks = []
    for i, (t, row, expected) in enumerate(zip(trial.times, actual, reference(trial), strict=True)):
        if 'Y' not in expected or not all(math.isfinite(value) for value in row.values()):
            raise ValueError(f'{trial.case} {trial.name} record {i}: missing target or nonfinite output')
        for field, ref in expected.items():
            value = row[field]
            diff = abs(value-ref)
            scaled = diff/(1+abs(ref))
            if not math.isfinite(scaled) or scaled > LIMIT:
                raise ArithmeticError(f'{trial.case} {trial.name} record {i} t={t} {field}: '
                                      f'{value} differs from {ref} (scaled {scaled:.4g})')
            checks.append(dict(case=trial.case, scenario=trial.name, record=i, time=t, field=field,
                               replay=value, reference=ref, absolute=diff, scaled=scaled))
    return actual, checks


def table(path, rows):
    with path.open('w', encoding='utf8', newline='') as fp:
        writer = csv.DictWriter(fp, fieldnames=list(rows[0]), lineterminator='\n',
                                delimiter='\t' if path.suffix == '.tsv' else ',')
        writer.writeheader()
        writer.writerows(rows)


def run_mrgsolve(series):
    # Share individual PK parameters but let mrgsolve handle its own events and ODEs.
    if not series:
        raise ValueError('No compartment model selected')
    parameters, doses, targets = [], [], []
    for i, (trial, size, actual) in enumerate(series, 1):
        for name, value in actual[0].items():
            if name.isidentifier():
                parameters.append(dict(id=i, name=name, value=value))
        for time, amount, rate in trial.doses:
            doses.append(dict(id=i, time=time, amt=amount, rate=rate))
        for t, row in zip(trial.times, actual, strict=True):
            targets.append(dict(id=i, case=trial.case, scenario=trial.name, time=t, size=size,
                                **{f'X{j}': row.get(f'A({j})', 0.) for j in range(1, 7)}))
    with TemporaryDirectory() as directory:
        folder = Path(directory)
        for name, rows in [('params', parameters), ('doses', doses), ('targets', targets)]:
            if rows:
                table(folder / (name + '.csv'), rows)
        subprocess.run(['Rscript', '--vanilla', str(ROOT / 'scripts/nonmem/check_mrgsolve.R')],
                       cwd=folder, check=True, timeout=180)


def run_population(model, out, nlme):
    rows = list(progression_population(model))
    theta = model.theta
    variances = (*model.variances['OMEGA'], *model.variances['SIGMA'])
    truth = (*theta[:4], *variances)
    names = ('S0', 'ALPHA', 'FDM', 'ESYMP', 'IIV_S0', 'IIV_ALPHA', 'RESIDUAL')
    results = [dict(parameter=k, simulated=v) for k, v in zip(names, truth, strict=True)]
    alternate = None
    if nlme:
        with TemporaryDirectory() as directory:
            folder = Path(directory)
            table(folder / 'synthetic_C58.csv', rows)
            subprocess.run(['Rscript', '--vanilla', str(ROOT / 'scripts/nonmem/check_nlme.R'),
                            *map(str, (*theta, *variances))], cwd=folder, check=True, timeout=180)
            with (folder / 'nlme.csv').open(encoding='utf8') as fp:
                for result, row in zip(results, csv.DictReader(fp), strict=True):
                    if row['parameter'] != result['parameter']:
                        raise ValueError('Unexpected nlme parameter')
                    result.update(nlme=float(row['nlme']), nlme_fixed_z=row['nlme_fixed_z'])
            alternate = [r['nlme'] for r in results]
    estimates, score = fit_population(rows, truth, theta[4], alternate)
    for r, estimate, z in zip(results, estimates, score, strict=True):
        r.update(quadrature=estimate, quadrature_z=z)
    if out:
        table(out / 'synthetic_C58.csv', rows)
        table(out / 'fit_C58.csv', results)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--case', help='one case, e.g. C59')
    parser.add_argument('--export', type=Path, help='write synthetic inputs and paired results')
    parser.add_argument('--mrgsolve', action='store_true', help='also compare compartment trajectories in R')
    parser.add_argument('--population', action='store_true', help='fit the synthetic C58 population')
    parser.add_argument('--nlme', action='store_true', help='also fit a synthetic C58 population in R')
    args = parser.parse_args()
    if (args.nlme or args.population) and args.case not in (None, 'C58'):
        parser.error('Population checks require C58')
    codes, groups = lessons(), scenarios()
    if len(codes) != 21 or groups.keys() != codes.keys():
        raise ValueError(f'{len(codes)} lessons. Coverage mismatch: {groups.keys() ^ codes.keys()}')
    if args.case and args.case not in codes:
        parser.error('unknown NONMEM case')
    summary, inputs, results, series = [], [], [], []
    for case in sorted(codes, key=lambda s: int(s[1:])):
        if args.case and args.case != case:
            continue
        model = read_model(codes[case])
        records, checks, runs = 0, [], []
        for trial, reference in groups[case]:
            actual, compared = compare(model, trial, reference)
            inputs.append(asdict(trial))
            checks.extend(compared)
            records += len(actual)
            runs.append((trial, actual))
            if model.size:
                series.append((trial, model.size, actual))
        results.extend(checks)
        maximum = max(c['scaled'] for c in checks)
        summary.append(dict(case=case, scenarios=len(runs), records=records, values=len(checks),
                            max_abs='%.4g' % max(c['absolute'] for c in checks),
                            max_scaled='%.4g' % maximum))
        print(f'{case}: {len(runs)} scenarios, {records} records, {len(checks)} checks, '
              f'max scaled error {maximum:.3g}')
        if case == 'C61':
            check_mixture(runs)
        if case in ('C58', 'C109'):
            recover(model, groups[case])
    if args.mrgsolve:
        run_mrgsolve(series)
    if args.export:
        args.export.mkdir(exist_ok=True, parents=True)
        table(args.export / 'summary.tsv', summary)
        table(args.export / 'comparisons.csv', results)
        (args.export / 'synthetic.json').write_text(json.dumps(inputs, indent=2, allow_nan=False)
                                                    + '\n', encoding='utf8')
    if args.population or args.nlme:
        run_population(read_model(codes['C58']), args.export, args.nlme)
    print(f"Passed {len(summary)} lessons, {len(inputs)} synthetic scenarios, "
          f"{sum(s['records'] for s in summary)} records, {len(results)} comparisons")


if __name__ == '__main__':
    main()
