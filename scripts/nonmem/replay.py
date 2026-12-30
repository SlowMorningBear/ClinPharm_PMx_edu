"""Replay deterministic records for one synthetic individual, starting at time zero.

PK covariates are fixed per trial. Only compartment-1 doses and the course's
ADVAN/TRANS pairs are supported. No random draws, population fit or NM-TRAN.
"""
from collections import defaultdict

import numpy as np
from scipy.integrate import solve_ivp

from .design import Trial
from .equations import Model


def indexed(name, values):
    return {f'{name}({i})': value for i, value in enumerate(values, 1)}


def derivatives(model, env, t, a):
    """Amount balance for PREDPP's linear models, otherwise use the lesson DES."""
    if model.advan == 13:
        local = {**env, **indexed('A', a), 'T': t}
        model.run('DES', local)
        return [local[f'DADT({i+1})'] for i in range(model.size)]
    oral = model.advan in (2, 4)
    absorption = env['KA'] * a[0] if oral else 0.
    change = [-absorption] if oral else []
    if model.advan in (1, 2):
        return change + [absorption - env['CL'] * a[-1] / env['V']]
    vc, vp = (env['V2'], env['V3']) if oral else (env['V1'], env['V2'])
    exchange = env['Q'] * (a[-2]/vc - a[-1]/vp)
    return change + [absorption - exchange - env['CL']*a[-2]/vc, exchange]


def trajectories(model, env, trial):
    boluses, rates = defaultdict(float), defaultdict(float)
    for start, amount, rate in trial.doses:
        if start < 0 or amount <= 0 or rate < 0 or not model.size:
            raise ValueError('Unsupported dose')
        start += env.get('ALAG1', 0.)
        dose = amount * env.get('F1', 1.)
        if rate == 0:
            boluses[start] += dose
        else:
            rates[start] += rate
            rates[start + dose/rate] -= rate
    state = np.array([env.get(f'A_0({i+1})', 0.) for i in range(model.size)], dtype=float)
    previous = current_rate = 0.

    def rhs(t, a):
        derivative = derivatives(model, env, t, a)
        derivative[0] += current_rate
        return derivative

    states = {}
    for t in sorted(set(trial.times).union(boluses, rates)):
        if t > trial.times[-1]:
            break
        if model.size and t > previous:
            result = solve_ivp(rhs, (previous, t), state, method='DOP853', rtol=2e-11, atol=1e-13)
            if not result.success:
                raise ArithmeticError(result.message)
            state = result.y[:, -1].copy()
        if t in boluses:
            state[0] += boluses[t]
        current_rate += rates.get(t, 0.)
        states[t] = indexed('A', state)
        previous = t
    return states


def predict(model: Model, trial: Trial):
    """Return all observation environments. At ties a bolus precedes sampling."""
    if not trial.times or tuple(sorted(trial.times)) != trial.times or trial.times[0] < 0:
        raise ValueError('Expected ordered, nonnegative observation times')
    if trial.rows and len(trial.rows) != len(trial.times):
        raise ValueError('One record required per time')
    env = dict(trial.cov, MIXNUM=trial.mixnum, A_0FLG=1, TIME=0.)
    for name, values in [('THETA', trial.theta), ('EPS', trial.eps), ('ETA', trial.eta)]:
        missing = model.counts[name] - len(values)
        if missing < 0 or (name == 'THETA' and missing):
            raise ValueError(f'{trial.case}: unexpected number of {name} values')
        env.update(indexed(name, tuple(values) + (0.,)*missing))
    model.run('MIX', env)
    model.run('PK', env)
    env['A_0FLG'] = 0
    states = trajectories(model, env, trial)
    for t, obs in trial.records():
        row = {**env, **states[t], **obs}
        if model.size:
            central = 2 if model.advan in (2, 4) else 1
            row['F'] = row[f'A({central})'] / env.get(f'S{central}', 1.)
        model.run('PRED' if 'PRED' in model.blocks else 'ERROR', row)
        yield row
