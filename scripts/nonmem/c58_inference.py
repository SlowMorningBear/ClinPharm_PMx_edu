"""C58 marginal inference, conditional on the teaching design and a fixed KON.

The two latent coordinates are *individual* log baseline and log slope, not
standardized ETAs. A subject's quadrature nodes stay fixed during a solve.
"""
from dataclasses import dataclass

import numpy as np
from scipy.optimize import brentq
from scipy.stats import norm

from .benchmark import NAMES, coordinates, in_bounds, natural
from .population import _grid

COURSE_ORDER = 39
Z95 = norm.ppf(.975)
FOCUS = (2, 5)  # FDM, log variance of the individual log slope


@dataclass
class Fit:
    p: np.ndarray
    nll: float
    gradient: np.ndarray
    information: np.ndarray

    @property
    def se(self):
        np.linalg.cholesky(self.information)
        return np.sqrt(np.diag(np.linalg.inv(self.information)))

    @property
    def residual(self):
        """Largest remaining Newton correction in units of marginal SE."""
        return float(np.max(abs(np.linalg.solve(self.information, self.gradient))/self.se))

    def wald(self):
        width = Z95*self.se
        return natural(self.p-width), natural(self.p+width)


class Marginal:
    """Two-dimensional Gauss-Hermite likelihood and Louis observed information."""
    def __init__(self, data, center, order):
        self.t, self.y, self.w, self.h = data
        self.a, self.b, self.log_weight = _grid(*data, center, order)
        self.base, self.slope = np.exp(self.a), np.exp(self.b)
        self.base2 = self.base**2
        self.slope2 = self.slope**2
        self.cross = self.slope*self.base
        self.ww = (self.w*self.w).sum(axis=1, keepdims=True)
        self.wh = (self.w*self.h).sum(axis=1, keepdims=True)
        self.hh = (self.h*self.h).sum()

    def evaluate(self, p):
        """Differentiate the integrated likelihood, including posterior uncertainty."""
        def total(x):
            return x.sum(axis=1, keepdims=True)

        n, visits = self.t.shape
        va, vb, v = np.exp(p[4:])
        x, y = self.t-p[2]*self.w, self.y+p[3]*self.h
        da, db = self.a-p[0], self.b-p[1]
        aa, bb = da**2/va, db**2/vb
        rss = (total(y*y) - 2*self.base*total(y) - 2*self.slope*total(x*y)
               + visits*self.base2 + 2*self.cross*total(x) + self.slope2*total(x*x))
        logp = self.log_weight - .5*(aa + bb + rss/v + np.log(va*vb)
                                     + visits*np.log(v) + (visits+2)*np.log(2*np.pi))
        peak = logp.max(axis=1, keepdims=True)
        posterior = np.exp(logp-peak)
        mass = total(posterior)
        posterior /= mass

        def project(w):
            return (total(y*w) - self.base*total(w) - self.slope*total(x*w))/v

        # Shape [parameter, subject, node]. Each subject has independent weights.
        score = np.array([da/va, db/vb, -self.slope*project(self.w), -project(self.h),
                          .5*(aa-1), .5*(bb-1), .5*(rss/v-visits)])
        weighted = score*posterior
        individual = weighted.sum(axis=2)
        gradient = -individual.sum(axis=1)
        # E[-d² log L_complete] minus the sum of *within-subject* covariances.
        info = np.diag([n/va, n/vb, (posterior*self.slope2*self.ww).sum()/v,
                        self.hh/v, .5*n-gradient[4], .5*n-gradient[5],
                        .5*n*visits-gradient[6]])
        info[2, 3] = info[3, 2] = (posterior*self.slope*self.wh).sum()/v
        for i, j in ((0, 4), (1, 5), (2, 6), (3, 6)):
            info[i, j] = info[j, i] = -gradient[i]
        info += individual @ individual.T - weighted.reshape(7, -1) @ score.reshape(7, -1).T
        return Fit(p, float(-(peak+np.log(mass)).sum()), gradient, (info+info.T)/2)

    def optimize(self, start, fixed=None):
        """Damped Newton refinement of an interior solution, optionally profiling."""
        free = np.arange(7)
        if fixed is not None:
            free = np.delete(free, fixed)
        fit = start
        for _ in range(12):
            block = fit.information[np.ix_(free, free)]
            np.linalg.cholesky(block)
            direction = np.linalg.solve(block, fit.gradient[free])
            decrement = direction @ fit.gradient[free]
            if decrement < 1e-10:
                return fit
            for damping in (1., .5, .25, .125, .0625, .03125):
                trial = fit.p.copy()
                trial[free] -= damping*direction
                if in_bounds(trial):
                    update = self.evaluate(trial)
                    if update.nll <= fit.nll - .0001*damping*decrement:
                        fit = update
                        break
            else:
                raise ArithmeticError('C58 marginal step did not decrease NLL in bounds')
        raise ArithmeticError('C58 marginal estimate did not stabilize')

    def lr(self, fit, index, target):
        """Profile test of one coordinate. All six nuisance parameters are refitted."""
        p = fit.p.copy()
        # Local quadratic approximation is only a warm start for the restricted fit.
        cov = np.linalg.inv(fit.information)
        p += cov[:, index]*(target-p[index])/cov[index, index]
        p[index] = target
        if not in_bounds(p):
            raise ValueError('Profile outside C58 control bounds')
        restricted = self.optimize(self.evaluate(p), index)
        difference = 2*(restricted.nll-fit.nll)
        if not np.isfinite(difference) or difference < -1e-7:
            raise ArithmeticError('Profile improved the unrestricted optimum')
        return max(0., difference)

    def profile_interval(self, fit, index):
        """Interior 95% profile endpoints for the two parameters under review."""
        if index not in FOCUS:
            raise ValueError('Profile implemented for FDM and log IIV_ALPHA')
        def root(x):
            return self.lr(fit, index, x)-Z95**2
        endpoints = []
        for sign in (-1, 1):
            center = fit.p[index]
            limit = center+sign*3*fit.se[index]
            x = brentq(root, *sorted([center, limit]), xtol=1e-7)
            endpoints.append(np.exp(x) if index == 5 else x)
        return tuple(endpoints)


def interval_report(data, methods):
    """Independent refinement of one SAEM endpoint on the downloadable exercise."""
    reference, = [r for r in methods if r['method'] == 'quadrature']
    start, = [r for r in methods if r['method'] == 'saem' and r['engine'] == 'SciPy'
              and r['seed'] == 58]
    p = coordinates([start[k] for k in NAMES])
    model = Marginal(data, p, COURSE_ORDER)
    raw = model.evaluate(p)
    fit = model.optimize(raw)
    anchor = coordinates([reference[k] for k in NAMES])
    shift = max(abs(fit.p-anchor)/fit.se)
    if shift > .01 or fit.residual > 1e-4:
        raise ArithmeticError(f'C58: check marginal fit against the separate 39x39 grid ({shift:.5g} SE)')
    print(f'  C58 marginal refinement: NLL gain {raw.nll-fit.nll:.6f}, '
          f'max shift vs 39x39 {shift:.5g} SE')
    low, high = fit.wald()
    rows = []
    for i, name in enumerate(NAMES):
        item = dict(parameter=name, saem=start[name], refined=natural(fit.p)[i],
                    wald_lo=low[i], wald_hi=high[i], profile_lo='', profile_hi='')
        if i in FOCUS:
            left, right = model.profile_interval(fit, i)
            item.update(profile_lo=left, profile_hi=right)
            print(f'  {name} 95% profile [{left:.6f}, {right:.6f}]')
        rows.append(item)
    return rows
