"""Reproduce the downloadable synthetic NONMEM inputs from the course models.

Except for the C58 population, keep the scenario ETAs and latent class, use
the published starting THETAs and set EPS to zero. Event outcomes are design
inputs. A likelihood contribution is never a measurement.
"""
import csv
import math
import re
from dataclasses import replace
from pathlib import Path

from .design import Trial
from .diagnostics import progression_population
from .equations import read_model
from .replay import predict

DIRECTORY = Path(__file__).resolve().parents[2] / 'public/nonmem'


def _subjects(case, model, group):
    if case == 'C49':
        # Sample the rising and falling limbs around the 1 ng/mL assay limit.
        for times in ((.3, .4, .5, 1, 4, 12, 24, 36, 40, 48, 72),
                      (.25, .5, 2, 8, 24, 38, 40, 48, 72, 96)):
            yield Trial(case, 'oral', model.theta, dict(BLQ=0), times, ((0, .5, 0),))
        return
    for trial, _ in group:
        cov = trial.cov.copy()
        if case == 'C66':
            # Baseline postnatal age (days), gestational age (weeks), SCr (mg/dL).
            pna, ga, scr = {24.: (0, 24, .8), 40.: (7, 39, .55), 47.7: (56, 39.7, .3)}[cov['PMA']]
            cov.update(PNA=pna, GA=ga, SCR=scr)
        yield replace(trial, theta=model.theta, eps=(), cov=cov)


def _records(model, trial, subject):
    case = trial.case
    base = dict(ID=subject, AMT=0, RATE=0, DV=0, EVID=0, MDV=0, DVID=0)
    base.update(trial.cov)
    records = [dict(base, TIME=t, AMT=amt, RATE=rate, EVID=1, MDV=1, CMT=1)
               for t, amt, rate in trial.doses]
    if case == 'C59' and not trial.doses:
        records.append(dict(base, TIME=0, EVID=2, MDV=1, CMT=2))
    for (_, obs), result in zip(trial.records(), predict(model, trial), strict=True):
        row = {**base, **obs}
        if case in ('C03', 'C43'):
            row['CMT'] = {1: 1, 2: model.size}[row['DVID']]  # ADC/payload or CSF/NfL
        elif case == 'C56':
            row['CMT'] = 6  # circulating ANC
        elif case == 'C59':
            row['CMT'] = 2
        if case == 'C49':
            row['BLQ'] = int(result['IPRED'] < result['LLOQ'])
            row['DV'] = 0 if row['BLQ'] else result['IPRED']
        elif result.get('F_FLAG') == 1:
            row['DV'] = obs['FLAG'] if case == 'C25' else obs['DV']
        else:
            row['DV'] = result['Y']  # C09 records log copies, not IPRED.
        records.append(row)
    # Stable sort: doses precede same-time samples, and a final bleed precedes censoring.
    records.sort(key=lambda row: row['TIME'])
    if records[0]['TIME'] != 0:
        raise ValueError(f'{case}: missing time origin')
    if case in ('C25', 'C63'):
        if [r['DVID'] for r in records] != [1]*(len(records)-1) + [2] or records[-1]['TIME'] <= 0:
            raise ValueError(f'{case}: expected one terminal survival record')
    if case == 'C59':
        outcomes = [r['DV'] for r in records if not r['MDV']]
        if outcomes != [1]*(len(outcomes)-1) + [0] or records[-1]['MDV']:
            raise ValueError('C59: expected bleeds followed by one end of follow-up')
    for record in records:
        yield {key: format(record[key], '.11g') for key in model.inputs}


def _verify(path, columns, rows):
    data = path.read_bytes()
    if b'\r' in data or not data.endswith(b'\n'):
        raise ValueError(f'{path.name}: expected LF line endings')
    header, *lines = data.decode('ascii').split('\n')[:-1]
    if header != ','.join(columns) or len(lines) != len(rows):
        raise ValueError(f'{path.name}: unexpected $INPUT columns or record count')
    for i, (line, expected) in enumerate(zip(lines, rows, strict=True), 2):
        for key, cell in zip(columns, line.split(','), strict=True):
            if not cell or cell.strip() != cell or '_' in cell:
                raise ValueError(f'{path.name}:{i} {key}: malformed number')
            value = float(cell)
            target = float(expected[key])
            # Only continuous measurements can vary with the ODE solver or libm.
            matches = value == target
            if key == 'DV' and target not in (0, 1):
                matches = math.isclose(value, target, rel_tol=1e-9, abs_tol=1e-11)
            if not (math.isfinite(value) and matches):
                raise ValueError(f'{path.name}:{i} {key}: expected {target}, found {cell}')


def validate_control(case, code, model):
    """Fail closed on incomplete teaching files. Not a full NM-TRAN grammar."""
    lines = [text.partition(';')[0].strip() for text in code.splitlines()]
    tags = [text.split()[0][1:] for text in lines if text.startswith('$')]
    if len(tags) != len(set(tags)) or tags[:3] != ['PROBLEM', 'INPUT', 'DATA']:
        raise ValueError(f'{case}: missing, duplicated or misplaced control record')
    if f'$DATA {case}_synthetic.csv IGNORE=@' not in lines:
        raise ValueError(f'{case}: data filename or header rule changed')
    required = {'ID', 'TIME', 'DV'}
    if model.size:
        required.update(('AMT', 'MDV', 'EVID'))
    if not required.issubset(model.inputs) or len(set(model.inputs)) != len(model.inputs):
        raise ValueError(f'{case}: incomplete or duplicate input fields')
    if (not model.theta or not all(map(math.isfinite, model.theta)) or
            any(model.counts[k] != len(model.variances.get(v, ()))
                for k, v in [('ETA', 'OMEGA'), ('EPS', 'SIGMA')])):
        raise ValueError(f'{case}: incomplete parameter or variance records')
    # C59 supplies the entire event likelihood and has no residual EPS term.
    if (case == 'C59') != ('SIGMA' not in tags):
        raise ValueError(f'{case}: unexpected residual model')
    if 'ESTIMATION' not in tags or tags[-1] != 'TABLE':
        raise ValueError(f'{case}: missing estimation or table directive')
    estimation = next(s.split() for s in lines if s.split()[:1] == ['$ESTIMATION'])
    expected = ({'METHOD=1', 'INTERACTION', 'MAXEVAL=9999'} if case == 'C58'
                else {'METHOD=COND', 'MAXEVAL=0'})
    if not expected.issubset(estimation):
        raise ValueError(f'{case}: unexpected evaluation mode')
    if any('F_FLAG' in text for text in lines) and 'LAPLACIAN' not in estimation:
        raise ValueError(f'{case}: likelihood records require Laplace here')
    output = next(s.split() for s in lines if s.split()[:1] == ['$TABLE'])
    names = set(model.inputs) | {'CWRES', 'NOPRINT', 'NOAPPEND', 'ONEHEADER'}
    names.update(m[1] for line in lines if (m := re.match(r'^(\w+)\s*=', line)))
    if (output[-1] != f'FILE={case}_results.tab' or set(output[1:-1])-names
            or not {'ID', 'TIME', 'DV'}.issubset(output)):
        raise ValueError(f'{case}: check table columns and filename')


def c58_variants(code):
    """Alternate native control streams using the same inputs and starts."""
    foce = code.replace('METHOD=1 INTERACTION', 'METHOD=1').replace(
        'FILE=C58_results.tab', 'FILE=C58_foce.tab')
    saem = code.split('$ESTIMATION')[0].replace(
        '  S0 = THETA(1) * EXP(ETA(1))\n  ALPHA = THETA(2) * EXP(ETA(2))',
        '  MU_1 = LOG(THETA(1))\n  MU_2 = LOG(THETA(2))\n'
        '  S0 = EXP(MU_1 + ETA(1))\n  ALPHA = EXP(MU_2 + ETA(2))')
    saem += (
        '; Evaluate the objective separately by importance sampling after SAEM.\n'
        '$ESTIMATION METHOD=SAEM INTERACTION NBURN=400 NITER=100 ISAMPLE=3 SEED=5801\n'
        '$ESTIMATION METHOD=IMP INTERACTION EONLY=1 NITER=5 ISAMPLE=1000 MAPITER=0\n'
        '$TABLE ID TIME DV TRT IPRED NOAPPEND NOPRINT ONEHEADER FILE=C58_saem.tab')
    if foce == code or 'MU_2' not in saem:
        raise ValueError('C58 baseline changed: check alternate control streams')
    return {'C58_foce.ctl': foce, 'C58_saem.ctl': saem}


def check_examples(codes, groups, write=False):
    """Check each file against a fresh replay, optionally regenerating it first."""
    if write:
        DIRECTORY.mkdir(parents=True, exist_ok=True)
    counts = {}
    for case, code in codes.items():
        model = read_model(code)
        validate_control(case, code, model)
        path = DIRECTORY / f'{case}_synthetic.csv'
        if case == 'C58':
            rows = list(progression_population(model))
            for filename, variant in c58_variants(code).items():
                alternate = DIRECTORY / filename
                if write:
                    alternate.write_text(variant+'\n', encoding='ascii')
                if alternate.read_text(encoding='ascii') != variant+'\n':
                    raise ValueError(f'{filename} drifted from C58')
        else:
            subjects = _subjects(case, model, groups[case])
            rows = [row for i, trial in enumerate(subjects, 1) for row in _records(model, trial, i)]
        if not rows or not model.theta or not {'ID', 'TIME', 'DV'} <= set(model.inputs):
            raise ValueError(f'{case}: missing examples, initial values or input columns')
        if write:
            with path.open('w', encoding='ascii', newline='') as fp:
                writer = csv.DictWriter(fp, fieldnames=model.inputs, lineterminator='\n')
                writer.writeheader()
                writer.writerows(rows)
        _verify(path, model.inputs, rows)
        counts[case] = len(rows)
    return counts
