"""Independent fixed-parameter checks using closed forms and matrix exponentials."""
from math import exp, expm1, hypot

import numpy as np
from scipy.linalg import expm

from .design import Trial


def trials():
    eta = (.09, -.14, .17)
    eps = (.04, .02)
    # Check the published starting values against independent teaching inputs.
    for group in ('negative', 'low', 'high'):
        yield Trial('C11', group, (.25, 5., .3, .75, .2, 2.5, 1.),
                    dict(WT=64., ADA_LOW=int(group == 'low'), ADA_HIGH=int(group == 'high')),
                    (0, .25, 1, 7, 14, 21, 28), ((0, 150, 0), (14, 150, 0)), eta, eps)
    for form, food in ((0, 0), (0, 1), (1, 0), (1, 1), (1, 2)):
        yield Trial('C17', f'form-{form}-food-{food}', (12., 100., 1., 1.35, 2.4, 3.8, .65),
                    dict(FORM=form, FOOD=food), (0, .25, 1, 4, 12, 24), ((0, 400, 0),), eta, eps)
    for arc in (False, True):
        yield Trial('C19', 'extended-arc' if arc else 'short', (6.2, 14.5, 8., 11., .75, .35),
                    dict(WT=82., CRCL=165 if arc else 100, ICU=int(arc)),
                    (0, .25, .5, 1, 3, 4, 8, 9, 11, 12, 16),
                    tuple((t, 1500, 500 if arc else 3000) for t in (0, 8)), eta, eps)
    for bmi, sex, needle in ((25, 0, 0), (35, 1, 0), (35, 1, 1)):
        yield Trial('C21', f'bmi-{bmi}-needle-{needle}', (.0165, 42., 120., -.85, -.22, .38),
                    dict(WT=2.8*bmi, SEX=sex, BMI=bmi, N2IN=needle),
                    (0, 1, 7, 28, 56, 84, 112, 168), ((0, 600, 0), (56, 600, 0)), eta, eps)
    for alb, mayo, ada in ((3., 1, 0), (2.99, 1, 0), (2.99, 0, 1), (2.8, 1, 1)):
        yield Trial('C39', f'alb-{alb}-mayo-{mayo}', (.25, 3.2, .55, 2.8, -1.3, .12, .45, .25),
                    dict(WT=62., CRP0=15., ALB=alb, MAYO3=mayo, ADA=ada),
                    (0, .5, 1, 7, 14, 21, 28), ((0, 200, 0), (14, 200, 0)), eta, eps)
    for group in (1, 2):
        yield Trial('C61', f'class-{group}',
                    (14.5, 42., 8.5, 95., 1.4, .8, .75, .15, -.1, .95, .36, .15, .12, 1.5),
                    dict(WT=62., EGFR=65., AGE=72., SEX=1, MDV=0),
                    (0, .79, .8, .81, 1.5, 3, 8, 24, 25, 48), ((0, 200, 0), (24, 200, 0)),
                    eta, (.15,), rows=tuple(dict(DV=d) for d in (0, 0, 0, .1, 3, 2, 1, .6, 2, 1)),
                    mixnum=group)
    for wt, pma in ((.64, 24.), (3.2, 40.), (4.5, 47.7)):
        yield Trial('C66', f'pma-{pma}', (6., 22., 47.7, 3.4), dict(WT=wt, PMA=pma),
                    (0, .25, .5, 1, 4, 8, 12, 12.5, 24),
                    ((0, wt*10, wt*20), (12, wt*10, wt*20)), eta[:2], eps)
    for wt, age, sex in ((70., 45., 0), (51., 72., 1)):
        yield Trial('C109', f'age-{age}', (8.5, 65., 4.2, 90., 1.4, -.18, -.02, .14, .5),
                    dict(WT=wt, AGE=age, SEX=sex, MDV=0), (0, .25, 1, 2, 6, 12, 24, 26, 48),
                    ((0, 50, 0), (24, 50, 0)), (*eta, -.11) if sex else (0.,)*4, (.17,),
                    rows=tuple(dict(DV=d) for d in (0, 210, 430, 510, 290, 110, 70, 500, 65)))


def _parameters(tr):
    p, c, e = tr.theta, tr.cov, tuple(map(exp, tr.eta))
    wt = c.get('WT', 70.) / 70.
    if tr.case == 'C11':
        mult = 1 + c['ADA_HIGH']*p[5] + c['ADA_LOW']*p[4]
        ratio = c['WT']/75
        v = p[1]*ratio**p[6]*e[1]
        return dict(CL=p[0]*ratio**p[3]*e[0]*mult, V=v, S2=v, KA=p[2]*e[2], ADA_EFF=mult)
    if tr.case == 'C17':
        relative = (1., p[3])[c['FORM']] * (1., p[4], p[5])[c['FOOD']]
        ka = p[2] * p[6]**c['FORM'] * e[2]
        return dict(CL=p[0]*e[0], V=p[1]*e[1], KA=ka, F1=relative, S2=.001*p[1]*e[1])
    if tr.case == 'C19':
        v = p[1]*wt*(1+p[5]*c['ICU'])*e[1]
        return dict(CL=p[0]*(c['CRCL']*.01)**p[4]*e[0], V1=v, S1=v, Q=p[2], V2=p[3]*e[2])
    if tr.case == 'C21':
        ka = p[0]*(c['BMI']*.04)**p[3]*(1+p[4])**c['SEX']*(1+p[5])**c['N2IN']
        v = p[2]*wt*e[2]
        return dict(CL=p[1]*wt**.75*e[1], V=v, S2=v*.001, KA=ka*e[0])
    if tr.case == 'C39':
        cl = p[0]*wt**.75*(c['ALB']*.25)**p[4]*(c['CRP0']*.2)**p[5]
        cl *= (1+p[6])**c['ADA'] * (1+p[7])**(c['MAYO3'] and c['ALB'] < 3)
        v = p[1]*wt*e[1]
        return dict(CL=cl*e[0], V1=v, S1=v, Q=p[2]*wt**.75, V2=p[3]*wt*e[2])
    if tr.case == 'C61':
        wt = c['WT']/75.
        cl = p[0] * wt**p[6] * (c['EGFR']/95)**p[7] * (c['AGE']/55)**p[8]
        cl *= (1., p[9])[c['SEX']] * (1., p[10])[tr.mixnum-1]
        v = p[1]*wt*e[1]
        return dict(CL=cl*e[0], V2=v, S2=v, Q=p[2]*wt**.75, V3=p[3]*wt, KA=p[4]*e[2],
                    ALAG1=p[5], NSPOP=2, **{'P(1)': 1-p[11], 'P(2)': p[11]})
    if tr.case == 'C66':
        renal = 1/(1 + (p[2]/c['PMA'])**p[3])
        liver = .08 + .92/(1 + (20.5/max(.5, c['PMA']-24.))**2.6)
        cl = p[0]*wt**.75*(renal + .15*(liver-renal))
        v = p[1]*wt*e[1]
        return dict(CL=cl*e[0], V=v, S1=v, FMAT_REN=renal, FMAT_HEP=liver)
    if tr.case != 'C109':
        raise ValueError(tr.case)
    cl = p[0]*wt**.75*(c['AGE']/45)**p[5]*(1+p[6])**c['SEX']
    v = p[1]*wt*e[1]
    return dict(CL=cl*e[0], V2=v, S2=.001*v, Q=p[2]*wt**.75, V3=p[3]*wt*e[2], KA=p[4]*e[3])


def _dose(p, time, amount, rate):
    """Contribution of a single dose. Superpose responses instead of stepping events."""
    depot = 'KA' in p
    dt = time - p.get('ALAG1', 0.)
    if dt < 0:
        return np.zeros(1 + int(depot) + int('Q' in p))
    if 'Q' not in p:
        ke = p['CL']/p['V']
        if depot:
            ka = p['KA']
            dose = amount*p.get('F1', 1.)
            tail = exp(-ke*dt)
            area = dt if ka == ke else -expm1(-(ka-ke)*dt)/(ka-ke)
            return np.array([dose*exp(-ka*dt), dose*ka*tail*area])
        duration = min(dt, amount/rate)
        return np.array([-rate*expm1(-ke*duration)/ke*exp(-ke*(dt-duration))])
    vc, vp = (p['V2'], p['V3']) if depot else (p['V1'], p['V2'])
    transfer, back = p['Q']/vc, p['Q']/vp
    a = np.array([[-transfer-p['CL']/vc, back], [transfer, -back]])
    if depot:
        system = np.zeros((3, 3))
        system[1:, 1:] = a
        system[:2, 0] = (-p['KA'], p['KA'])
        return expm(system*dt)[:, 0]*amount
    if rate == 0:
        return expm(a*dt)[:, 0]*amount
    duration = min(dt, amount/rate)
    during = np.linalg.solve(a, (expm(a*duration) - np.eye(2))[:, 0]*rate)
    return expm(a*(dt-duration)) @ during


def reference(trial: Trial):
    p = _parameters(trial)
    central = int('KA' in p)
    for t, row in trial.records():
        amounts = sum(_dose(p, t-start, amount, rate) for start, amount, rate in trial.doses)
        pred = amounts[central]/p['S2' if central else 'S1']
        out = {**p, **{f'A({i})': x for i, x in enumerate(amounts, 1)}, 'IPRED': pred}
        if trial.case in ('C61', 'C109'):
            sd = hypot(pred*trial.theta[-2], trial.theta[-1])
            out.update(W=sd, IWRES=(row['DV']-pred)/sd, Y=pred + sd*trial.eps[0])
        else:
            out['Y'] = pred + pred*trial.eps[0] + trial.eps[1]
        yield out
