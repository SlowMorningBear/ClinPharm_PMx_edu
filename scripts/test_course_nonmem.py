"""Small negative and boundary tests in addition to the full numerical replay."""
import unittest

from check_course_nonmem import compare, lessons, scenarios
from nonmem.diagnostics import progression_population
from nonmem.equations import read_model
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
        self.assertEqual(sum(bool(m.inputs) for m in models.values()), 7)
        self.assertEqual(sum(bool(m.size) for m in models.values()), 18)
        self.assertEqual({key for key, m in models.items() if m.theta},
                         {'C19', 'C21', 'C39', 'C58', 'C59', 'C61', 'C63', 'C66', 'C109'})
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
