"""First-order conditional estimation for C58's two log-normal effects only.

The Gaussian residual variance is independent of ETA. FOCE and FOCE with
interaction therefore have the same criterion. All terms retain normalizers.
"""
import numpy as np
from scipy.optimize import minimize


def conditional(data, p, *, proposal=False):
    """Conditional modes in log-baseline/log-slope coordinates.

    Newton steps use the exact Hessian when positive definite, with a
    Gauss-Newton fallback and backtracking. The outer FOCE criterion always
    uses first derivatives of the observation function for its determinant.
    """
    t, y, weighted, onset = data
    vb, vs, v = np.exp(p[4:])
    x = t - p[2]*weighted
    response = y + p[3]*onset
    a, b = np.tile(p[:2, None], (1, len(y)))
    n = y.shape[1]
    sx, sxx = x.sum(1), (x*x).sum(1)

    def terms(a, b):
        base, slope = np.exp(a), np.exp(b)
        residual = response - base[:, None] - slope[:, None]*x
        cost = (residual*residual).sum(1)/v + (a-p[0])**2/vb + (b-p[1])**2/vs
        return cost, residual, base, slope

    for iteration in range(40):
        cost, r, base, slope = terms(a, b)
        da, db = base*r.sum(1)/v, slope*(r*x).sum(1)/v
        u, w = da-(a-p[0])/vb, db-(b-p[1])/vs
        aa, ab, bb = 1/vb+n*base**2/v, base*slope*sx/v, 1/vs+sxx*slope**2/v
        # Second derivatives of exp(a) and exp(b) contribute to the inner solve.
        ha, hb = aa-da, bb-db
        det = ha*hb-ab**2
        good = (ha > 0) & (det > 0)
        if np.max(np.abs([u, w])) < 1e-7 and good.all():
            if proposal:
                precision = np.array([[ha, ab], [ab, hb]]).transpose(2, 0, 1)
                return np.column_stack((a, b)), np.linalg.cholesky(np.linalg.inv(precision))
            return cost, aa*bb-ab**2, det
        stable = good & (iteration > 0)
        ha, hb = np.where(stable, ha, aa), np.where(stable, hb, bb)
        det = ha*hb-ab**2
        sa, sb = (hb*u-ab*w)/det, (ha*w-ab*u)/det
        step = 1/np.maximum(1., 2*np.maximum(abs(sa), abs(sb)))
        for _ in range(20):
            new_a, new_b = a+step*sa, b+step*sb
            worse = terms(new_a, new_b)[0] > cost+1e-11
            if not worse.any():
                break
            step[worse] *= .5
        a, b = new_a, new_b
    raise ArithmeticError('C58 conditional modes did not converge')


def nll(data, p, *, second_order=False):
    """Conditional linearization, optionally with full Laplace curvature."""
    cost, first, full = conditional(data, p)
    determinant = full if second_order else first
    return .5*np.sum(cost + np.log(determinant) + p[4] + p[5]
                     + data[0].shape[1]*(np.log(2*np.pi)+p[6]))


def fit_foce(data, *, second_order=False):
    start = np.array([np.log(3), np.log(.1), .15, .2, *np.log([.1, .2, .4])])
    bounds = [(np.log(.5), np.log(10)), (np.log(.01), 0), (0, .95), (-2, 5)]+[(-6., 2.)]*3
    fit = minimize(lambda p: nll(data, p, second_order=second_order), start,
                   method='L-BFGS-B', bounds=bounds, jac='3-point',
                   options={'ftol': 1e-13, 'gtol': 1e-6, 'maxls': 50})
    if not fit.success or np.max(abs(fit.jac)) > .02:
        raise ArithmeticError(f'C58 conditional fit: {fit.message}, gradient {fit.jac}')
    return fit.x, fit.fun
