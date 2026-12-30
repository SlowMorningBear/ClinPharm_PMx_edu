"""C58 numerical and evidence checks independent of the Monte Carlo report."""
import unittest

import numpy as np
from scipy.stats import chi2

from nonmem.benchmark import NAMES, coordinates, natural
from nonmem.c58_chains import ARCHIVE
from nonmem.c58_confirmation import SEEDS, confirm
from nonmem.c58_crossed import cross, warm_start
from nonmem.c58_inference import COURSE_ORDER, FOCUS, Marginal
from nonmem.c58_review import OUTPUT, check_fits, summary
from nonmem.c58_study import measure, parameters
from nonmem.population import _objective
from nonmem.saem_stability import design, read, simulate


class MarginalTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = design()
        cls.chains = read(ARCHIVE) + read(OUTPUT/'c58_validation.csv')
        cls.pairs = read(OUTPUT/'c58_pairs.csv')

    def test_louis_information_off_optimum(self):
        start = parameters(self.chains[0])
        data = simulate(self.data, int(self.chains[0]['data_seed']))
        p = start+.003
        current = Marginal(data, start, 11).evaluate(p)
        reference = _objective(*data, start, 11)
        nll, gradient = reference(p)
        self.assertAlmostEqual(nll, current.nll, places=7)
        np.testing.assert_allclose(current.gradient, gradient, atol=1e-7)
        h = 1e-5
        difference = [(reference(p+x)[1]-reference(p-x)[1])/(2*h) for x in h*np.eye(len(p))]
        np.testing.assert_allclose(current.information, difference, atol=2e-5, rtol=2e-6)

    def test_course_intervals_against_independent_likelihood(self):
        rows = read(OUTPUT/'c58_intervals.csv')
        self.assertEqual([r['parameter'] for r in rows], list(NAMES))
        start = coordinates([r['saem'] for r in rows])
        model = Marginal(self.data, start, COURSE_ORDER)
        raw = model.evaluate(start)
        fit = model.optimize(raw)
        self.assertLess(fit.nll, raw.nll)
        self.assertLess(fit.residual, 1e-4)
        for values, field in zip((natural(fit.p), *fit.wald()), ('refined', 'wald_lo', 'wald_hi')):
            np.testing.assert_allclose(values, [float(r[field]) for r in rows], atol=1e-7)
        # Recenter on a different grid. Check 2 Delta NLL, including refitting the
        # nuisance parameters, on both sides of each archived interval.
        fine = Marginal(self.data, fit.p, 49)
        optimum = fine.optimize(fine.evaluate(fit.p))
        for k in FOCUS:
            self.assertLess(fine.lr(optimum, k, optimum.p[k]), 1e-7)
            for side in ('lo', 'hi'):
                bound = float(rows[k]['profile_'+side])
                target = np.log(bound) if k == 5 else bound
                self.assertEqual(target < optimum.p[k], side == 'lo')
                self.assertAlmostEqual(fine.lr(optimum, k, target), chi2.ppf(.95, 1), delta=.001)
        with self.assertRaises(ValueError):
            model.lr(fit, 2, -1.)
        with self.assertRaises(ValueError):
            model.profile_interval(fit, 3)

    def compare(self, saved, new):
        self.assertEqual(saved.keys(), new.keys())
        self.assertEqual(new['status'], 'ok')
        for key in saved:
            if saved[key] != str(new[key]):
                np.testing.assert_allclose(float(saved[key]), float(new[key]),
                                           atol=2e-6, rtol=1e-5, err_msg=key)

    def test_replay_both_splits_and_exchange(self):
        for i in (0, 100):
            self.compare(self.pairs[i], measure(self.data, self.chains[i]))
        saved = read(OUTPUT/'c58_confirmation.csv')
        self.compare(saved[0], confirm(SEEDS[0]))
        with self.assertRaises(ValueError):
            summary(saved[:-1], 'confirmation')
        saved = read(OUTPUT/'c58_crossed.csv')[:2]
        for r, fit in zip(saved, cross(self.data, warm_start(), 0), strict=True):
            self.compare(r, fit)

    def test_reject_incomplete_or_damaged_evidence(self):
        for bad in [self.pairs[:-1], [self.pairs[0]]+self.pairs[:-1],
                    [dict(self.pairs[0], status='failed')]+self.pairs[1:],
                    [dict(self.pairs[0], se11_FDM=.9)]+self.pairs[1:],
                    [dict(self.pairs[0], grid_shift='')]+self.pairs[1:]]:
            with self.assertRaises((ValueError, AssertionError)):
                check_fits(self.chains, bad)
        with self.assertRaises(ValueError):
            summary([dict(self.pairs[0], se_FDM=0.)]+self.pairs[1:4], 'invalid')


if __name__ == '__main__':
    unittest.main()
