"""Full C109 marginal likelihood. Fit only the observed rows, never the simulated ETAs.

Integrate over log(CL/Q), log(V2/Q), log(V3/Q), log(KA) after removing allometry.
Holding these coordinates fixed, dose-normalized predictions scale as 1/Q.
This lets us reuse the entire concentration grid during a likelihood optimization.
"""
import numpy as np
from scipy.optimize import minimize
from scipy.special import exprel, gammaincinv, gammaln, ndtri
from scipy.stats import qmc

from .c109_data import DESIGN, TIMES

NAMES = ('CL', 'V2', 'Q', 'V3', 'KA', 'AGE', 'SEX', 'PROP', 'ADD',
         'OMEGA_CL', 'OMEGA_V2', 'OMEGA_V3', 'OMEGA_KA')
START = np.array([7., 55., 5., 75., 1., 0., 0., .18, .8, .12, .14, .16, .16])
LOG = np.array([i not in (5, 6) for i in range(13)])
LOG2PI = np.log(2*np.pi)


def internal(values):
    p = np.array(values, dtype=float)
    p[LOG] = np.log(p[LOG])
    return p


def natural(p):
    return np.where(LOG, np.exp(p), p)


def observations(rows):
    n = len(DESIGN)
    if list(rows[0]) != 'ID TIME AMT DV MDV EVID WT AGE SEX'.split():
        raise ValueError('C109 input columns')
    data = np.array([list(row.values()) for row in rows], dtype=float).reshape(n, len(TIMES)+1, 9)
    expected = np.array(DESIGN)
    if not (np.isfinite(data).all() and (data[:, :, 0] == np.arange(1, n+1)[:, None]).all()
            and (data[:, :, 1] == np.array((0, *TIMES))).all()
            and (data[:, :, 6:] == expected[:, None, :3]).all()
            and (data[:, 0, 2] == expected[:, 3]).all() and (data[:, 1:, 2] == 0).all()
            and (data[:, 0, 4:6] == 1).all() and (data[:, 1:, 4:6] == 0).all()):
        raise ValueError('C109 requires the complete ordered design')
    wt, age, sex = data[:, 0, 6:].T
    return wt/70, np.log(age/45), sex, data[:, 0, 2], data[:, 1:, 3]


def location(p, age, sex):
    mu = np.tile(p[[0, 1, 3, 4]], (len(age), 1))
    mu[:, :3] -= p[2]
    mu[:, 0] += p[5]*age + np.log1p(p[6]*sex)
    return mu


def profile(data, points):
    """Oral two-compartment convolution; return Q times concentration in ng/mL."""
    wt, _, _, mg, _ = data
    cl, vc, vp, ka = np.moveaxis(np.exp(points), -1, 0)
    size = wt.reshape((len(wt),)+(1,)*(cl.ndim-1))
    out, back = size**(-.25)/vc, size**(-.25)/vp
    ke = cl*out
    spread = np.hypot(ke+out-back, 2*np.sqrt(out*back))
    alpha = .5*(ke+out+back+spread)
    beta = ke*back/alpha
    weight = (alpha-back)/spread
    scale = 1000*mg.reshape(size.shape)/(vc*size)
    t = np.array(TIMES)

    def absorb(k):
        # exprel handles KA equal or close to a disposition rate.
        return (ka[..., None]*t*np.exp(-np.minimum(k, ka)[..., None]*t)
                * exprel(-abs(ka-k)[..., None]*t))
    return (scale*weight)[..., None]*absorb(alpha) + (scale*(1-weight))[..., None]*absorb(beta)


def proposal(data, p):
    """Subject-specific Fisher scoring to place integration nodes; no observed ETA input."""
    _, age, sex, _, y = data
    mu = location(p, age, sex)
    precision = np.exp(-p[9:])
    q, prop, add = np.exp(p[[2, 7, 8]])

    def terms(points):
        f = profile(data, points)/q
        v = (prop*f)**2 + add**2
        residual = y-f
        value = np.sum(residual**2/v+np.log(v), axis=1) + ((points-mu)**2*precision).sum(1)
        return value, f, v, residual

    center = mu.copy()
    for _ in range(25):
        cost, f, v, residual = terms(center)
        jac = np.stack([(profile(data, center+h)-profile(data, center-h))/(2.e-5*q)
                        for h in 1.e-5*np.eye(4)], axis=1)
        a = prop**2*f/v
        grad = residual/v + a*(residual**2/v-1)
        score = np.einsum('nit,nt->ni', jac, grad)-(center-mu)*precision
        curvature = (jac*(1/v+2*a*a)[:, None, :]) @ jac.transpose(0, 2, 1) + np.diag(precision)
        step = np.linalg.solve(curvature, score[..., None])[..., 0]
        if np.max(abs(step)) < 1.e-5:
            break
        step /= np.maximum(1, abs(step).max(axis=1, keepdims=True)/.7)
        for _ in range(14):
            worse = terms(center+step)[0] > cost+1.e-10
            if not worse.any():
                break
            step[worse] *= .5
        center += step
    return center, np.linalg.cholesky(np.linalg.inv(curvature))


def grid(data, p, order, seed):
    """Randomly shifted Sobol draws from a four-dimensional t proposal, df=8."""
    center, transform = proposal(data, p)
    n = len(center)
    rng = np.random.default_rng(seed)
    unit = qmc.Sobol(5, scramble=True, seed=seed).random_base2(order)
    unit = (unit + rng.random((n, 1, 5))) % 1
    df = 8.
    z = ndtri(unit[:, :, :4])/np.sqrt(2*gammaincinv(df/2, unit[:, :, 4:])/df)
    points = center[:, None, :] + z @ transform.transpose(0, 2, 1)
    log_density = (gammaln((df+4)/2)-gammaln(df/2)-2*np.log(df*np.pi)
                   -.5*(df+4)*np.log1p((z*z).sum(2)/df)
                   -np.linalg.slogdet(transform)[1][:, None])
    return points, profile(data, points), -log_density-np.log(2**order)


def objective(data, integration):
    _, age, sex, _, dv = data
    points, basis, offset = integration

    def evaluate(p, details=False):
        f = basis*np.exp(-p[2])
        r = dv[:, None, :]-f
        add_var = np.exp(2*p[8])
        v = np.exp(2*p[7])*f**2 + add_var
        z2 = r**2/v
        conditional = -.5*(np.log(v)+z2+LOG2PI).sum(2)
        delta = points-location(p, age, sex)[:, None, :]
        prior_score = delta*np.exp(-p[9:])
        squares = delta*prior_score
        terms = (conditional + offset - .5*(squares.sum(2)+p[9:].sum()+4*LOG2PI))
        peak = terms.max(1)
        weights = np.exp(terms-peak[:, None])
        sums = weights.sum(1)
        ll = peak+np.log(sums)
        weights /= sums[:, None]
        if details:
            return ll, weights, delta
        # Differentiate the normalized Gaussian densities at fixed nodes.
        loc = np.einsum('nk,nkd->nd', weights, prior_score)
        scores = np.empty(13)
        scores[[0, 1, 3, 4]] = loc.sum(0)
        scores[5] = loc[:, 0] @ age
        scores[6] = loc[:, 0] @ (sex/(1+p[6]*sex))
        scores[9:] = .5*(np.einsum('nk,nkd->d', weights, squares)-len(dv))
        z2 -= 1
        scores[8] = np.sum(weights*(z2/v).sum(2))*add_var
        scores[7] = np.sum(weights*z2.sum(2)) - scores[8]
        scores[2] = -loc[:, :3].sum() - scores[7] - np.sum(weights*(r*f/v).sum(2))
        return -ll.sum(), -scores
    return evaluate


def optimize(fn, start, fixed=None):
    # Approximate optimization scales; neither centers nor bounds use simulation draws.
    scale = np.array([.025, .03, .007, .03, .03, .05, .05, .02, .05, .1, .1, .1, .1])
    low = internal([1, 10, .5, 10, .1, -1, -.5, .01, .01, *([.001]*4)])
    high = internal([50, 500, 30, 600, 10, 1, .5, 1, 10, *([2]*4)])

    def criterion(x):
        cost, score = fn(start+scale*x)
        return cost, scale*score
    bounds = list(zip((low-start)/scale, (high-start)/scale))
    if fixed is not None:
        if not low[fixed] <= start[fixed] <= high[fixed]:
            raise ValueError('Profile target outside C109 bounds')
        bounds[fixed] = (0., 0.)
    fit = minimize(criterion, np.zeros(len(start)), jac=True, method='L-BFGS-B',
                   bounds=bounds,
                   options={'ftol': 1.e-12, 'gtol': 1.e-5, 'maxls': 40})
    gradient = fit.jac if fixed is None else np.delete(fit.jac, fixed)
    if not fit.success or not np.max(abs(gradient)) < .001:
        raise ArithmeticError(f'C109 {fit.message}, free scaled gradient {gradient}')
    return start+fit.x*scale, fit


def fit_population(data, last_order=11, seed=10900):
    """Re-center and re-randomize the entire integration grid after each fit."""
    p = internal(START)
    history = []
    for order in range(6, last_order+1):
        fn = objective(data, grid(data, p, order, seed=seed+order))
        new, solution = optimize(fn, p)
        ll, weights, _ = fn(new, details=True)
        ess = 1/(weights**2).sum(1)
        change = np.max(abs(p-new))
        history.append(dict(points=2**order, seed=seed+order, nll=-ll.sum(),
                            change=change, iterations=solution.nit, max_scaled_score=max(abs(solution.jac)),
                            min_ess=ess.min(), median_ess=np.median(ess),
                            **dict(zip(NAMES, natural(new), strict=True))))
        p = new
    if not (np.min(ess)/2**last_order > .02 and change < .05):
        raise ArithmeticError(f'Unstable C109 adaptive integration: {history[-1]}')
    return p, history
