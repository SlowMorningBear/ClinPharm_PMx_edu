"""Generate the C109 four-ETA cohort from the course PK and ERROR blocks."""
import argparse
import csv
import json
from itertools import product
from pathlib import Path

import numpy as np
from scipy.linalg import expm

from .equations import read_model
from .replay import indexed


ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / 'tests/fixtures/nonmem/c109'
TIMES = (.125, .25, .5, 1, 2, 4, 8, 12, 24, 48, 72, 120, 168)
DESIGN = list(product((50, 70, 90), (20, 30, 45, 60, 75), (0, 1), (5, 50))) * 5
SEED = 109


def course():
    path, = (ROOT / 'library/cases').glob('C109-*.json')
    snippets = json.loads(path.read_text(encoding='utf8'))['act3Quantitative']['codeSnippets']
    code, = (s['code'] for s in snippets if s['language'] == 'NONMEM')
    model = read_model(code)
    if model.advan != 4 or model.variances['SIGMA'] != (1.,) or model.counts['ETA'] != 4:
        raise ValueError('Expected C109 ADVAN4, four ETAs and unit residual variance')
    return model


def generate(seed=SEED):
    model = course()
    rng = np.random.default_rng(seed)
    n = len(DESIGN)
    eta = rng.normal(size=(n, 4))*np.sqrt(model.variances['OMEGA'])
    eps = rng.normal(size=(n, len(TIMES)))
    rows, latent, reference = [], [], []
    for i, (wt, age, sex, mg) in enumerate(DESIGN):
        cov = dict(ID=i+1, WT=wt, AGE=age, SEX=sex)
        env = {**cov, **indexed('THETA', model.theta), **indexed('ETA', eta[i])}
        model.run('PK', env)
        ka = env['KA']
        ke, out, back = env['CL']/env['V2'], env['Q']/env['V2'], env['Q']/env['V3']
        matrix = np.array([[-ka, 0, 0], [ka, -ke-out, back], [0, out, -back]])
        central = mg * expm(np.array(TIMES)[:, None, None]*matrix)[:, 1, 0]
        records = [dict(cov, TIME=0, AMT=mg, DV=0, MDV=1, EVID=1)]
        for j, t in enumerate(TIMES):
            env.update({'TIME': t, 'F': central[j]/env['S2'], 'EPS(1)': eps[i, j], 'DV': 0, 'MDV': 0})
            model.run('ERROR', env)
            reference.append((env['IPRED'], env['W'], env['Y']))
            records.append(dict(cov, TIME=t, AMT=0, DV=env['Y'], MDV=0, EVID=0))
        rows.extend({key: format(record[key], '.12g') for key in model.inputs} for record in records)
        latent.append(dict(ID=i+1, **{f'ETA{k}': value for k, value in enumerate(eta[i], 1)}))
    return rows, latent, np.array(reference).reshape(n, len(TIMES), 3)


def write(path, rows):
    with path.open('w', newline='', encoding='ascii') as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--export', type=Path, default=OUTPUT)
    directory = parser.parse_args().export
    directory.mkdir(parents=True, exist_ok=True)
    records, effects, _ = generate()
    write(directory/'c109_data.csv', records)
    write(directory/'c109_truth.csv', effects)
    print(f'C109: {len(effects)} subjects, {len(records)} records, '
          f"{sum(float(r['DV']) < 0 for r in records)} negative measurements retained")
