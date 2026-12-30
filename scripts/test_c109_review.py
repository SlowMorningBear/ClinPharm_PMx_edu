"""Cross-check the C109 cohort experiment, reference calculations and R archives."""
import json
import unittest
from tempfile import TemporaryDirectory
from pathlib import Path

import numpy as np

from nonmem.c109_check import read
from nonmem.c109_compare import read_saem
from nonmem.c109_data import ROOT, generate, write
from nonmem.c109_fit import NAMES, START, internal, location
from nonmem.c109_profiles import restricted
from nonmem.c109_review import analytic, check_sampling, check_table, first_cohorts
from nonmem.c109_sampling import HERE, PAIRS, design, latents, measure, oracle, sample


class CohortTests(unittest.TestCase):
    def test_original_generator_and_exchange(self):
        # The independent generator evaluates the course and matrix exponentials.
        _, _, ref = generate(110)
        np.testing.assert_allclose(sample(110, 110)[-1], ref[:, :, 2], rtol=1e-9, atol=1e-9)
        noise = (sample(110, 109)[-1]-ref[:, :, 0])/ref[:, :, 1]
        np.testing.assert_allclose(noise, latents(109)[1], atol=1e-9)

    def test_known_individual_clearances(self):
        t, (w, age, sex, _) = design()
        # Compare the two R encodings at every covariate combination, then fit
        # the oracle regression with age and body weight included explicitly.
        mu = location(internal(t), age, sex)
        expected = np.log(t[0]/t[2])+t[5]*age+np.log1p(t[6])*sex
        np.testing.assert_allclose(mu[:, 0], expected, atol=1e-12)
        x = np.column_stack([np.ones(len(w)), age, np.log(w), sex])
        for r in first_cohorts():
            eta, _ = latents(r['seed'])
            y = expected+np.log(t[2])+.75*np.log(w)+eta[:, 0]
            slope = np.linalg.lstsq(x, y, rcond=None)[0][-1]
            self.assertAlmostEqual(np.expm1(slope), oracle(r['seed'])['oracle_sex'])
        se = np.sqrt(t[9]*np.linalg.inv(x.T@x)[-1, -1])
        self.assertAlmostEqual(se, analytic()['se_log_ratio'])

    def test_course_allometry_and_criteria(self):
        file, = (ROOT/'library/cases').glob('C109-*.json')
        lesson = json.loads(file.read_text(encoding='utf8'))
        spec = lesson['programDossier']['lifecycleIssues'][2]['quantitativeDesignSpecZh']
        for exponent in (.75, .61):
            for weight in (50, 105):
                self.assertIn(f'{(weight/70)**(-exponent):.3f}', spec)
        t, _ = design()
        text = lesson['act3Quantitative']['formulas']
        self.assertIn(f'{(1/(1+t[6])-1):.2%}', text[0]['interpretationZh'])
        self.assertIn('后向保留', text[1]['variablesZh'][2])
        self.assertIn('backward retention', lesson['act5Playbook']['workplaceTemplate']['contentEn'])
        issues = lesson['programDossier']['lifecycleIssues']
        for key in ('titleZh', 'triggerContextZh'):
            self.assertIn('中央室 V2', issues[0][key])
            self.assertIn('52%', issues[0][key])
        renal = issues[1]
        self.assertIn('OFV(删项) − OFV(全模型) = 11.5', renal['miniDecision']['promptZh'])
        self.assertIn(f'{1/(1-.04):.3f}', renal['quantitativeDesignSpecZh'])
        self.assertIn('固定比值', issues[3]['quantitativeDesignSpecZh'])

    def test_constrained_optimizer_refits_the_other_parameters(self):
        center = internal(START)
        precision = np.eye(len(center))*1000
        precision[6, 10] = precision[10, 6] = -500

        def objective(x):
            d = x-center
            return .5*d@precision@d, precision@d

        # Use an intentionally imperfect warm start.
        fixed, nll = restricted(objective, center, np.eye(len(center)), 6, .1)
        self.assertAlmostEqual(fixed[6], .1)
        self.assertAlmostEqual(fixed[10], center[10]+.05, places=5)
        self.assertAlmostEqual(nll, 3.75, places=6)
        with self.assertRaises(ValueError):
            restricted(objective, center, np.eye(len(center)), 6, -.6)

    def test_sampling_replay_and_metadata(self):
        rows = read(HERE/'sampling.csv')
        check_table(rows[1:2], [measure(PAIRS[1])], rtol=.001, atol=2e-4)
        for invalid in (rows[1:], [rows[1]]+rows[1:], [dict(rows[0], status='failed')]+rows[1:],
                        [dict(rows[0], log_cl_imbalance='0')]+rows[1:],
                        [dict(rows[0], fine_variance='')]+rows[1:]):
            with self.assertRaises(ValueError):
                check_sampling(invalid)

    def test_saem_trace_is_not_interchangeable_with_endpoint(self):
        rows = read(HERE/'saem.csv')[:1]
        self.assertEqual(list(rows[0])[2:], list(NAMES))
        with TemporaryDirectory() as dest:
            dst = Path(dest)
            write(dst/'saem.csv', rows)
            write(dst/'saem_diag.csv', read(HERE/'saem_diag.csv')[:1])
            trace = read(HERE/'saem_trace.csv')[:8]
            for bad in [trace[:-1], trace[:-1]+[dict(trace[-1], SEX=.49)]]:
                write(dst/'saem_trace.csv', bad)
                with self.assertRaises((ValueError, AssertionError)):
                    read_saem(dst, live=True)


if __name__ == '__main__':
    unittest.main()
