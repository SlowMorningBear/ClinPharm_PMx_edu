"""Small negative and boundary tests in addition to the full numerical replay."""
import csv
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from check_course_nonmem import ROOT, compare, lessons, scenarios
from nonmem.benchmark import NAMES, coordinates, in_bounds
from nonmem.diagnostics import progression_population
from nonmem.equations import read_model
from nonmem.examples import DIRECTORY, check_examples, c58_variants, validate_control
from nonmem.population import observations, _objective
from nonmem.replay import predict


class EquationChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.codes, cls.groups = lessons(), scenarios()

    def test_unsupported_statements_are_rejected_even_in_unused_branches(self):
        for statement in ('Y = x[0]', 'Y = A(0)', 'Y = EXP.__call__(0)', 'Y = Z(1)', 'DO I=1,2'):
            with self.subTest(statement=statement), self.assertRaises(ValueError):
                read_model(f'$PRED\nIF (1.EQ.0) THEN\n{statement}\nENDIF')

    def test_invalid_structure(self):
        for bad in ('$PRED\nIF (1.EQ.1) THEN\nY = 1', '$PRED\nY = 1\n$ERROR\nY = 2',
                    '$PRED\nY = 1\n$AES\nZ = 0', '$PRED\nY = EPS(1)\n$SIGMA 1 1'):
            with self.assertRaises(ValueError):
                read_model(bad)

    def test_parameter_sources(self):
        models = {key: read_model(code) for key, code in self.codes.items()}
        self.assertEqual(len(models), 21)
        for m in models.values():
            self.assertTrue(m.inputs and m.theta and m.variances['OMEGA'])
            self.assertEqual(bool(m.counts['EPS']), 'SIGMA' in m.variances)
        self.assertEqual(sum(bool(m.size) for m in models.values()), 19)
        self.assertEqual(models['C58'].fixed['THETA'], (False,)*4+(True,))
        self.assertEqual(models['C59'].fixed['THETA'], (True,)*3+(False,)*3)
        self.assertEqual(models['C59'].fixed['OMEGA'], (True, True, False))
        self.assertEqual(models['C66'].fixed['THETA'], (False, False, True, True))
        for key in ('C49', 'C61', 'C109'):
            self.assertEqual(models[key].fixed['SIGMA'], (True,))

    def test_faults_in_published_equations_cannot_pass(self):
        for case, index, before, after in [
            ('C03', 0, '1000 * A(3)', 'A(3)'),       # payload concentration units
            ('C21', 0, 'V / 1000', 'V'),             # mg/L vs ng/mL
            ('C05', 1, 'IF (T.GT.0)', 'IF (T.GT.99)'),  # disable clearance decline
            ('C39', 0, 'ALB.LT.3.0', 'ALB.LE.3.0'), # severe-loss threshold
            ('C49', 0, 'F_FLAG = 1', 'F_FLAG = 0'),  # left-censored contribution
            ('C59', 2, 'Y = HAZ_E', 'Y = HAZ_E*SURV'),  # double-count cumulative hazard
            ('C109', 0, '(0, 8.5)', '(0, 9.5)'),     # starting value drift
        ]:
            with self.subTest(case=case):
                trial, ref = self.groups[case][index]
                self.assertIn(before, self.codes[case])
                wrong = read_model(self.codes[case].replace(before, after))
                with self.assertRaises((ValueError, ArithmeticError)):
                    compare(wrong, trial, ref)

    def test_control_contract(self):
        for before, after in [
            ('$DATA', ';$DATA'), ('C49_synthetic.csv', 'C58_synthetic.csv'),
            ('MDV EVID', 'MDV MDV'), ('$SIGMA', ';$SIGMA'),
            ('$ESTIMATION', ';$ESTIMATION'), ('LAPLACIAN', ''),
            ('MAXEVAL=0', 'MAXEVAL=9999'), ('CUMD NOAPPEND', 'UNKNOWN NOAPPEND'),
            ('FILE=C49_results.tab', 'FILE=C58_results.tab'),
        ]:
            with self.subTest(before=before):
                self.assertIn(before, self.codes['C49'])
                code = self.codes['C49'].replace(before, after)
                with self.assertRaises(ValueError):
                    validate_control('C49', code, read_model(code))

    def test_synthetic_data_fail_closed(self):
        with TemporaryDirectory() as directory, patch('nonmem.examples.DIRECTORY', Path(directory)):
            codes = {k: self.codes[k] for k in ('C49', 'C59')}
            counts = check_examples(codes, self.groups, write=True)
            self.assertEqual(counts, {'C49': 23, 'C59': 14})
            for k, before, after in [
                ('C49', 'TIME,AMT', 'AMT,TIME'), ('C49', '1,0,0.5,0,1,1', '1,0,0.5,0,0,0'),
                ('C49', '1,0.3,0,0,0,0,1', '1,0.3,0,0,0,0,0'),
                ('C59', '4,28,0,0,0,0,2', '4,28,1,0,0,0,2'),
            ]:
                with self.subTest(before=before):
                    path = Path(directory) / f'{k}_synthetic.csv'
                    original = path.read_text()
                    self.assertIn(before, original)
                    path.write_text(original.replace(before, after))
                    with self.assertRaises(ValueError):
                        check_examples(codes, self.groups)
                    path.write_text(original)

    def test_alternate_c58_streams_keep_predictions_and_starts(self):
        baseline = self.codes['C58']
        variants = c58_variants(baseline)
        self.assertNotIn('INTERACTION', variants['C58_foce.ctl'])
        self.assertIn('METHOD=SAEM', variants['C58_saem.ctl'])
        self.assertIn('METHOD=IMP INTERACTION EONLY=1', variants['C58_saem.ctl'])
        for code in (baseline, *variants.values()):
            model = read_model(code)
            self.assertEqual(model.theta, (3., .1, .15, .2, .5))
            self.assertEqual(model.variances, {'OMEGA': (.1, .2), 'SIGMA': (.4,)})
            self.assertEqual(model.fixed['THETA'], (False,)*4 + (True,))
            for trial, ref in self.groups['C58']:
                compare(model, trial, ref)

    def test_archived_c58_fits_rescore_from_the_public_observations(self):
        # Re-score the actual R runs without requiring R on the CI host.
        folder = ROOT / 'tests/fixtures/nonmem/c58/fits'

        def rows(path):
            with path.open(encoding='utf8') as f:
                return list(csv.DictReader(f))

        def params(row):
            return coordinates([row[k] for k in NAMES])

        records = [{k: float(v) for k, v in r.items()} for r in rows(DIRECTORY / 'C58_synthetic.csv')]
        fits = rows(folder / 'methods_C58.csv')
        reference = next(r for r in fits if r['method'] == 'quadrature')
        score = _objective(*observations(records, .5), params(reference), 39)
        baseline = score(params(reference))[0]
        self.assertAlmostEqual(baseline, float(reference['marginal_nll']), places=6)
        archive = {(r['method'], r['seed']): r for r in fits if r['engine'] == 'nlmixr2est'}
        seen = set()
        for suffix in ('', '_schedule', '_warm', '_400', '_smooth'):
            for r in rows(folder / f'nlmixr2{suffix}.csv'):
                key = r['method'], r['seed']
                self.assertNotIn(key, seen)
                seen.add(key)
                point = params(r)
                self.assertLess(max(abs(point-params(archive[key]))), 1e-10)
                self.assertEqual(str(in_bounds(point)), archive[key]['in_bounds'])
                delta = score(point)[0]-baseline
                self.assertAlmostEqual(delta, float(archive[key]['excess_nll']), places=6)
                if key[0] in ('foce', 'focei', 'saem_smooth'):
                    self.assertTrue(in_bounds(point))
                    self.assertLess(delta, 1.)
        self.assertEqual(len(seen), 17)
        self.assertEqual(seen, set(archive))
        self.assertEqual(archive['saem_400', '60']['in_bounds'], 'False')

    def test_lagged_dose_precedes_coincident_sample(self):
        trial, _ = self.groups['C61'][0]
        rows = {r['TIME']: r for r in predict(read_model(self.codes['C61']), trial)}
        self.assertEqual(rows[.79]['A(1)'], 0)
        self.assertEqual(rows[.8]['A(1)'], 200)
        self.assertEqual(rows[.8]['IPRED'], 0)
        self.assertGreater(rows[.81]['IPRED'], 0)

    def test_population_equation_with_noise(self):
        # Independent random stream consumption plus the piecewise analytic
        # formula. Detect shared residual draws or incorrect arm/visit coding.
        import numpy as np
        from math import exp, expm1

        model = read_model(self.codes['C58'])
        rng = np.random.default_rng(58)
        generated = iter(progression_population(model))
        for i in range(450):
            arm = i % 3
            pet = .6+.4*rng.random() if arm else 0.
            baseline = 3.2*exp(.3*rng.normal())
            slope = .13*exp(.5*rng.normal())
            for time in (0, 1, 3, 6, 9, 12, 13, 15, 18, 21, 24):
                row = next(generated)
                self.assertEqual((row['ID'], row['TIME'], row['TRT']), (i+1, time, arm))
                duration = (0, time, max(0, time-12))[arm]
                natural = baseline + slope*(time-duration)
                active = slope*(1-.3*pet)*duration + .05*expm1(-.5*duration)
                self.assertAlmostEqual(row['DV'], natural+active+.6*rng.normal(), places=11)
        self.assertIsNone(next(generated, None))

    def test_one_survival_factor_per_subject(self):
        model = read_model(self.codes['C59'])
        for trial, _ in self.groups['C59']:
            rows = list(predict(model, trial))
            self.assertEqual([r['DV'] for r in rows], [1]*(len(rows)-1)+[0])
            self.assertEqual(rows[-1]['Y'], rows[-1]['SURV'])
            for row in rows[:-1]:
                self.assertEqual(row['Y'], row['HAZ_E'])


if __name__ == '__main__':
    unittest.main()
