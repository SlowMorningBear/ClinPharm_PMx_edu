"""C109 regression checks for dose events, effect order and oral absorption limits."""
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from scipy.linalg import expm

from nonmem.c109_check import read, read_fit
from nonmem.c109_data import OUTPUT, TIMES, write
from nonmem.c109_fit import START, internal, location, natural, observations, profile


class FullModelTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.records = read(OUTPUT/'c109_data.csv')
        cls.data = observations(cls.records)

    def test_only_observations_enter_likelihood(self):
        _, _, _, _, y = self.data
        self.assertEqual(y.shape, (300, 13))
        self.assertEqual((y < 0).sum(), 163)
        # A dose row has MDV=1. Its DV must never be treated as a concentration.
        changed = [dict(self.records[0], DV='9999')]+self.records[1:]
        np.testing.assert_array_equal(observations(changed)[-1], y)
        for update in (dict(TIME='0'), dict(MDV='1'), dict(WT='99'),
                       dict(AMT='5'), dict(DV='nan'), dict(ETA1='0.0')):
            with self.assertRaises(ValueError):
                observations([self.records[0], dict(self.records[1], **update)]+self.records[2:])

    def test_eta_mapping_and_dose_linearity(self):
        p = internal(START)
        np.testing.assert_allclose(natural(p), START)
        mu = location(p, self.data[1], self.data[2])
        np.testing.assert_allclose(np.exp(mu[0]), [7/5, 55/5, 75/5, 1])
        cp = profile(self.data, mu)
        np.testing.assert_allclose(cp[1::2], 10*cp[::2], rtol=1e-12)

    def test_equal_absorption_and_disposition_rates(self):
        # Q=1, CL=1, V2=V3=1, WT=70. Exercise the removable singularity at
        # either disposition rate as well as near-equal rate constants.
        for rate in ((3+np.sqrt(5))/2, (3-np.sqrt(5))/2):
            for ka in (rate, rate*(1+1e-13), rate*(1-1e-13)):
                matrix = np.array([[-ka, 0, 0], [ka, -2., 1.], [0, 1., -1.]])
                expected = np.array([1000*expm(matrix*t)[1, 0] for t in TIMES])
                data = (np.ones(1), None, None, np.ones(1), None)
                actual = profile(data, np.log([[1, 1, 1, ka]]))[0]
                np.testing.assert_allclose(actual, expected, atol=1e-11, rtol=1e-10)

    def test_external_estimates_identified_by_name(self):
        path = OUTPUT/'R_C109_fit.csv'
        rows = read(path)
        expected = read_fit(path)
        with TemporaryDirectory() as temp:
            file = Path(temp)/'params.csv'
            write(file, rows[::-1])
            np.testing.assert_array_equal(read_fit(file), expected)
            for invalid in (rows[:-1], rows+[rows[0]], rows[:-1]+[rows[0]],
                            rows[:-1]+[dict(rows[-1], estimate='nan')]):
                write(file, invalid)
                with self.assertRaises(ValueError):
                    read_fit(file)


if __name__ == '__main__':
    unittest.main()
