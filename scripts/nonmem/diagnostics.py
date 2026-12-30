"""Additional conditional likelihood and parameter recovery exercises."""
from dataclasses import replace
from math import exp, isclose, log, pi, prod

import numpy as np
from scipy.optimize import least_squares
from scipy.special import logsumexp
from scipy.stats import norm

from .design import Trial
from .linear import reference
from .replay import predict

# Freeze the data-generating design, independently of control-stream starts.
C58_TRUTH = (3.2, .13, .30, .05, .5)
C58_VARIANCES = (.09, .25, .36)


def check_mixture(runs):
    """One latent class per subject. Compare log-sum-exp with the direct joint density."""
    terms, density = [], 0.
    if sorted(t.mixnum for t, _ in runs) != [1, 2]:
        raise ValueError('C61 requires both classes')
    for t, rows in runs:
        if t.rows != runs[0][0].rows or t.times != runs[0][0].times:
            raise ValueError('C61 classes must use the same observations')
        weight = rows[0][f'P({t.mixnum})']
        terms.append(log(weight) + sum(-.5*r['IWRES']**2-log(r['W'])-.5*log(2*pi) for r in rows))
        probability = (1-t.theta[11], t.theta[11])[t.mixnum-1]
        density += probability*prod(norm.pdf(obs['DV'], r['IPRED'], r['W'])
                                    for obs, r in zip(t.rows, reference(t), strict=True))
    result = logsumexp(terms)
    if not isclose(result, log(density), abs_tol=1e-8, rel_tol=0):
        raise ArithmeticError('C61 subject likelihood mismatch')
    print(f'  C61 conditional log likelihood {result:.8f}, '
          f'P(class 2 | synthetic records, fixed ETA) {exp(terms[1]-result):.8f}')


def recover(model, group):
    """Recover two known fixed effects from noiseless, independently generated predictions."""
    case = group[0][0].case
    if case == 'C58':
        indices, guess, bounds = (2, 3), model.theta[2:4], ([0., -2.], [.95, 5.])
        group = [(replace(t, theta=C58_TRUTH), ref) for t, ref in group]
    else:  # C109 reference subject
        group = group[:1]
        indices, guess, bounds = (0, 4), (5., .7), (.01, np.inf)
    truth = np.take(group[0][0].theta, indices)
    target = [r['IPRED'] for trial, ref in group for r in ref(trial)]

    def residual(pair):
        theta = list(group[0][0].theta)
        for index, value in zip(indices, pair, strict=True):
            theta[index] = value
        fitted = [r['IPRED'] for t, _ in group for r in predict(model, replace(t, theta=tuple(theta)))]
        return np.subtract(fitted, target)

    fit = least_squares(residual, guess, bounds=bounds, gtol=1.e-11)
    if (not fit.success or np.linalg.matrix_rank(fit.jac) != 2 or
            not np.allclose(fit.x, truth, rtol=1.e-6, atol=1.e-8)):
        raise ArithmeticError(f'{case}: failed parameter recovery: {fit.x} vs {truth}')
    print(f'  {case} noiseless recovery {fit.x[0]:.8g}, {fit.x[1]:.8g}')


def progression_population(model):
    # Generate directly from the C58 PRED block. One random intercept and
    # slope per subject, a fresh additive error at every visit.
    rng = np.random.default_rng(58)
    times = (0., 1., 3., 6., 9., 12., 13., 15., 18., 21., 24.)
    for i in range(450):
        arm = i % 3
        cov = dict(TRT=arm, TSW=12., PETCL=rng.uniform(.6, 1.) if arm else 0.)
        eta = tuple(rng.normal(size=2)*np.sqrt(C58_VARIANCES[:2]))
        noise = rng.normal(0., np.sqrt(C58_VARIANCES[2]), size=len(times))
        person = Trial('C58', 'synthetic-population', C58_TRUTH, cov, times, eta=eta,
                       rows=tuple({'EPS(1)': value} for value in noise))
        for row in predict(model, person):
            fields = dict(ID=i+1, TIME=row['TIME'], DV=row['Y'], **cov)
            yield {k: fields[k] for k in model.inputs}
