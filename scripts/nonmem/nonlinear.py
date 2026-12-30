"""Independent numerical checks. Independent copies of the published $THETA inputs.

The constants below are synthetic teaching inputs, not population estimates.
Amounts in mg, volumes in L, time in days except C56 (hours), C88 (nmol).
"""

from math import exp

import numpy as np
from scipy.integrate import solve_ivp
from scipy.linalg import expm
from scipy.optimize import brentq

from .design import Trial


def _paired(times):
    return dict(times=tuple(t for t in times for _ in (1, 2)),
                rows=tuple({'DVID': i} for _ in times for i in (1, 2)))


def trials():
    eta = (.12, -.08, .09, -.06, .11)
    eps = (.03, .012, -.04, .02)
    for varied in (False, True):
        def effects(n, m=2):
            return dict(eta=eta[:n] if varied else (0.,)*n,
                        eps=eps[:m] if varied else (0.,)*m)

        wt = 58 if varied else 70
        yield Trial('C03', 'inhibitor-renal' if varied else 'intact-payload',
                    (.22, 3.5, .035, 30, 12, .75, 1, -1/3, -.2, .8, 2.8),
                    dict(WT=wt, DDIFLG=int(varied), MODRI=int(varied)),
                    doses=((0, 5.4*wt, 0),), **_paired((0, .1, 1, 7, 21)), **effects(4, 4))

        yield Trial('C05', 'continuous-decline' if varied else 'fixed-clearance',
                    (.22, 3.5, .8, 2.8, .75, -.65, -.28 if varied else 0, 50, 1.4, 1),
                    dict(WT=58 if varied else 75, ALB=3.2 if varied else 4),
                    (0, .5, 7, 21, 42, 50, 84), ((0, 200, 0), (21, 200, 0)),
                    changed_theta=() if varied else (7,), **effects(4))

        yield Trial('C28', 'high-dose-igg' if varied else 'low-dose',
                    (.25, 3, .8, 3.5, 18, .04, .3, 3),
                    dict(WT=wt, IGG_TYPE=int(varied)), (0, 1, 3, 7, 14, 28),
                    ((0, 800 if varied else 60, 0),), **effects(4))

        yield Trial('C43', 'loading' if varied else 'single-intrathecal',
                    (.14, .8, .0073, 3, .7, .65, 1.8, 1.2), {},
                    doses=((0, 12, 0), (14, 12, 0)) if varied else ((0, 12, 0),),
                    **_paired((0, .1, 2, 14, 28, 84, 196)), **effects(2, 4))

        yield Trial('C50', 'low-albumin-high-ldh' if varied else 'typical-decline',
                    (.24, 3.2, .7, 2.9, -.25, 60, 1.6),
                    dict(WT=wt, ALB=30 if varied else 40, LDH=400 if varied else 220),
                    (0, 1, 21, 42, 60, 90), ((0, 240, 0), (42, 240, 0)), **effects(4))

        yield Trial('C56', 'capped-q14d' if varied else 'drug-free',
                    (2, 45, 4.2, 120, .16, .32), {},
                    (0, 12, 48, 120, 168, 336, 456, 672),
                    ((0, 180, 0), (336, 180, 0)) if varied else (), **effects(5, 1))

        yield Trial('C88', 'excess-drug' if varied else 'excess-receptor',
                    (.22, 3, .8, 3, 2.5/.15, .8, .2, 24),
                    dict(WT=wt), (0, .5, 1, 3, 7, 14, 28),
                    ((0, 200 if varied else .02, 0),), **effects(3))


def _system(trial):
    """Return initial states, RHS (or exact transition generator), observation function."""
    p, cov = trial.theta, trial.cov
    e = tuple(map(exp, trial.eta))
    w = cov.get('WT', 70) / 70
    if trial.case == 'C03':
        cl, v, kd, cp, vp, a, b, ddi, renal, q, v2 = p
        v *= w**b * e[1]
        ke = cl*w**a*e[0]/v
        kd *= e[2]
        kp = cp*e[3]*(1 + ddi*cov['DDIFLG'])*(1 + renal*cov['MODRI'])/vp
        formation = (kd + .35*ke) * 8*493.5/150000
        matrix = np.array([[-ke-kd-q/v, q/v2, 0], [q/v, -q/v2, 0], [formation, 0, -kp]])
        return [0., 0., 0.], matrix, lambda x, i: (x[0]/v if i == 1 else x[2]*1000/vp, {})

    if trial.case in ('C05', 'C50', 'C28'):
        cl, v, q, v2 = p[:4]
        if trial.case == 'C05':
            a, b, imax, half, hill, c = p[4:]
            ratio = cov['WT']/75
            cl *= ratio**a * (cov['ALB']/4)**b
            q *= ratio**a
            v *= ratio**c
            v2 *= ratio**c
        elif trial.case == 'C50':
            imax, half, hill = p[4:]
            cl *= w**.55 * (cov['ALB']/40)**(-.85) * (cov['LDH']/220)**.2
            v *= w**.5
        else:
            vmax, decay, igg, kss = p[4:]
            cl *= w**.75 * (1 + igg*cov['IGG_TYPE'])
            v *= w
        cl *= e[0]
        v *= e[1]
        if trial.case != 'C28':
            v2 *= e[2]

        def two_comp(t, x):
            central = x[0]/v
            exchange = q*(x[1]/v2 - central)
            if trial.case == 'C28':
                sink = vmax*e[2]*exp(-decay*e[3]*t)
                loss = cl*central + sink*central/(central + kss)
            else:
                fraction = t**hill/(t**hill + half**hill)
                loss = central*cl*exp((imax + trial.eta[3])*fraction)
            return [exchange - loss, -exchange]

        def pk(x, _):
            c = x[0]/v
            return c, {'TO': 100*c/(c+kss)} if trial.case == 'C28' else {}

        return [0., 0.], two_comp, pk

    if trial.case == 'C43':
        v, uptake, back, bulk, elim, imax, half, beta = p

        def aso(t, x):
            csf, tissue, plasma, protein, nfl = x
            net = uptake*csf - back*e[1]*tissue
            remaining = 1 - imax*tissue/(1.4*half + tissue)
            return [-net-bulk*csf, net, bulk*csf-elim*plasma,
                    .06*(100*remaining-protein), .025*(100*(protein/100)**beta-nfl)]

        return [0., 0., 0., 100., 100.], aso, lambda x, i: (x[0]/(v*e[0]) if i == 1 else x[4], {})

    if trial.case == 'C56':
        cl, v, base, mtt, gamma, slope = p
        base *= e[2]
        k = 4/(mtt*e[3])

        def marrow(t, x):
            c = x[0]/(v*e[1])
            survival = max(.05, 1 - slope*e[4]*c)
            growth = survival*(x[-1]/base)**(-gamma)
            return [-cl*e[0]*c, k*x[1]*(growth-1), *(-k*np.diff(x[1:]))]

        return [0.] + [base]*5, marrow, lambda x, _: (x[-1], {})

    if trial.case != 'C88':
        raise ValueError(trial.case)
    cl, v, q, v2, kss, internal, deg, r0 = p
    cl *= w**.85*e[0]
    v *= w*e[1]
    q *= w**.75
    v2 *= w
    r0 *= e[2]

    def free(x):
        total = x[0]/v
        # Solve the original mass balance directly, without a quadratic formula.
        return brentq(lambda c: c + x[2]*c/(kss+c) - total, 0, total, xtol=1e-22)

    def qss(t, x):
        c = free(x)
        bound = x[0]/v - c
        net = q*(c - x[1]/v2)
        return [-cl*c-net-internal*bound*v, net, deg*(r0-x[2]) + (deg-internal)*bound]

    def occupancy(x, _):
        c = free(x)
        return .15*c, {'CFREE_E': c, 'RO_PCT': 100*c/(kss+c)}

    return [0., 0., r0], qss, occupancy


def reference(trial: Trial):
    start, rhs, observe = _system(trial)
    state = np.array(start, dtype=float)
    prior = 0.
    states = {}
    for t in sorted(set(trial.times).union(d[0] for d in trial.doses)):
        if t > prior:
            if isinstance(rhs, np.ndarray):
                state = expm(rhs*(t-prior)) @ state
            else:
                sol = solve_ivp(rhs, (prior, t), state, method='Radau', rtol=2e-10, atol=1e-13)
                if not sol.success:
                    raise ArithmeticError(sol.message)
                state = sol.y[:, -1].copy()
        for time, amt, rate in trial.doses:
            if time == t:
                assert rate == 0
                state[0] += amt
        states[t] = state.copy()
        prior = t

    for t, row in trial.records():
        dvid = int(row.get('DVID', 1))
        x = states[t]
        pred, extra = observe(x, dvid)
        if trial.case == 'C56':
            y = pred*exp(trial.eps[0])
        else:
            prop, add = trial.eps[2*(dvid-1):2*dvid]
            y = pred*(1+prop) + add
        yield {'IPRED': pred, 'Y': y, **extra,
               **{f'A({i})': value for i, value in enumerate(x, 1)}}
