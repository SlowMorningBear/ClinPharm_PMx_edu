"""C58 only. Integrate the two Gaussian random effects for the balanced exercise.

Use a fixed, subject-specific change of variables during each optimization.
Quadrature is repeated at a higher order after re-centering the integration grids.
"""
import numpy as np
from scipy.optimize import minimize
from scipy.special import logsumexp, roots_hermitenorm


def _grid(t, dv, weighted, onset, start, order):
    # Approximate conditional modes and local scales are used only to place nodes.
    n = len(t)
    mu = start[:2]
    variances = np.exp(start[4:])
    prior = np.diag(1/variances[:2])
    location = np.tile(mu, (n, 1))
    exposure = t - start[2]*weighted
    for _ in range(15):
        b, s = np.exp(location.T)[:, :, None]
        error = dv + start[3]*onset - b - s*exposure
        jac = np.stack((b*np.ones_like(t), s*exposure), axis=1)
        precision = jac @ jac.transpose(0, 2, 1)/variances[2] + prior
        score = (jac @ error[..., None])[..., 0]/variances[2] - (location-mu) @ prior
        location += np.clip(np.linalg.solve(precision, score[..., None])[..., 0], -.5, .5)
    transform = np.linalg.cholesky(np.linalg.inv(precision))
    x, weights = roots_hermitenorm(order)
    nodes = np.array(np.meshgrid(x, x)).reshape(2, -1)
    log_weights = (np.log(np.outer(weights, weights).ravel()) + .5*(nodes**2).sum(axis=0)
                   + np.linalg.slogdet(transform)[1][:, None])
    points = transform @ nodes + location[..., None]
    return points[:, 0], points[:, 1], log_weights


def _objective(t, dv, weighted, onset, start, order):
    a, b, log_weights = _grid(t, dv, weighted, onset, start, order)
    base, slope = np.exp(a), np.exp(b)
    visits = t.shape[1]

    def total(x):
        return x.sum(axis=1, keepdims=True)

    def nll(params):
        m, s, f, z = params[:4]
        va, vb, v = np.exp(params[4:])
        y, x = dv+z*onset, t-f*weighted
        # Sum of squared residuals across visits, keeping both latent effects per node.
        rss = (total(y*y) - 2*base*total(y) - 2*slope*total(y*x) + visits*base**2
               + 2*base*slope*total(x) + slope**2*total(x*x))
        da, db = a-m, b-s
        terms = log_weights - .5*(da**2/va + db**2/vb + rss/v + np.log(va*vb)
                                  + visits*np.log(v) + (visits+2)*np.log(2*np.pi))
        ll = logsumexp(terms, axis=1, keepdims=True)
        posterior = np.exp(terms-ll)

        def projection(w):
            return (total(y*w)-base*total(w)-slope*total(x*w))/v

        scores = (da/va, db/vb, -slope*projection(weighted), -projection(onset),
                  .5*(da**2/va-1), .5*(db**2/vb-1), .5*(rss/v-visits))
        return -ll.sum(), -np.array([(posterior*r).sum() for r in scores])
    return nll


def observations(rows, kon):
    if len(rows) != 4950 or any(r['ID'] != 1+i//11 for i, r in enumerate(rows)):
        raise ValueError('Expected the ordered 450 x 11 synthetic dataset')

    def matrix(name):
        return np.array([row[name] for row in rows]).reshape(450, 11)

    time, dv, arm = map(matrix, ('TIME', 'DV', 'TRT'))
    duration = np.where(arm == 1, time, np.where(arm == 2, np.maximum(0, time-matrix('TSW')), 0))
    return time, dv, duration*matrix('PETCL'), -np.expm1(-kon*duration)


def fit_population(rows, truth, kon, alternate=None):
    obs = observations(rows, kon)
    start = np.array([np.log(3), np.log(.1), .15, .2, *np.log([.1, .2, .4])])
    for order in (9, 15, 21, 29, 39):
        objective = _objective(*obs, start, order)
        fit = minimize(objective, start, jac=True, method='L-BFGS-B',
                       bounds=[(np.log(.5), np.log(10)), (np.log(.01), 0), (0, .95), (-2, 5)]
                              + [(-10, 3)]*3, options={'ftol': 1e-13, 'gtol': 1e-7})
        if not fit.success:
            raise ArithmeticError(fit.message)
        delta = max(abs(fit.x-start))
        start = fit.x
        print(f'  {order}x{order} NLL={fit.fun:.8f}, max change {delta:.3g}')
    if delta > 1.e-4:
        raise ArithmeticError('C58 integration grid did not stabilize')
    # Compare the gradient with central differences on the same fine grid.
    probe = start + .01
    numeric = [(objective(probe+h)[0]-objective(probe-h)[0])/2e-5 for h in 1e-5*np.eye(7)]
    if not np.allclose(numeric, objective(probe)[1], atol=1e-4, rtol=1e-5):
        raise ArithmeticError('C58 score check failed')
    hessian = np.array([(objective(start+h)[1]-objective(start-h)[1])/2e-5
                        for h in 1e-5*np.eye(7)])
    np.linalg.cholesky(hessian)
    se = np.sqrt(np.diag(np.linalg.inv(hessian)))
    natural = np.array([True, True, False, False, True, True, True])
    target = np.array(truth)
    target[natural] = np.log(target[natural])
    estimates = np.where(natural, np.exp(start), start)
    score = (start-target)/se
    print('  Quadrature estimates', estimates, 'standardized differences', score)
    if not np.all(np.abs(score) < 4):
        raise ArithmeticError('Synthetic C58 parameters outside four estimated standard errors')
    if alternate is not None:
        other = np.array(alternate)
        other[natural] = np.log(other[natural])
        difference = objective(other)[0] - fit.fun
        print(f'  NLL at nlme estimates minus quadrature optimum {difference:.5f}')
        if not np.isfinite(difference) or difference < -1e-4:
            raise ArithmeticError('Quadrature optimization failed to match alternative solution')
    return estimates, score
